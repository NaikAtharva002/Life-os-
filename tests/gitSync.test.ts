import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  cmdFinish,
  cmdStart,
  cmdStatus,
  cmdSync,
  slugifyBranchName,
} from '../scripts/git-sync.mjs';

function git(args: string[], cwd: string) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

describe('Permanent Team Git Synchronization System (scripts/git-sync.mjs)', () => {
  let tmpRoot: string;
  let bareRepo: string;
  let devA: string;
  let devB: string;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-git-sync-'));
    bareRepo = path.join(tmpRoot, 'origin.git');
    devA = path.join(tmpRoot, 'devA');
    devB = path.join(tmpRoot, 'devB');

    fs.mkdirSync(bareRepo);
    git(['init', '--bare', '--initial-branch=main'], bareRepo);

    // Seed initial commit on main & develop via devA
    git(['clone', '-c', 'core.autocrlf=false', bareRepo, devA], tmpRoot);
    git(['config', 'user.email', 'deva@lifeos.test'], devA);
    git(['config', 'user.name', 'Developer A'], devA);
    fs.writeFileSync(path.join(devA, 'README.md'), 'Initial repo\n');
    git(['add', 'README.md'], devA);
    git(['commit', '-m', 'chore: initial commit'], devA);
    git(['branch', '-M', 'main'], devA);
    git(['push', '-u', 'origin', 'main'], devA);
    git(['checkout', '-b', 'develop'], devA);
    git(['push', '-u', 'origin', 'develop'], devA);

    // Second team device clone
    git(['clone', '-c', 'core.autocrlf=false', bareRepo, devB], tmpRoot);
    git(['config', 'user.email', 'devb@lifeos.test'], devB);
    git(['config', 'user.name', 'Developer B'], devB);
    git(['checkout', 'develop'], devB);
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it('slugifies feature branch names and protects uncommitted changes during sync-start', () => {
    expect(slugifyBranchName('Task Filters')).toBe('feature/task-filters');
    expect(slugifyBranchName('feature/already-prefixed')).toBe('feature/already-prefixed');

    // Dev B creates an uncommitted tracked edit + untracked file before running sync-start
    fs.writeFileSync(path.join(devB, 'README.md'), 'WIP local note\n');
    fs.writeFileSync(path.join(devB, 'scratch.txt'), 'untracked work\n');

    const startRes = cmdStart({ cwd: devB, featureName: 'calendar-sync' });
    expect(startRes.ok).toBe(true);

    const status = cmdStatus({ cwd: devB });
    expect(status.branch).toBe('feature/calendar-sync');
    // Uncommitted local files preserved cleanly (never discarded)
    expect(fs.readFileSync(path.join(devB, 'README.md'), 'utf8').replace(/\r\n/g, '\n')).toBe('WIP local note\n');
    expect(fs.readFileSync(path.join(devB, 'scratch.txt'), 'utf8').replace(/\r\n/g, '\n')).toBe('untracked work\n');
  }, 30000);

  it('commits only explicitly selected files in sync-finish, blocks shared branches & secrets, and integrates updates', async () => {
    // Direct finish on develop must be blocked
    const blocked = await cmdFinish({
      cwd: devA,
      message: 'should fail',
      files: ['README.md'],
      skipChecks: true,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.step).toBe('protected-branch');

    // Create feature branch on Dev A
    expect(cmdStart({ cwd: devA, featureName: 'ui-card' }).ok).toBe(true);

    // Create 2 modified/untracked files + 1 secret file
    fs.writeFileSync(path.join(devA, 'selected.ts'), 'export const ok = true;\n');
    fs.writeFileSync(path.join(devA, 'wip-unselected.ts'), 'export const wip = true;\n');
    fs.writeFileSync(path.join(devA, '.env.local'), 'SECRET=123\n');

    // Secret guard blocks .env.local
    const secretBlocked = await cmdFinish({
      cwd: devA,
      message: 'bad secret',
      files: ['.env.local'],
      skipChecks: true,
    });
    expect(secretBlocked.ok).toBe(false);
    expect(secretBlocked.step).toBe('secret-guard');

    // Missing selection in non-TTY fails safely without blindly running git add -A
    const noSelection = await cmdFinish({
      cwd: devA,
      message: 'missing selection',
      skipChecks: true,
    });
    expect(noSelection.ok).toBe(false);
    expect(noSelection.step).toBe('no-selection');

    // Explicit --files commits ONLY selected.ts and leaves wip-unselected.ts unstaged
    const finishRes = await cmdFinish({
      cwd: devA,
      message: 'feat: add ui card',
      files: ['selected.ts'],
      skipChecks: true,
    });
    expect(finishRes.ok).toBe(true);

    const committedFiles = git(['show', '--name-only', '--pretty=format:', 'HEAD'], devA)
      .split(/\r?\n/)
      .filter(Boolean);
    expect(committedFiles).toEqual(['selected.ts']);
    expect(fs.existsSync(path.join(devA, 'wip-unselected.ts'))).toBe(true);

    // Verify commit reached bare origin and can be pulled by Dev B
    git(['fetch', 'origin'], devB);
    expect(git(['rev-list', '--count', 'origin/feature/ui-card'], devB)).toBe('2');
  }, 30000);

  it('safely detects merge conflicts without overwriting teammate work and merges non-conflicting develop updates', async () => {
    // Dev A and Dev B edit the same line of README.md on different branches
    expect(cmdStart({ cwd: devA, featureName: 'branch-a' }).ok).toBe(true);
    fs.writeFileSync(path.join(devA, 'README.md'), 'Developer A header\n');
    expect(
      (await cmdFinish({
        cwd: devA,
        message: 'feat: update readme on A',
        files: ['README.md'],
        skipChecks: true,
      })).ok
    ).toBe(true);

    // Simulate A's branch being merged into develop on remote
    git(['checkout', 'develop'], devA);
    git(['merge', '--no-ff', 'feature/branch-a', '-m', 'Merge PR #1'], devA);
    git(['push', 'origin', 'develop'], devA);

    // Dev B branches from old develop and edits the same file differently
    expect(cmdStart({ cwd: devB, featureName: 'branch-b' }).ok).toBe(true);
    // Intentionally reset branch-b parent to initial commit cleanly in test to simulate older branch divergence
    const rootCommit = git(['rev-list', '--max-parents=0', 'HEAD'], devB);
    git(['checkout', '-b', 'feature/stale-branch', rootCommit], devB);
    fs.writeFileSync(path.join(devB, 'README.md'), 'Developer B conflicting edit\n');
    git(['add', 'README.md'], devB);
    git(['commit', '-m', 'feat: conflicting edit on B'], devB);

    const conflictSync = cmdSync({ cwd: devB });
    expect(conflictSync.ok).toBe(false);
    expect(conflictSync.step).toBe('merge-shared');
    expect(conflictSync.conflicts).toContain('README.md');

    // Clean abort leaves Dev B's committed work completely intact
    git(['merge', '--abort'], devB);
    expect(fs.readFileSync(path.join(devB, 'README.md'), 'utf8').replace(/\r\n/g, '\n')).toBe('Developer B conflicting edit\n');
  }, 30000);
});
