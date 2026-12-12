/**
 * MCP Server
 *
 * Handles Model Context Protocol server initialization and tool registration.
 * Tool definitions and handlers are extracted to separate modules for maintainability.
 *
 * Serves MCP protocol revision 2026-07-28 via `serveStdio`, with backward-compatible
 * support for 2025-era clients on the same stdio connection.
 *
 * @module server/MCPServer
 */

import { createRequire } from 'node:module';
import { PassThrough } from 'node:stream';
import { Server, type CallToolRequest, type ListToolsResult, type Tool } from '@modelcontextprotocol/server';
import { serveStdio, StdioServerTransport, type StdioServerHandle } from '@modelcontextprotocol/server/stdio';
import { logger, type ManagerContext } from '@danielsimonjr/memoryjs';
import { toolDefinitions } from './toolDefinitions.js';
import { handleToolCall } from './toolHandlers.js';

const require = createRequire(import.meta.url);
/**
 * Injected by scripts/build-bundle.mjs (esbuild `define`) for the plugin bundle;
 * undefined in the plain `tsc` build, which falls back to reading package.json.
 */
declare const __PKG_VERSION__: string | undefined;

// `require('../../package.json')` resolves from dist/server/ but NOT from
// bundle/index.mjs, where it threw "Cannot find module '../../package.json'" and
// killed the server on startup. The injected constant is used when present; the
// `typeof` guard is safe on an undeclared identifier and lets esbuild
// dead-code-eliminate the require branch in the bundle.
const version: string =
  typeof __PKG_VERSION__ === 'string'
    ? __PKG_VERSION__
    : (require('../../package.json') as { version: string }).version;

/**
 * The grace, in milliseconds, that the guard timer of `closeContext` adds to the bound of `closeAsync()`.
 * It makes `closeAsync()` end first at its own bound, so that memoryjs logs each step that is still
 * pending by name. The guard then only catches a `closeAsync()` that breaks its contract.
 */
const DEFAULT_CLOSE_GUARD_GRACE_MS = 1000;

/**
 * Close a manager context with `closeAsync()`, which waits for the writes that the context still has
 * pending (governance audit and ledger appends, the fire-and-forget writes of the agent managers and
 * the storage writes) and then closes the storage.
 *
 * `timeoutMs` goes to `closeAsync()` as its own bound. A guard timer of `timeoutMs + graceMs` covers a
 * promise that never settles. When the guard ends, or `closeAsync()` fails (its contract says it never
 * rejects), this function logs the error and calls the synchronous `ctx.close()`, so that no storage
 * handle stays open and a stuck write cannot keep the process alive. `ctx.close()` is idempotent.
 *
 * @param ctx - The context to close.
 * @param timeoutMs - The bound of `closeAsync()`, in milliseconds.
 * @param graceMs - The time that the guard waits after that bound, in milliseconds.
 */
export async function closeContext(
  ctx: ManagerContext,
  timeoutMs: number,
  graceMs: number = DEFAULT_CLOSE_GUARD_GRACE_MS,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const guard = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), timeoutMs + graceMs);
  });
  try {
    const closing = ctx.closeAsync({ timeoutMs }).then(() => 'closed' as const);
    // A rejection that comes after the guard won the race has no other handler.
    closing.catch(() => undefined);
    const outcome = await Promise.race([closing, guard]);
    if (outcome === 'timeout') {
      logger.error(`The manager context did not close within ${timeoutMs + graceMs} ms; closing it without waiting.`);
      ctx.close();
    }
  } catch (error) {
    logger.error('The manager context failed to close; closing it without waiting.', error);
    ctx.close();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The shutdown sequence after stdin closes: wait for the tool calls that the server has already read,
 * close the server, then close the manager context.
 *
 * A failure of the drain or of the server close does not stop the context close. A failure of the
 * context close reaches the caller.
 *
 * @param server - The server to drain and close, if one started.
 * @param ctx - The context to close, if one exists.
 * @param timeoutMs - The bound of the drain and the bound of the context close, in milliseconds.
 */
export async function shutdownSequence(
  server: Pick<MCPServer, 'drain' | 'close'> | undefined,
  ctx: ManagerContext | undefined,
  timeoutMs: number,
): Promise<void> {
  try {
    await server?.drain(timeoutMs);
    await server?.close();
  } catch {
    // The context still closes: its storage handles must not stay open.
  }
  if (ctx) await closeContext(ctx, timeoutMs);
}

/** The time with no input and no running call after which `drain` ends, in milliseconds. */
const DRAIN_QUIET_MS = 100;

/**
 * MCP Server for Knowledge Graph operations.
 * Exposes tools for entity/relation management, search, and analysis.
 */
export class MCPServer {
  private ctx: ManagerContext;
  private stdioHandle: StdioServerHandle | null = null;
  /** The tool calls that have started and not yet finished. */
  private readonly inFlight = new Set<Promise<unknown>>();
  /**
   * The transport reads this stream, not stdin. Stdin ends into it only after `drain`, because
   * the transport drops the messages it has not dispatched when its input ends.
   */
  private readonly input = new PassThrough();
  /** Time of the last input chunk or finished call, for the quiet period of `drain`. */
  private lastActivity = Date.now();

  constructor(ctx: ManagerContext) {
    this.ctx = ctx;
  }

  /**
   * Build a fresh Server instance for one stdio connection.
   * `serveStdio` pins one instance per connection; the shared ManagerContext
   * holds the graph state of the process. `index.ts` exits when stdin closes, so a
   * reconnect starts a new process.
   */
  private createServer(): Server {
    const server = new Server(
      {
        name: 'memory-server',
        version,
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    server.setRequestHandler('tools/list', async (): Promise<ListToolsResult> => ({
      tools: toolDefinitions as Tool[],
    }));

    server.setRequestHandler('tools/call', async (request: CallToolRequest) => {
      const { name, arguments: args } = request.params;
      const call = handleToolCall(name, args ?? {}, this.ctx);
      this.inFlight.add(call);
      void call.finally(() => { this.inFlight.delete(call); this.lastActivity = Date.now(); }).catch(() => undefined);
      return call;
    });

    return server;
  }

  async start() {
    process.stdin.on('data', () => { this.lastActivity = Date.now(); });
    process.stdin.pipe(this.input, { end: false });
    this.stdioHandle = serveStdio(() => this.createServer(), { transport: new StdioServerTransport(this.input, process.stdout) });
    logger.info('Knowledge Graph MCP Server running on stdio (MCP 2026-07-28)');
  }

  /**
   * Wait for the tool calls that the server has already read, at most `timeoutMs`.
   *
   * Stdin can close right after a request arrives. The first wait lets the transport dispatch a
   * request that it read before the close; a call that starts while the server waits is awaited too.
   */
  async drain(timeoutMs: number): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    const quiet = () => this.inFlight.size === 0 && Date.now() - this.lastActivity >= DRAIN_QUIET_MS;
    while (!quiet() && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    this.input.end();
  }

  async close() {
    await this.stdioHandle?.close();
    this.stdioHandle = null;
  }
}
