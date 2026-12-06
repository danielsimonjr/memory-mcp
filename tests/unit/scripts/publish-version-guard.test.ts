import { describe, expect, it, vi } from 'vitest';
import {
  assertTagMatchesPackageVersion,
  checkRegistry,
  classifyRegistryLookup,
  parseArgs,
  runGuard,
  versionFromTag,
} from '../../../scripts/publish-version-guard.mjs';

// scripts/publish-version-guard.mjs runs before a local `npm publish`. It stops a publish when the
// release tag names a version that differs from package.json, and when a name already holds the version.
// The registry lookup is injected, so no test here reaches the network.
type Lookup = { status: number; stdout: string; stderr: string };

const ABSENT: Lookup = { status: 1, stdout: '', stderr: 'npm error code E404\nnpm error 404 No match found for version 12.9.1' };
const published = (version: string): Lookup => ({ status: 0, stdout: `${version}\n`, stderr: '' });
const OFFLINE: Lookup = { status: 1, stdout: '', stderr: 'npm error code ENOTFOUND\nnpm error network request failed' };

describe('versionFromTag', () => {
  it('reads the version from a short tag and from a full ref', () => {
    expect(versionFromTag('v12.9.1')).toBe('12.9.1');
    expect(versionFromTag('refs/tags/v12.9.1')).toBe('12.9.1');
  });

  it('returns null for a ref that is not a v* tag', () => {
    expect(versionFromTag('main')).toBeNull();
    expect(versionFromTag('refs/heads/main')).toBeNull();
    expect(versionFromTag('v')).toBeNull();
    expect(versionFromTag('')).toBeNull();
  });
});

describe('assertTagMatchesPackageVersion', () => {
  it('accepts a tag that names the package version', () => {
    expect(assertTagMatchesPackageVersion('v12.9.1', '12.9.1').ok).toBe(true);
  });

  it('refuses the tag of the previous release', () => {
    const result = assertTagMatchesPackageVersion('v12.9.0', '12.9.1');
    expect(result.ok).toBe(false);
    expect(result.message).toContain('12.9.0');
    expect(result.message).toContain('12.9.1');
  });

  it('refuses a branch name', () => {
    expect(assertTagMatchesPackageVersion('main', '12.9.1').ok).toBe(false);
  });
});

describe('classifyRegistryLookup', () => {
  it('reports a version that the registry returns as published', () => {
    expect(classifyRegistryLookup(published('12.9.1'), '12.9.1')).toBe('published');
  });

  it('reports an E404 answer as absent', () => {
    expect(classifyRegistryLookup(ABSENT, '12.9.1')).toBe('absent');
  });

  it('reports a network failure as unknown, not as absent', () => {
    expect(classifyRegistryLookup(OFFLINE, '12.9.1')).toBe('unknown');
  });

  it('reports an answer for another version as unknown', () => {
    expect(classifyRegistryLookup(published('12.9.0'), '12.9.1')).toBe('unknown');
    expect(classifyRegistryLookup({ status: 0, stdout: '', stderr: '' }, '12.9.1')).toBe('unknown');
  });

  it('does not read E404 inside another word as absent', () => {
    expect(classifyRegistryLookup({ status: 1, stdout: '', stderr: 'proxy error XE4045' }, '12.9.1')).toBe('unknown');
  });
});

describe('checkRegistry', () => {
  it('passes a name that is absent at the version', () => {
    const lookup = vi.fn(() => ABSENT);
    const [entry] = checkRegistry({ names: ['@scope/pkg'], version: '1.2.3', lookup });
    expect(entry.ok).toBe(true);
    expect(lookup).toHaveBeenCalledWith('@scope/pkg', '1.2.3');
  });

  it('refuses a name that already holds the version', () => {
    const [entry] = checkRegistry({ names: ['@scope/pkg'], version: '1.2.3', lookup: () => published('1.2.3') });
    expect(entry.ok).toBe(false);
    expect(entry.message).toContain('already on the registry');
  });

  it('checks each name on its own, so a partial publish shows which name is missing', () => {
    const lookup = (name: string) => (name === '@scope/old' ? published('1.2.3') : ABSENT);
    const results = checkRegistry({ names: ['@scope/new', '@scope/old'], version: '1.2.3', lookup });
    expect(results.map((entry) => entry.ok)).toEqual([true, false]);
  });

  it('refuses when the lookup fails for a reason other than E404, and says why', () => {
    const [entry] = checkRegistry({ names: ['@scope/pkg'], version: '1.2.3', lookup: () => OFFLINE });
    expect(entry.ok).toBe(false);
    expect(entry.message).toContain('npm error code ENOTFOUND');
  });

  it('refuses a name or a version that could break out of the command line, without a lookup', () => {
    const lookup = vi.fn(() => ABSENT);
    const bad = checkRegistry({ names: ['pkg; rm x', '$(id)', ''], version: '1.2.3', lookup });
    expect(bad.every((entry) => !entry.ok)).toBe(true);
    const badVersion = checkRegistry({ names: ['pkg'], version: '1.2.3 && echo', lookup });
    expect(badVersion[0].ok).toBe(false);
    expect(lookup).not.toHaveBeenCalled();
  });
});

describe('parseArgs', () => {
  it('reads the tag and every --name', () => {
    expect(parseArgs(['v1.2.3', '--name', '@a/one', '--name', '@a/two'])).toEqual({
      tag: 'v1.2.3',
      names: ['@a/one', '@a/two'],
    });
  });

  it('reads --name before the tag', () => {
    expect(parseArgs(['--name', '@a/one', 'v1.2.3'])).toEqual({ tag: 'v1.2.3', names: ['@a/one'] });
  });

  it('throws on a missing tag, a flag without a value, an unknown flag and a second tag', () => {
    expect(() => parseArgs([])).toThrow('tag is missing');
    expect(() => parseArgs(['v1.2.3', '--name'])).toThrow('--name needs a value');
    expect(() => parseArgs(['v1.2.3', '--force'])).toThrow('unknown flag');
    expect(() => parseArgs(['v1.2.3', 'v1.2.4'])).toThrow('unexpected argument');
  });
});

describe('runGuard', () => {
  const packageJson = { name: '@scope/pkg', version: '1.2.3' };

  it('passes when the tag matches and the name is absent', () => {
    const result = runGuard({ argv: ['v1.2.3'], packageJson, lookup: () => ABSENT });
    expect(result.ok).toBe(true);
    expect(result.lines).toEqual([
      'tag v1.2.3 matches package.json 1.2.3',
      'ok: @scope/pkg@1.2.3 is not on the registry yet',
    ]);
  });

  it('looks up the name of package.json when no --name is given', () => {
    const lookup = vi.fn(() => ABSENT);
    runGuard({ argv: ['v1.2.3'], packageJson, lookup });
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith('@scope/pkg', '1.2.3');
  });

  it('looks up only the names that --name gives', () => {
    const lookup = vi.fn(() => ABSENT);
    runGuard({ argv: ['v1.2.3', '--name', '@scope/legacy'], packageJson, lookup });
    expect(lookup.mock.calls).toEqual([['@scope/legacy', '1.2.3']]);
  });

  it('refuses a wrong tag and does not ask the registry', () => {
    const lookup = vi.fn(() => ABSENT);
    const result = runGuard({ argv: ['v1.2.2'], packageJson, lookup });
    expect(result.ok).toBe(false);
    expect(result.lines).toEqual(['tag version 1.2.2 does not equal package.json version 1.2.3']);
    expect(lookup).not.toHaveBeenCalled();
  });

  it('refuses a branch name and does not ask the registry', () => {
    const lookup = vi.fn(() => ABSENT);
    expect(runGuard({ argv: ['main'], packageJson, lookup }).ok).toBe(false);
    expect(lookup).not.toHaveBeenCalled();
  });

  it('refuses when one of two names already holds the version', () => {
    const lookup = (name: string) => (name === '@scope/pkg' ? published('1.2.3') : ABSENT);
    const result = runGuard({
      argv: ['v1.2.3', '--name', '@scope/pkg', '--name', '@scope/legacy'],
      packageJson,
      lookup,
    });
    expect(result.ok).toBe(false);
    expect(result.lines.filter((line) => line.startsWith('refuse: '))).toHaveLength(1);
    expect(result.lines.filter((line) => line.startsWith('ok: '))).toHaveLength(1);
  });

  it('prints the usage when the arguments are wrong', () => {
    const result = runGuard({ argv: [], packageJson, lookup: () => ABSENT });
    expect(result.ok).toBe(false);
    expect(result.lines[0]).toContain('tag is missing');
    expect(result.lines[1]).toContain('usage:');
  });
});
