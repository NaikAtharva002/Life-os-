import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SYNC_SCRIPT = path.resolve('scripts/sync/git-sync.mjs');

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function runSync(cwd, args) {
  const res = spawnSync('node', [SYNC_SCRIPT, ...args], {
    cwd,
    encoding: 'utf8',
  });
  return {
    code: res.status ?? 1,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
  };
}

describe('Team Git Synchronization Suite (git-sync.mjs)', () => {
  let tmpRoot;
  let remoteBare;
  let devA;
  let devB;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-sync-test-'));
    remoteBare = path.join(tmpRoot, 'remote.git');
    devA = path.join(tmpRoot, 'devA');
    devB = path.join(tmpRoot, 'devB');

    fs.mkdirSync(remoteBare);
    git(remoteBare, ['init', '--bare']);

    // Bootstrap repo with main + develop
    fs.mkdirSync(devA);
    git(devA, ['init', '-b', 'main']);
    git(devA, ['config', 'user.name', 'Dev A']);
    git(devA, ['config', 'user.email', 'deva@example.com']);
    fs.writeFileSync(path.join(devA, 'README.md'), '# Life OS\n');
    git(devA, ['add', 'README.md']);
    git(devA, ['commit', '-m', 'chore: initial commit']);
    git(devA, ['remote', 'add', 'origin', remoteBare]);
    git(devA, ['push', '-u', 'origin', 'main']);
    git(devA, ['checkout', '-b', 'develop']);
    git(devA, ['push', '-u', 'origin', 'develop']);

    // Clone second developer copy
    execFileSync('git', ['clone', remoteBare, devB], { encoding: 'utf8' });
    git(devB, ['config', 'user.name', 'Dev B']);
    git(devB, ['config', 'user.email', 'devb@example.com']);
    git(devB, ['checkout', 'develop']);
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it('sync-status reports branch, clean tree, and remote status accurately', () => {
    const res = runSync(devA, ['status']);
    expect(res.code).toBe(0);
    expect(res.stdout).toContain('Local branch:   develop');
    expect(res.stdout).toContain('Working tree:   Clean');
    expect(res.stdout).toContain('UP TO DATE');
  });

  it('sync-start creates a feature branch from origin/develop and protects uncommitted edits', { timeout: 20000 }, () => {
    fs.writeFileSync(path.join(devA, 'draft.txt'), 'unsaved local work\n');
    const res = runSync(devA, ['start', '--branch', 'feature/goals-anamika']);

    expect(res.code).toBe(0);
    expect(git(devA, ['symbolic-ref', '--short', 'HEAD'])).toBe('feature/goals-anamika');
    expect(fs.readFileSync(path.join(devA, 'draft.txt'), 'utf8').replace(/\r\n/g, '\n')).toBe(
      'unsaved local work\n'
    );
  });

  it('sync-finish blocks direct commits on shared develop/main branches', () => {
    fs.writeFileSync(path.join(devA, 'bad.txt'), 'direct edit\n');
    const res = runSync(devA, ['finish', '--files', 'bad.txt', '--message', 'test', '--skip-checks']);

    expect(res.code).toBe(1);
    expect(res.stderr).toContain('Never commit or push directly to shared branches');
  });

  it('sync-finish commits explicitly selected files, integrates develop updates, and pushes feature branch', { timeout: 20000 }, () => {
    // Dev A starts feature branch
    expect(runSync(devA, ['start', '--branch', 'feature/habits-anamika']).code).toBe(0);

    // Dev B merges a new file into develop remotely
    fs.writeFileSync(path.join(devB, 'teammate.txt'), 'from teammate\n');
    git(devB, ['add', 'teammate.txt']);
    git(devB, ['commit', '-m', 'feat: teammate update']);
    git(devB, ['push', 'origin', 'develop']);

    // Dev A creates two files, commits ONLY feature.txt via sync-finish
    fs.writeFileSync(path.join(devA, 'feature.txt'), 'my feature\n');
    fs.writeFileSync(path.join(devA, 'scratch.txt'), 'do not commit me\n');

    const finishRes = runSync(devA, [
      'finish',
      '--files',
      'feature.txt',
      '--message',
      'feat(habits): add feature',
      '--skip-checks',
    ]);

    expect(finishRes.code).toBe(0);
    // Teammate's update from origin/develop was safely integrated
    expect(fs.existsSync(path.join(devA, 'teammate.txt'))).toBe(true);
    // Unselected scratch file remains untouched and untracked
    expect(fs.readFileSync(path.join(devA, 'scratch.txt'), 'utf8').replace(/\r\n/g, '\n')).toBe(
      'do not commit me\n'
    );
    expect(git(devA, ['status', '--porcelain'])).toContain('?? scratch.txt');
    // Remote feature branch exists
    expect(git(remoteBare, ['branch'])).toContain('feature/habits-anamika');
  });

  it('sync cleanly integrates non-conflicting remote commits on the same feature branch before pushing', { timeout: 20000 }, () => {
    expect(runSync(devA, ['start', '--branch', 'feature/shared-device']).code).toBe(0);
    fs.writeFileSync(path.join(devA, 'device1.txt'), 'from device 1\n');
    expect(
      runSync(devA, ['finish', '--files', 'device1.txt', '--message', 'feat: device 1', '--skip-checks']).code
    ).toBe(0);

    // Second device checks out same feature branch and pushes a commit
    expect(runSync(devB, ['start', '--branch', 'feature/shared-device']).code).toBe(0);
    fs.writeFileSync(path.join(devB, 'device2.txt'), 'from device 2\n');
    git(devB, ['add', 'device2.txt']);
    git(devB, ['commit', '-m', 'feat: device 2']);
    git(devB, ['push', 'origin', 'feature/shared-device']);

    // First device makes a new commit without pulling first, then runs `sync`
    fs.writeFileSync(path.join(devA, 'device1-b.txt'), 'more work on device 1\n');
    git(devA, ['add', 'device1-b.txt']);
    git(devA, ['commit', '-m', 'feat: device 1 part 2']);

    const syncRes = runSync(devA, ['sync']);
    expect(syncRes.code).toBe(0);
    expect(fs.existsSync(path.join(devA, 'device2.txt'))).toBe(true);
    expect(git(devA, ['rev-list', '--left-right', '--count', 'HEAD...origin/feature/shared-device'])).toBe('0\t0');
  });

  it('detects merge conflicts safely without discarding changes and lists conflicted files', { timeout: 20000 }, () => {
    expect(runSync(devA, ['start', '--branch', 'feature/conflict-test']).code).toBe(0);

    // Dev B changes README on develop
    fs.writeFileSync(path.join(devB, 'README.md'), '# Life OS — Teammate Edit\n');
    git(devB, ['add', 'README.md']);
    git(devB, ['commit', '-m', 'docs: update readme']);
    git(devB, ['push', 'origin', 'develop']);

    // Dev A commits conflicting change to README on feature branch
    fs.writeFileSync(path.join(devA, 'README.md'), '# Life OS — My Edit\n');
    git(devA, ['add', 'README.md']);
    git(devA, ['commit', '-m', 'docs: my readme edit']);

    const syncRes = runSync(devA, ['sync']);
    expect(syncRes.code).toBe(1);
    expect(syncRes.stderr).toContain('[CONFLICT]');
    expect(syncRes.stderr).toContain('README.md');
  });

  it('sync-finish blocks staging secret files like .env.local and sync-setup configures safe defaults', { timeout: 20000 }, () => {
    expect(runSync(devA, ['setup']).code).toBe(0);
    expect(git(devA, ['config', '--local', '--get', 'pull.rebase'])).toBe('false');
    expect(git(devA, ['config', '--local', '--get', 'fetch.prune'])).toBe('true');

    expect(runSync(devA, ['start', '--branch', 'feature/secret-check']).code).toBe(0);
    const fakeToken = ['AIzaSy', 'DummySecretValue123456'].join('');
    fs.writeFileSync(path.join(devA, '.env.local'), `VITE_GEMINI_API_KEY=${fakeToken}\n`);
    const res = runSync(devA, [
      'finish',
      '--files',
      '.env.local',
      '--message',
      'chore: bad secret',
      '--skip-checks',
    ]);
    expect(res.code).toBe(1);
    expect(res.stderr).toContain('sensitive file');
  });
});
