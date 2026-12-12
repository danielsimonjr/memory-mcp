/**
 * shutdownSequence: wait for the tool calls in progress (drain), close the server, then close the
 * manager context. A failure before the context close does not stop it.
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import type { ManagerContext } from '@danielsimonjr/memoryjs';
import { logger } from '@danielsimonjr/memoryjs';
import { shutdownSequence } from '../../../src/server/MCPServer.js';

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 15));

function fakes(events: string[], options: { drain?: () => Promise<void>; close?: () => Promise<void> } = {}) {
  const server = {
    drain: async (timeoutMs: number) => {
      events.push(`drain:start:${timeoutMs}`);
      await (options.drain ?? tick)();
      events.push('drain:end');
    },
    close: async () => {
      events.push('server.close:start');
      await (options.close ?? tick)();
      events.push('server.close:end');
    },
  };
  const ctx = {
    closeAsync: async (opts?: { timeoutMs?: number }) => {
      events.push(`ctx.closeAsync:${opts?.timeoutMs}`);
    },
    close: () => {
      events.push('ctx.close');
    },
  } as unknown as ManagerContext;
  return { server, ctx };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('shutdownSequence', () => {
  it('drains, then closes the server, then closes the context, each after the one before ends', async () => {
    const events: string[] = [];
    const { server, ctx } = fakes(events);
    await shutdownSequence(server, ctx, 4321);
    expect(events).toEqual([
      'drain:start:4321',
      'drain:end',
      'server.close:start',
      'server.close:end',
      'ctx.closeAsync:4321',
    ]);
  });

  it('still closes the context when the drain fails', async () => {
    const events: string[] = [];
    const { server, ctx } = fakes(events, { drain: () => Promise.reject(new Error('drain failed')) });
    await shutdownSequence(server, ctx, 50);
    expect(events.at(-1)).toBe('ctx.closeAsync:50');
  });

  it('still closes the context when the server close fails', async () => {
    const events: string[] = [];
    const { server, ctx } = fakes(events, { close: () => Promise.reject(new Error('close failed')) });
    await shutdownSequence(server, ctx, 50);
    expect(events.at(-1)).toBe('ctx.closeAsync:50');
  });

  it('closes the context when no server started, and ends when no context exists', async () => {
    const events: string[] = [];
    const { server, ctx } = fakes(events);
    await shutdownSequence(undefined, ctx, 50);
    expect(events).toEqual(['ctx.closeAsync:50']);
    await expect(shutdownSequence(server, undefined, 50)).resolves.toBeUndefined();
    expect(events.at(-1)).toBe('server.close:end');
  });

  it('passes a failure of the context close to the caller', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const { server } = fakes([]);
    const ctx = {
      closeAsync: async () => {
        throw new Error('closeAsync failed');
      },
      close: () => {
        throw new Error('close failed');
      },
    } as unknown as ManagerContext;
    await expect(shutdownSequence(server, ctx, 50)).rejects.toThrow('close failed');
  });
});
