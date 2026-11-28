#!/usr/bin/env node
/**
 * LIFE OS — Permanent Cross-Platform Team Git Synchronization Tool
 *
 * Commands:
 *   status   -> Show branch, remote tracking, ahead/behind, dirty files, unpushed commits
 *   start    -> Protect local changes, fetch origin, sync base/feature branch safely
 *   sync     -> Fetch origin, safely merge upstream/develop updates, push eligible feature commits
 *   finish   -> Run checks, stage explicitly selected files, commit, sync with develop, and push
 *
 * Safety Guarantees:
 *   - Never runs git reset --hard, git clean -fd, or git push --force.
 *   - Never discards uncommitted changes; uses labeled safety stashes when needed.
 *   - Never pushes or commits directly to main or develop.
 *   - Stops cleanly on merge conflicts and lists exact files needing resolution.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const PROTECTED_BRANCHES = new Set(['main', 'master', 'develop']);

const SECRET_FILE_PATTERNS = [
  /(^|\/)\.env($|\.(?!example$|template$|sample$))/i,
  /\.(pem|key|p12|pfx|jks|keystore)$/i,
  /(^|\/)(id_rsa|id_ed25519|credentials\.json|service[-_]?account.*\.json)$/i,
];

const SECRET_CONTENT_PATTERNS = [
  /AIzaSy[0-9A-Za-z_-]{20,}/,
  /ghp_[0-9A-Za-z]{20,}/,
  /github_pat_[0-9A-Za-z_]{20,}/,
  /sk-[A-Za-z0-9]{20,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];

function validateStagedSafety(repoRoot) {
  const stagedRes = runGit(['diff', '--cached', '--name-only'], { allowFail: true, cwd: repoRoot });
  const stagedFiles = stagedRes.stdout
    ? stagedRes.stdout.split(/\r?\n/).map((f) => f.trim()).filter(Boolean)
    : [];

  if (stagedFiles.length === 0) return { ok: true };

  const sensitive = stagedFiles.filter((file) =>
    SECRET_FILE_PATTERNS.some((pattern) => pattern.test(file.replace(/\\/g, '/')))
  );
  if (sensitive.length > 0) {
    console.error(`\n[BLOCKED] Refusing to commit sensitive file(s): ${sensitive.join(', ')}`);
    console.error('Unstage safely with: git reset HEAD -- <file>');
    return { ok: false };
  }

  const diffRes = runGit(['diff', '--cached', '--unified=0'], { allowFail: true, cwd: repoRoot });
  const addedLines = (diffRes.stdout || '')
    .split(/\r?\n/)
    .filter((line) => line.startsWith('+') && !line.startsWith('+++'));

  for (const line of addedLines) {
    if (SECRET_CONTENT_PATTERNS.some((pattern) => pattern.test(line))) {
      console.error('\n[BLOCKED] Potential API token or private key detected in staged diff.');
      console.error('Move secrets into a gitignored `.env.local` file and unstage before retrying.');
      return { ok: false };
    }
  }

  return { ok: true };
}

function runGit(args, { allowFail = false, capture = true, cwd = process.cwd() } = {}) {
  const res = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  });

  const code = typeof res.status === 'number' ? res.status : 1;
  const stdout = (res.stdout || '').trimEnd();
  const stderr = (res.stderr || '').trimEnd();

  if (code !== 0 && !allowFail) {
    const err = new Error(stderr || stdout || `git ${args.join(' ')} failed with exit code ${code}`);
    err.code = code;
    err.stdout = stdout;
    err.stderr = stderr;
    throw err;
  }

  return { code, stdout, stderr };
}

function runShellCommand(cmd, args, { cwd = process.cwd() } = {}) {
  const isWin = process.platform === 'win32';
  const executable = isWin && cmd === 'npm' ? 'npm.cmd' : cmd;
  const res = spawnSync(executable, args, {
    cwd,
    stdio: 'inherit',
    shell: isWin && executable.endsWith('.cmd'),
  });
  return typeof res.status === 'number' ? res.status : 1;
}

function getRepoRoot() {
  const res = runGit(['rev-parse', '--show-toplevel'], { allowFail: true });
  if (res.code !== 0 || !res.stdout) {
    throw new Error('Not inside a Git repository. Run this command from the Life OS project folder.');
  }
  return res.stdout.trim();
}

function getGitDir(repoRoot) {
  const res = runGit(['rev-parse', '--git-dir'], { cwd: repoRoot });
  const raw = res.stdout.trim();
  return path.isAbsolute(raw) ? raw : path.join(repoRoot, raw);
}

function getInProgressState(gitDir) {
  const conflicts = runGit(['diff', '--name-only', '--diff-filter=U'], { allowFail: true })
    .stdout.split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    isMerging: fs.existsSync(path.join(gitDir, 'MERGE_HEAD')),
    isRebasing:
      fs.existsSync(path.join(gitDir, 'rebase-merge')) ||
      fs.existsSync(path.join(gitDir, 'rebase-apply')),
    isCherryPicking: fs.existsSync(path.join(gitDir, 'CHERRY_PICK_HEAD')),
    conflicts,
  };
}

function getBranchInfo(repoRoot) {
  const branchRes = runGit(['symbolic-ref', '--short', 'HEAD'], { allowFail: true, cwd: repoRoot });
  const branch = branchRes.code === 0 ? branchRes.stdout.trim() : null;
  const headSha = runGit(['rev-parse', '--short', 'HEAD'], { allowFail: true, cwd: repoRoot }).stdout.trim();
  const upstreamRes = runGit(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'], {
    allowFail: true,
    cwd: repoRoot,
  });
  const upstream = upstreamRes.code === 0 ? upstreamRes.stdout.trim() : null;

  return { branch, headSha, upstream };
}

function getWorkingTreeStatus(repoRoot) {
  const res = runGit(['status', '--porcelain'], { cwd: repoRoot });
  const lines = res.stdout ? res.stdout.split(/\r?\n/).filter(Boolean) : [];
  const staged = [];
  const unstaged = [];
  const untracked = [];
  const unmerged = [];

  for (const line of lines) {
    const x = line[0];
    const y = line[1];
    const filePath = line.slice(3).trim();

    if (x === 'U' || y === 'U' || (x === 'A' && y === 'A') || (x === 'D' && y === 'D')) {
      unmerged.push(filePath);
    } else if (x === '?' && y === '?') {
      untracked.push(filePath);
    } else {
      if (x !== ' ' && x !== '?') staged.push(`${x} ${filePath}`);
      if (y !== ' ' && y !== '?') unstaged.push(`${y} ${filePath}`);
    }
  }

  return {
    lines,
    isDirty: lines.length > 0,
    staged,
    unstaged,
    untracked,
    unmerged,
  };
}

function getAheadBehind(refA, refB, repoRoot) {
  const res = runGit(['rev-list', '--left-right', '--count', `${refA}...${refB}`], {
    allowFail: true,
    cwd: repoRoot,
  });
  if (res.code !== 0 || !res.stdout) return null;
  const parts = res.stdout.trim().split(/\s+/);
  if (parts.length !== 2) return null;
  return {
    ahead: Number(parts[0]) || 0,
    behind: Number(parts[1]) || 0,
  };
}

function remoteRefExists(refName, repoRoot) {
  const res = runGit(['show-ref', '--verify', '--quiet', `refs/remotes/${refName}`], {
    allowFail: true,
    cwd: repoRoot,
  });
  return res.code === 0;
}

function getOriginRepoUrl(repoRoot) {
  const res = runGit(['remote', 'get-url', 'origin'], { allowFail: true, cwd: repoRoot });
  if (res.code !== 0) return null;
  return res.stdout.trim().replace(/\.git$/, '');
}

function fetchOrigin(repoRoot) {
  console.log('Fetching latest updates from origin...');
  const res = runGit(['fetch', 'origin', '--prune'], { allowFail: true, cwd: repoRoot });
  if (res.code !== 0) {
    console.warn(`Warning: Could not reach origin (${res.stderr || 'network unavailable'}).`);
    return false;
  }
  console.log('Remote refs updated from origin.');
  return true;
}

function printConflictHelp(conflicts, contextLabel) {
  console.error(`\n[CONFLICT] ${contextLabel} stopped because of merge conflicts.`);
  if (conflicts.length > 0) {
    console.error('Files that need your attention:');
    for (const file of conflicts) {
      console.error(`  - ${file}`);
    }
  }
  console.error('\nHow to resolve safely:');
  console.error('  1. Open each listed file and resolve the <<<<<<<, =======, >>>>>>> markers.');
  console.error('  2. Stage the resolved files: git add <file1> <file2>');
  console.error('  3. Run checks: npm run lint && npm test && npm run build');
  console.error('  4. Complete the merge commit: git commit --no-edit');
  console.error('  5. Push when ready: npm run sync');
  console.error('\nTo cancel this merge safely without losing prior commits: git merge --abort');
}

function ensureNoInProgressOp(gitDir) {
  const state = getInProgressState(gitDir);
  if (state.conflicts.length > 0 || state.isMerging || state.isRebasing || state.isCherryPicking) {
    if (state.conflicts.length > 0) {
      printConflictHelp(state.conflicts, 'Repository already has unresolved conflicts');
    } else if (state.isMerging) {
      console.error('\n[BLOCKED] A merge is currently in progress. Run `git commit --no-edit` or `git merge --abort` first.');
    } else if (state.isRebasing) {
      console.error('\n[BLOCKED] A rebase is currently in progress. Complete it or run `git rebase --abort` first.');
    } else if (state.isCherryPicking) {
      console.error('\n[BLOCKED] A cherry-pick is in progress. Complete it or run `git cherry-pick --abort` first.');
    }
    return false;
  }
  return true;
}

function createSafetyStash(label, repoRoot) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const stashName = `lifeos-${label}-${stamp}`;
  console.log(`Protecting uncommitted changes in safety stash "${stashName}"...`);
  const res = runGit(['stash', 'push', '-u', '-m', stashName], { allowFail: true, cwd: repoRoot });
  if (res.code !== 0) {
    console.error('Could not stash local changes safely:', res.stderr || res.stdout);
    return null;
  }
  return stashName;
}

function restoreSafetyStash(stashName, repoRoot) {
  if (!stashName) return true;
  console.log(`Restoring your local changes from "${stashName}"...`);
  const res = runGit(['stash', 'pop'], { allowFail: true, cwd: repoRoot });
  if (res.code !== 0) {
    console.error('\n[ATTENTION] Your pulled/merged branch succeeded, but restoring your local stash hit a conflict.');
    console.error('Your work is STILL SAFE in `git stash list`. Resolve the conflicted files, then run `git stash drop` once verified.');
    const conflicts = getInProgressState(getGitDir(repoRoot)).conflicts;
    if (conflicts.length > 0) {
      console.error('Conflicted files:');
      conflicts.forEach((f) => console.error(`  - ${f}`));
    }
    return false;
  }
  console.log('Local uncommitted changes restored cleanly.');
  return true;
}

function safeMergeRef(targetRef, label, repoRoot) {
  if (!remoteRefExists(targetRef, repoRoot)) {
    return { status: 'missing' };
  }
  const ab = getAheadBehind('HEAD', targetRef, repoRoot);
  if (ab && ab.behind === 0) {
    console.log(`Already up to date with ${targetRef}.`);
    return { status: 'uptodate' };
  }

  console.log(`Integrating ${ab ? `${ab.behind} commit(s) from ` : ''}${targetRef}...`);
  const res = runGit(['merge', '--no-edit', targetRef], { allowFail: true, cwd: repoRoot });
  if (res.code !== 0) {
    const conflicts = getInProgressState(getGitDir(repoRoot)).conflicts;
    if (conflicts.length > 0) {
      printConflictHelp(conflicts, `Merging ${targetRef} (${label})`);
      return { status: 'conflict', conflicts };
    }
    console.error(`\n[ERROR] Merge of ${targetRef} failed: ${res.stderr || res.stdout}`);
    return { status: 'error' };
  }
  console.log(`Successfully integrated ${targetRef}.`);
  return { status: 'merged' };
}

function safePushFeatureBranch(branch, repoRoot) {
  if (PROTECTED_BRANCHES.has(branch)) {
    console.error(`\n[BLOCKED] Direct pushes to "${branch}" are not allowed.`);
    console.error('Create a feature branch and open a Pull Request targeting develop instead.');
    return false;
  }

  const upstreamRes = runGit(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'], {
    allowFail: true,
    cwd: repoRoot,
  });
  const hasUpstream = upstreamRes.code === 0;
  const args = hasUpstream ? ['push', 'origin', branch] : ['push', '-u', 'origin', branch];

  console.log(`Pushing branch "${branch}" to origin...`);
  const res = runGit(args, { allowFail: true, cwd: repoRoot });
  if (res.code !== 0) {
    const output = `${res.stderr}\n${res.stdout}`;
    if (/non-fast-forward|fetch first|rejected/i.test(output)) {
      console.error('\n[PUSH REJECTED] origin has newer commits that are not in your local branch.');
      console.error('Run `npm run sync` to fetch and safely merge remote changes before pushing again.');
      console.error('Never use `git push --force` on shared branches.');
    } else {
      console.error(`\n[PUSH FAILED] ${output}`);
      console.error('Check your network/GitHub authentication and try `npm run sync` again.');
    }
    return false;
  }

  console.log(`Pushed "${branch}" to origin successfully.`);
  const repoUrl = getOriginRepoUrl(repoRoot);
  if (repoUrl && repoUrl.includes('github.com')) {
    console.log(`Pull Request link (targeting develop): ${repoUrl}/compare/develop...${encodeURIComponent(branch)}?expand=1`);
  }
  return true;
}

function askQuestion(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function parseCliArgs(argv) {
  const command = argv[0] || 'status';
  const flags = {
    branch: null,
    message: null,
    files: null,
    all: false,
    noStash: false,
    skipChecks: false,
    offline: false,
  };

  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if ((arg === '--branch' || arg === '-b') && argv[i + 1]) {
      flags.branch = argv[++i];
    } else if ((arg === '--message' || arg === '-m') && argv[i + 1]) {
      flags.message = argv[++i];
    } else if ((arg === '--files' || arg === '-f') && argv[i + 1]) {
      flags.files = argv[++i]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg === '--all' || arg === '-a') {
      flags.all = true;
    } else if (arg === '--no-stash') {
      flags.noStash = true;
    } else if (arg === '--skip-checks') {
      flags.skipChecks = true;
    } else if (arg === '--offline') {
      flags.offline = true;
    }
  }

  return { command, flags };
}

async function cmdStatus(repoRoot, flags) {
  const gitDir = getGitDir(repoRoot);
  const inProgress = getInProgressState(gitDir);
  if (!flags.offline) {
    fetchOrigin(repoRoot);
  }

  const { branch, headSha, upstream } = getBranchInfo(repoRoot);
  const wt = getWorkingTreeStatus(repoRoot);

  console.log('\n=== LIFE OS Git Sync Status ===');
  console.log(`Local branch:   ${branch ? branch : `DETACHED HEAD (${headSha})`}`);
  console.log(`Remote branch:  ${upstream || 'None (not pushed yet)'}`);

  let syncSummary = 'UNKNOWN';
  if (inProgress.conflicts.length > 0 || inProgress.isMerging || inProgress.isRebasing) {
    syncSummary = 'ACTION REQUIRED (merge/rebase or conflicts in progress)';
  } else if (!branch) {
    syncSummary = 'DETACHED HEAD (switch to a branch before committing)';
  } else if (upstream && remoteRefExists(upstream, repoRoot)) {
    const ab = getAheadBehind('HEAD', upstream, repoRoot);
    if (ab) {
      console.log(`Remote diff:    ${ab.ahead} ahead / ${ab.behind} behind ${upstream}`);
      if (ab.ahead === 0 && ab.behind === 0) syncSummary = 'UP TO DATE';
      else if (ab.ahead > 0 && ab.behind === 0) syncSummary = 'AHEAD (unpushed local commits)';
      else if (ab.ahead === 0 && ab.behind > 0) syncSummary = 'BEHIND (remote has updates — run npm run sync)';
      else syncSummary = 'DIVERGED (run npm run sync to merge safely)';
    }
  } else if (branch && !PROTECTED_BRANCHES.has(branch)) {
    syncSummary = 'LOCAL ONLY (feature branch not pushed to origin yet)';
  }

  if (remoteRefExists('origin/develop', repoRoot) && branch !== 'develop') {
    const vsDev = getAheadBehind('HEAD', 'origin/develop', repoRoot);
    if (vsDev) {
      console.log(`Vs develop:     ${vsDev.ahead} ahead / ${vsDev.behind} behind origin/develop`);
    }
  }

  console.log(`Sync status:    ${syncSummary}`);
  console.log(`Working tree:   ${wt.isDirty ? `${wt.lines.length} uncommitted item(s)` : 'Clean'}`);

  if (wt.staged.length > 0) {
    console.log('  Staged:');
    wt.staged.forEach((item) => console.log(`    ${item}`));
  }
  if (wt.unstaged.length > 0) {
    console.log('  Modified (unstaged):');
    wt.unstaged.forEach((item) => console.log(`    ${item}`));
  }
  if (wt.untracked.length > 0) {
    console.log('  Untracked:');
    wt.untracked.forEach((item) => console.log(`    ?? ${item}`));
  }
  if (inProgress.conflicts.length > 0) {
    console.log('  Unresolved conflicts:');
    inProgress.conflicts.forEach((item) => console.log(`    UU ${item}`));
  }

  if (upstream && remoteRefExists(upstream, repoRoot)) {
    const unpushed = runGit(['log', `${upstream}..HEAD`, '--oneline'], { allowFail: true, cwd: repoRoot }).stdout;
    if (unpushed) {
      console.log('Unpushed commits:');
      unpushed.split(/\r?\n/).forEach((l) => console.log(`  ${l}`));
    }
  } else if (remoteRefExists('origin/develop', repoRoot)) {
    const aheadCommits = runGit(['log', 'origin/develop..HEAD', '--oneline'], { allowFail: true, cwd: repoRoot }).stdout;
    if (aheadCommits) {
      console.log('Commits ahead of origin/develop:');
      aheadCommits.split(/\r?\n/).forEach((l) => console.log(`  ${l}`));
    }
  }

  console.log('');
  return 0;
}

async function cmdStart(repoRoot, flags) {
  const gitDir = getGitDir(repoRoot);
  if (!ensureNoInProgressOp(gitDir)) return 1;

  const { branch } = getBranchInfo(repoRoot);
  if (!branch) {
    console.error('[BLOCKED] HEAD is detached. Switch to a branch first (e.g. `git checkout develop`).');
    return 1;
  }

  const wt = getWorkingTreeStatus(repoRoot);
  let stashName = null;
  if (wt.isDirty) {
    if (flags.noStash) {
      console.error('[BLOCKED] Uncommitted changes detected and --no-stash was passed. Commit or stash them first.');
      return 1;
    }
    stashName = createSafetyStash('sync-start', repoRoot);
    if (!stashName) return 1;
  }

  const fetched = fetchOrigin(repoRoot);
  if (!fetched) {
    restoreSafetyStash(stashName, repoRoot);
    return 1;
  }

  if (flags.branch) {
    const targetBranch = flags.branch.trim();
    if (PROTECTED_BRANCHES.has(targetBranch)) {
      console.error(`[BLOCKED] "${targetBranch}" is a shared branch. Choose a feature branch name like feature/<area>-<yourname>.`);
      restoreSafetyStash(stashName, repoRoot);
      return 1;
    }

    const localExists = runGit(['show-ref', '--verify', '--quiet', `refs/heads/${targetBranch}`], {
      allowFail: true,
      cwd: repoRoot,
    }).code === 0;

    if (localExists) {
      runGit(['checkout', targetBranch], { cwd: repoRoot });
      console.log(`Switched to existing branch "${targetBranch}".`);
    } else if (remoteRefExists(`origin/${targetBranch}`, repoRoot)) {
      runGit(['checkout', '-b', targetBranch, '--track', `origin/${targetBranch}`], { cwd: repoRoot });
      console.log(`Checked out remote branch "origin/${targetBranch}".`);
    } else {
      const baseRef = remoteRefExists('origin/develop', repoRoot) ? 'origin/develop' : 'origin/main';
      runGit(['checkout', '-b', targetBranch, baseRef], { cwd: repoRoot });
      console.log(`Created new feature branch "${targetBranch}" from ${baseRef}.`);
    }
  } else if (PROTECTED_BRANCHES.has(branch)) {
    const targetRef = `origin/${branch}`;
    if (remoteRefExists(targetRef, repoRoot)) {
      const ff = runGit(['merge', '--ff-only', targetRef], { allowFail: true, cwd: repoRoot });
      if (ff.code !== 0) {
        console.error(`[ATTENTION] Local "${branch}" has diverged from ${targetRef}.`);
        console.error('Do not commit directly to shared branches. Create a feature branch for any local commits.');
        restoreSafetyStash(stashName, repoRoot);
        return 1;
      }
      console.log(`Updated local "${branch}" to match ${targetRef}.`);
    }
    console.log('\n[REMINDER] You are on a shared branch (`' + branch + '`).');
    console.log('Before making edits, switch to your feature branch:');
    console.log('  npm run sync-start -- --branch feature/<module>-<yourname>');
    restoreSafetyStash(stashName, repoRoot);
    return 0;
  }

  // On a feature branch: integrate remote feature branch and origin/develop
  const activeBranch = getBranchInfo(repoRoot).branch;
  const upstreamRes = safeMergeRef(`origin/${activeBranch}`, 'remote feature branch', repoRoot);
  if (upstreamRes.status === 'conflict' || upstreamRes.status === 'error') {
    if (stashName) {
      console.log(`Note: Your prior uncommitted changes remain safely stashed as "${stashName}".`);
    }
    return 1;
  }

  const devRes = safeMergeRef('origin/develop', 'shared develop branch', repoRoot);
  if (devRes.status === 'conflict' || devRes.status === 'error') {
    if (stashName) {
      console.log(`Note: Your prior uncommitted changes remain safely stashed as "${stashName}".`);
    }
    return 1;
  }

  if (!restoreSafetyStash(stashName, repoRoot)) return 1;
  console.log(`\nWorkspace ready on "${activeBranch}".`);
  return 0;
}

async function cmdSync(repoRoot, flags) {
  const gitDir = getGitDir(repoRoot);
  if (!ensureNoInProgressOp(gitDir)) return 1;

  const { branch, upstream } = getBranchInfo(repoRoot);
  if (!branch) {
    console.error('[BLOCKED] HEAD is detached. Switch to your feature branch first.');
    return 1;
  }

  const wt = getWorkingTreeStatus(repoRoot);
  let stashName = null;
  if (wt.isDirty) {
    if (flags.noStash) {
      console.error('[BLOCKED] Uncommitted changes detected and --no-stash was passed. Commit or stash them first.');
      return 1;
    }
    stashName = createSafetyStash('sync', repoRoot);
    if (!stashName) return 1;
  }

  const fetched = fetchOrigin(repoRoot);
  if (!fetched) {
    restoreSafetyStash(stashName, repoRoot);
    return 1;
  }

  if (PROTECTED_BRANCHES.has(branch)) {
    const targetRef = `origin/${branch}`;
    if (remoteRefExists(targetRef, repoRoot)) {
      const ff = runGit(['merge', '--ff-only', targetRef], { allowFail: true, cwd: repoRoot });
      if (ff.code !== 0) {
        console.error(`[ATTENTION] Local "${branch}" cannot fast-forward to ${targetRef}.`);
        console.error('Move local commits to a feature branch instead of forcing shared branches.');
        restoreSafetyStash(stashName, repoRoot);
        return 1;
      }
      console.log(`Fast-forwarded "${branch}" to ${targetRef}.`);
    }
    restoreSafetyStash(stashName, repoRoot);
    return 0;
  }

  // Feature branch: integrate origin/<branch> and origin/develop
  const upstreamRes = safeMergeRef(`origin/${branch}`, 'remote feature branch', repoRoot);
  if (upstreamRes.status === 'conflict' || upstreamRes.status === 'error') {
    if (stashName) {
      console.log(`Note: Your prior uncommitted changes remain safely stashed as "${stashName}".`);
    }
    return 1;
  }

  const devRes = safeMergeRef('origin/develop', 'shared develop branch', repoRoot);
  if (devRes.status === 'conflict' || devRes.status === 'error') {
    if (stashName) {
      console.log(`Note: Your prior uncommitted changes remain safely stashed as "${stashName}".`);
    }
    return 1;
  }

  if (!restoreSafetyStash(stashName, repoRoot)) return 1;

  // Check if there are commits eligible to push
  const compareRef = upstream && remoteRefExists(upstream, repoRoot) ? upstream : 'origin/develop';
  const ab = getAheadBehind('HEAD', compareRef, repoRoot);
  if (ab && ab.ahead > 0) {
    const pushed = safePushFeatureBranch(branch, repoRoot);
    return pushed ? 0 : 1;
  }

  console.log('No unpushed commits on this feature branch. Sync complete.');
  return 0;
}

async function cmdFinish(repoRoot, flags) {
  const gitDir = getGitDir(repoRoot);
  if (!ensureNoInProgressOp(gitDir)) return 1;

  const { branch } = getBranchInfo(repoRoot);
  if (!branch) {
    console.error('[BLOCKED] HEAD is detached. Switch to a feature branch first.');
    return 1;
  }

  if (PROTECTED_BRANCHES.has(branch)) {
    console.error(`\n[BLOCKED] You are on "${branch}". Never commit or push directly to shared branches.`);
    console.error('Create a feature branch first:');
    console.error('  npm run sync-start -- --branch feature/<module>-<yourname>');
    return 1;
  }

  const wt = getWorkingTreeStatus(repoRoot);

  // Stage explicitly selected changes if working tree has changes
  if (wt.isDirty) {
    if (flags.files && flags.files.length > 0) {
      console.log(`Staging explicitly selected files: ${flags.files.join(', ')}`);
      runGit(['add', '--', ...flags.files], { cwd: repoRoot });
    } else if (flags.all) {
      console.log('Staging all modified and new files (--all explicitly passed)...');
      runGit(['add', '-A'], { cwd: repoRoot });
    } else if (wt.staged.length > 0 && wt.unstaged.length === 0 && wt.untracked.length === 0) {
      console.log('Using already-staged changes.');
    } else if (process.stdin.isTTY) {
      console.log('\nCurrent uncommitted changes:');
      wt.lines.forEach((l) => console.log(`  ${l}`));
      const selection = await askQuestion(
        '\nEnter comma-separated file paths to commit (or type "staged" to use staged files, or "all" to stage everything): '
      );
      if (!selection) {
        console.error('No files selected. Commit aborted safely.');
        return 1;
      }
      if (selection.toLowerCase() === 'all') {
        runGit(['add', '-A'], { cwd: repoRoot });
      } else if (selection.toLowerCase() !== 'staged') {
        const chosen = selection.split(',').map((s) => s.trim()).filter(Boolean);
        if (chosen.length === 0) {
          console.error('No valid files specified. Commit aborted safely.');
          return 1;
        }
        runGit(['add', '--', ...chosen], { cwd: repoRoot });
      }
    } else if (wt.staged.length === 0) {
      console.error('\n[BLOCKED] Uncommitted changes exist, but nothing is staged.');
      console.error('Stage files explicitly (`git add <file>`), or pass `--files file1,file2` or `--all` to `npm run sync-finish`.');
      return 1;
    }
  }

  // Block accidental staging of .env files, keys, or hardcoded API tokens before checks & commit
  if (!validateStagedSafety(repoRoot).ok) {
    return 1;
  }

  // Run verification checks before committing
  if (!flags.skipChecks) {
    console.log('\nRunning verification checks (lint, test, build)...');
    for (const scriptName of ['lint', 'test', 'build']) {
      console.log(`> npm run ${scriptName}`);
      const status = runShellCommand('npm', ['run', scriptName], { cwd: repoRoot });
      if (status !== 0) {
        console.error(`\n[CHECKS FAILED] "npm run ${scriptName}" exited with code ${status}.`);
        console.error('Fix the reported issues before committing/pushing. Your working tree was preserved.');
        return status;
      }
    }
  }

  // Commit if there are staged changes
  const stagedAfter = getWorkingTreeStatus(repoRoot).staged;
  if (stagedAfter.length > 0) {
    let commitMsg = flags.message;
    if (!commitMsg && process.stdin.isTTY) {
      commitMsg = await askQuestion('\nCommit message (e.g. feat(goals): add milestone editor): ');
    }
    if (!commitMsg || !commitMsg.trim()) {
      console.error('\n[ABORTED] A non-empty commit message is required (`--message "..."`).');
      return 1;
    }
    const commitRes = runGit(['commit', '-m', commitMsg.trim()], { allowFail: true, cwd: repoRoot });
    if (commitRes.code !== 0) {
      console.error(`\n[COMMIT FAILED] ${commitRes.stderr || commitRes.stdout}`);
      console.error('Resolve the issue and re-run `npm run sync-finish`.');
      return 1;
    }
    console.log('Commit created successfully.');
  } else {
    console.log('No staged changes to commit. Checking remote sync and push...');
  }

  // Fetch & integrate before pushing (protecting any remaining unstaged edits)
  const remainingWt = getWorkingTreeStatus(repoRoot);
  let stashName = null;
  if (remainingWt.isDirty) {
    stashName = createSafetyStash('sync-finish', repoRoot);
    if (!stashName) return 1;
  }

  if (!fetchOrigin(repoRoot)) {
    restoreSafetyStash(stashName, repoRoot);
    return 1;
  }

  const upstreamRes = safeMergeRef(`origin/${branch}`, 'remote feature branch', repoRoot);
  if (upstreamRes.status === 'conflict' || upstreamRes.status === 'error') {
    return 1;
  }

  const devRes = safeMergeRef('origin/develop', 'shared develop branch', repoRoot);
  if (devRes.status === 'conflict' || devRes.status === 'error') {
    return 1;
  }

  if (!restoreSafetyStash(stashName, repoRoot)) return 1;

  const pushed = safePushFeatureBranch(branch, repoRoot);
  return pushed ? 0 : 1;
}

async function cmdSetup(repoRoot) {
  const defaults = [
    ['pull.rebase', 'false'],
    ['fetch.prune', 'true'],
    ['push.autoSetupRemote', 'true'],
    ['rerere.enabled', 'true'],
    ['merge.conflictstyle', 'diff3'],
  ];
  for (const [key, value] of defaults) {
    runGit(['config', '--local', key, value], { cwd: repoRoot });
  }
  console.log('Configured safe local Git defaults: pull.rebase=false, fetch.prune=true, push.autoSetupRemote=true, rerere.enabled=true, merge.conflictstyle=diff3.');
  return 0;
}

async function main() {
  const { command, flags } = parseCliArgs(process.argv.slice(2));
  const repoRoot = getRepoRoot();

  switch (command) {
    case 'status':
    case 'sync-status':
      process.exit(await cmdStatus(repoRoot, flags));
      break;
    case 'start':
    case 'sync-start':
      process.exit(await cmdStart(repoRoot, flags));
      break;
    case 'sync':
      process.exit(await cmdSync(repoRoot, flags));
      break;
    case 'finish':
    case 'sync-finish':
      process.exit(await cmdFinish(repoRoot, flags));
      break;
    case 'setup':
    case 'sync-setup':
      process.exit(await cmdSetup(repoRoot));
      break;
    default:
      console.error(`Unknown sync command: "${command}"`);
      console.error('Available commands: start, status, sync, finish, setup');
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(`\n[SYNC ERROR] ${err.message}`);
  process.exit(1);
});
