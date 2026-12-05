/**
 * Refuse a local publish that is not safe. Run it before `npm publish`.
 *
 * Two checks run, in this order:
 *   1. The release tag `vX.Y.Z` names the version in package.json. A tag that names another
 *      version, or a ref that is not a v* tag (for example a branch), fails. The registry
 *      is not asked in that case.
 *   2. Each package name is not on the npm registry at that version yet. npm refuses to
 *      publish a version twice, and a re-run after a partial failure must publish only the
 *      name that is missing. A lookup that fails for any reason except E404 also fails,
 *      because the guard cannot tell whether the version exists.
 *
 * Usage: node scripts/publish-version-guard.mjs <tag> [--name <package-name>]...
 *   <tag>   `vX.Y.Z` or `refs/tags/vX.Y.Z`.
 *   --name  A package name to look up at the version of package.json. Repeat the flag for
 *           more names. Default: the `name` in package.json.
 * Exit 0 when every check passes, 1 otherwise.
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Values reach a shell command line, so each one must match a strict pattern first.
const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

/**
 * Returns the version that a release tag names, or null when the ref is not a v* tag.
 * The ref `v1.2.3` and the ref `refs/tags/v1.2.3` both return `1.2.3`.
 *
 * @param {string} tag
 * @returns {string | null}
 */
export function versionFromTag(tag) {
  if (typeof tag !== 'string' || tag.length < 2) return null;
  const name = tag.startsWith('refs/tags/') ? tag.slice('refs/tags/'.length) : tag;
  if (!name.startsWith('v') || name.length < 2) return null;
  return name.slice(1);
}

/**
 * Compares the version in a release tag with the version in package.json.
 * Returns `ok: true` on a match. Returns `ok: false` and a message on a mismatch or a ref that is not a v* tag.
 *
 * @param {string} tag
 * @param {string} packageVersion
 * @returns {{ ok: boolean, message: string }}
 */
export function assertTagMatchesPackageVersion(tag, packageVersion) {
  const fromTag = versionFromTag(tag);
  if (fromTag === null) {
    return {
      ok: false,
      message: `ref ${JSON.stringify(tag)} is not a v* tag, so there is no version to compare with package.json ${packageVersion}`,
    };
  }
  if (fromTag !== packageVersion) {
    return {
      ok: false,
      message: `tag version ${fromTag} does not equal package.json version ${packageVersion}`,
    };
  }
  return {
    ok: true,
    message: `tag v${fromTag} matches package.json ${packageVersion}`,
  };
}

/**
 * Reads the result of `npm view <name>@<version> version`.
 * `published`: the registry holds that exact version. `absent`: npm answered E404.
 * `unknown`: any other failure, such as a network error, or an answer for another version.
 *
 * @param {{ status: number, stdout: string, stderr: string }} result
 * @param {string} version
 * @returns {'published' | 'absent' | 'unknown'}
 */
export function classifyRegistryLookup({ status, stdout, stderr }, version) {
  if (status === 0) return stdout.trim() === version ? 'published' : 'unknown';
  return /\bE404\b/.test(stderr) ? 'absent' : 'unknown';
}

/**
 * Asks the registry about each name at one version. Returns one entry per name.
 * An entry has `ok: true` only when the name is absent, which means it can be published.
 *
 * @param {object} options
 * @param {string[]} options.names
 * @param {string} options.version
 * @param {(name: string, version: string) => { status: number, stdout: string, stderr: string }} options.lookup
 * @returns {{ name: string, ok: boolean, message: string }[]}
 */
export function checkRegistry({ names, version, lookup }) {
  return names.map((name) => {
    if (!PACKAGE_NAME.test(name)) {
      return { name, ok: false, message: `${JSON.stringify(name)} is not a valid package name` };
    }
    if (!VERSION.test(version)) {
      return { name, ok: false, message: `${JSON.stringify(version)} is not a valid version` };
    }
    const result = lookup(name, version);
    const state = classifyRegistryLookup(result, version);
    if (state === 'absent') {
      return { name, ok: true, message: `${name}@${version} is not on the registry yet` };
    }
    if (state === 'published') {
      return { name, ok: false, message: `${name}@${version} is already on the registry. Do not publish this name again.` };
    }
    const detail = (result.stderr.trim().split('\n')[0] || result.stdout.trim() || 'no output').slice(0, 200);
    return { name, ok: false, message: `cannot tell whether ${name}@${version} is on the registry: ${detail}` };
  });
}

/**
 * Parses `<tag> [--name <package-name>]...`. Throws an Error with the reason when the arguments are wrong.
 *
 * @param {string[]} argv
 * @returns {{ tag: string, names: string[] }}
 */
export function parseArgs(argv) {
  let tag;
  const names = [];
  for (let i = 0; i < argv.length; i += 1) {
    const argument = argv[i];
    if (argument === '--name') {
      const value = argv[i + 1];
      if (value === undefined) throw new Error('flag --name needs a value');
      names.push(value);
      i += 1;
    } else if (argument.startsWith('--')) {
      throw new Error(`unknown flag ${argument}`);
    } else if (tag === undefined) {
      tag = argument;
    } else {
      throw new Error(`unexpected argument ${JSON.stringify(argument)}`);
    }
  }
  if (tag === undefined) throw new Error('the release tag is missing');
  return { tag, names };
}

/**
 * Runs both checks. Returns the verdict and the lines to print. Does no I/O of its own:
 * the caller passes the manifest and the registry lookup.
 *
 * @param {object} options
 * @param {string[]} options.argv
 * @param {{ name: string, version: string }} options.packageJson
 * @param {(name: string, version: string) => { status: number, stdout: string, stderr: string }} options.lookup
 * @returns {{ ok: boolean, lines: string[] }}
 */
export function runGuard({ argv, packageJson, lookup }) {
  let parsed;
  try {
    parsed = parseArgs(argv);
  } catch (error) {
    return {
      ok: false,
      lines: [`${error.message}`, 'usage: node scripts/publish-version-guard.mjs <tag> [--name <package-name>]...'],
    };
  }

  const tagResult = assertTagMatchesPackageVersion(parsed.tag, packageJson.version);
  if (!tagResult.ok) return { ok: false, lines: [tagResult.message] };

  const names = parsed.names.length > 0 ? parsed.names : [packageJson.name];
  const registryResults = checkRegistry({ names, version: packageJson.version, lookup });
  return {
    ok: registryResults.every((entry) => entry.ok),
    lines: [tagResult.message, ...registryResults.map((entry) => `${entry.ok ? 'ok' : 'refuse'}: ${entry.message}`)],
  };
}

/**
 * Looks up one name at one version with `npm view`. The caller has checked both values against strict patterns.
 * The flag `--loglevel=error` keeps the E404 text on stderr when the guard runs under `npm run -s`.
 *
 * @param {string} name
 * @param {string} version
 * @returns {{ status: number, stdout: string, stderr: string }}
 */
function npmView(name, version) {
  try {
    const stdout = execSync(`npm view --loglevel=error ${name}@${version} version`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { status: 0, stdout, stderr: '' };
  } catch (error) {
    return {
      status: typeof error.status === 'number' ? error.status : 1,
      stdout: String(error.stdout ?? ''),
      stderr: String(error.stderr ?? error.message),
    };
  }
}

function main() {
  const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const { ok, lines } = runGuard({ argv: process.argv.slice(2), packageJson, lookup: npmView });
  for (const line of lines) (ok ? console.log : console.error)(line);
  process.exit(ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
