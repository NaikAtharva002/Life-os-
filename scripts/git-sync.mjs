#!/usr/bin/env node
/**
 * LIFE OS — Permanent Cross-Platform Team Git Synchronization CLI
 *
 * Single source of truth used by:
 *   - npm run sync / sync-start / sync-status / sync-finish
 *   - scripts/sync*.ps1 (Windows PowerShell)
 *   - scripts/sync*.sh  (macOS / Linux / Git Bash)
 *
 * Safety guarantees:
 *   - Never runs git reset --hard, git clean -fd, or git push --force on shared branches.
 *   - Never discards uncommitted changes; auto-stashes safely when needed.
 *   - Requires explicit file staging (or --files / interactive pick) in sync-finish.
 *   - Always fetches and merges shared updates cleanly before pushing feature branches.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { pathToFileURL } from 'node:url';

const PROTECTED_BRANCHES = new Set(['main', 'develop']);
const FORBIDDEN_SECRET_PATTERNS = [/^\.env($|\.)/i, /\.pem$/i, /\.key$/i, /\.cert$/i];

export function runGit(args, cwd = process.cwd(), options = {}) {
  try {
    const stdout = execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      ...options,
    });
    return { ok: true, code: 0, stdout: stdout.trimEnd(), stderr: '' };
  } catch (err) {
    return {
      ok: false,
      code: typeof err.status === 'number' ? err.status : 1,
      stdout: (err.stdout || '').toString().trimEnd(),
      stderr: (err.stderr || err.message || '').toString().trimEnd(),
    };
  }
}

export function getRepoRoot(cwd = process.cwd()) {
  const res = runGit(['rev-parse', '--show-toplevel'], cwd);
  if (!res.ok) {
    throw new Error('Not inside a Git repository. Clone LIFE OS first: git clone https://github.com/NaikAtharva002/Life-os-.git');
  }
  return res.stdout.trim();
}

export function getGitDir(cwd = process.cwd()) {
  const res = runGit(['rev-parse', '--git-dir'], cwd);
  if (!res.ok) return path.join(cwd, '.git');
  return path.isAbsolute(res.stdout.trim())
    ? res.stdout.trim()
    : path.resolve(cwd, res.stdout.trim());
}

export function slugifyBranchName(rawName) {
  const clean = rawName
    .trim()
    .toLowerCase()
    .replace(/^feature\//, '')
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean ? `feature/${clean}` : '';
}

export function isSecretLikeFile(filePath) {
  const base = path.basename(filePath);
  return FORBIDDEN_SECRET_PATTERNS.some((re) => re.test(base));
}

export function parseStatusLines(porcelainOutput) {
  const staged = [];
  const unstaged = [];
  const untracked = [];
  const conflicted = [];

  for (const line of porcelainOutput.split(/\r?\n/)) {
    if (!line || line.length < 4) continue;
    const x = line[0];
    const y = line[1];
    const filePath = line.slice(3).replace(/^"(.*)"$/, '$1');

    if (x === 'U' || y === 'U' || (x === 'A' && y === 'A') || (x === 'D' && y === 'D')) {
      conflicted.push(filePath);
      continue;
    }
    if (x === '?' && y === '?') {
      untracked.push(filePath);
      continue;
    }
    if (x !== ' ') staged.push(filePath);
    if (y !== ' ') unstaged.push(filePath);
  }

  return { staged, unstaged, untracked, conflicted };
}

export function refExists(refName, cwd) {
  return runGit(['show-ref', '--verify', '--quiet', refName], cwd).ok;
}

export function hasOriginRemote(cwd) {
  const remotes = runGit(['remote'], cwd);
  return remotes.ok && remotes.stdout.split(/\r?\n/).includes('origin');
}

export function getSharedBaseBranch(cwd) {
  if (refExists('refs/remotes/origin/develop', cwd)) return 'origin/develop';
  if (refExists('refs/heads/develop', cwd)) return 'develop';
  if (refExists('refs/remotes/origin/main', cwd)) return 'origin/main';
  if (refExists('refs/heads/main', cwd)) return 'main';
  return null;
}

export function getSyncState(cwd = process.cwd()) {
  const root = getRepoRoot(cwd);
  const gitDir = getGitDir(root);
  const headRes = runGit(['symbolic-ref', '--short', 'HEAD'], root);
  const branch = headRes.ok ? headRes.stdout.trim() : null;
  const detachedHead = !headRes.ok;

  const upstreamRes = runGit(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'], root);
  const upstream = upstreamRes.ok ? upstreamRes.stdout.trim() : null;

  const statusRes = runGit(['status', '--porcelain'], root);
  const files = parseStatusLines(statusRes.ok ? statusRes.stdout : '');

  const mergeInProgress = fs.existsSync(path.join(gitDir, 'MERGE_HEAD'));
  const rebaseInProgress =
    fs.existsSync(path.join(gitDir, 'rebase-merge')) ||
    fs.existsSync(path.join(gitDir, 'rebase-apply'));
  const cherryPickInProgress = fs.existsSync(path.join(gitDir, 'CHERRY_PICK_HEAD'));

  let aheadUpstream = 0;
  let behindUpstream = 0;
  if (upstream) {
    const revRes = runGit(['rev-list', '--left-right', '--count', `${upstream}...HEAD`], root);
    if (revRes.ok) {
      const [behindStr, aheadStr] = revRes.stdout.trim().split(/\s+/);
      behindUpstream = Number(behindStr) || 0;
      aheadUpstream = Number(aheadStr) || 0;
    }
  }

  const sharedBase = getSharedBaseBranch(root);
  let aheadBase = 0;
  let behindBase = 0;
  if (sharedBase && branch) {
    const revBase = runGit(['rev-list', '--left-right', '--count', `${sharedBase}...HEAD`], root);
    if (revBase.ok) {
      const [behindStr, aheadStr] = revBase.stdout.trim().split(/\s+/);
      behindBase = Number(behindStr) || 0;
      aheadBase = Number(aheadStr) || 0;
    }
  }

  const recentUnpushed = upstream
    ? runGit(['log', `${upstream}..HEAD`, '--oneline'], root).stdout.split(/\r?\n/).filter(Boolean)
    : branch && refExists('refs/remotes/origin/main', root)
    ? runGit(['log', 'origin/main..HEAD', '--oneline'], root).stdout.split(/\r?\n/).filter(Boolean)
    : [];

  const isDirty =
    files.staged.length > 0 ||
    files.unstaged.length > 0 ||
    files.untracked.length > 0 ||
    files.conflicted.length > 0;

  let syncSummary = 'SYNCED';
  if (files.conflicted.length > 0 || mergeInProgress || rebaseInProgress || cherryPickInProgress) {
    syncSummary = 'ACTION_REQUIRED (conflict or operation in progress)';
  } else if (behindUpstream > 0 && aheadUpstream > 0) {
    syncSummary = 'DIVERGED (pull/merge remote updates before pushing)';
  } else if (behindUpstream > 0 || behindBase > 0) {
    syncSummary = 'BEHIND (remote has newer updates)';
  } else if (aheadUpstream > 0 || (!upstream && recentUnpushed.length > 0)) {
    syncSummary = 'AHEAD (local commits ready to push)';
  } else if (isDirty) {
    syncSummary = 'UNCOMMITTED_CHANGES';
  }

  return {
    root,
    branch,
    detachedHead,
    upstream,
    sharedBase,
    aheadUpstream,
    behindUpstream,
    aheadBase,
    behindBase,
    recentUnpushed,
    files,
    isDirty,
    mergeInProgress,
    rebaseInProgress,
    cherryPickInProgress,
    syncSummary,
  };
}

function printConflictGuidance(conflictedFiles, operationLabel = 'merge') {
  console.error('\n[CONFLICT DETECTED] Synchronization paused safely to protect all changes.');
  if (conflictedFiles.length > 0) {
    console.error('Files requiring manual attention:');
    for (const f of conflictedFiles) {
      console.error(`  - ${f}`);
    }
  }
  console.error('\nHow to resolve safely:');
  console.error('  1. Open each listed file and look for <<<<<<<, =======, >>>>>>> markers.');
  console.error('  2. Keep the intended code and remove the conflict markers.');
  console.error('  3. Mark each resolved file as ready: git add <file>');
  if (operationLabel === 'rebase') {
    console.error('  4. Complete rebase: git rebase --continue   (or cancel safely: git rebase --abort)');
  } else {
    console.error('  4. Finalize merge commit: git commit --no-edit   (or cancel safely: git merge --abort)');
  }
  console.error('  5. Re-run: npm run sync\n');
}

function guardInProgressState(state) {
  if (state.files.conflicted.length > 0) {
    printConflictGuidance(state.files.conflicted, state.rebaseInProgress ? 'rebase' : 'merge');
    return false;
  }
  if (state.mergeInProgress) {
    console.error('[BLOCKED] A Git merge is already in progress. Finish with "git commit" or cancel with "git merge --abort".');
    return false;
  }
  if (state.rebaseInProgress) {
    console.error('[BLOCKED] A Git rebase is in progress. Finish with "git rebase --continue" or cancel with "git rebase --abort".');
    return false;
  }
  if (state.cherryPickInProgress) {
    console.error('[BLOCKED] A Git cherry-pick is in progress. Finish with "git cherry-pick --continue" or cancel with "git cherry-pick --abort".');
    return false;
  }
  if (state.detachedHead || !state.branch) {
    console.error('[BLOCKED] Detached HEAD detected. Create or switch to a branch first (e.g., git switch -c feature/recovery).');
    return false;
  }
  return true;
}

function fetchOrigin(cwd) {
  if (!hasOriginRemote(cwd)) {
    return { ok: true, skipped: true };
  }
  const res = runGit(['fetch', 'origin', '--prune'], cwd);
  if (!res.ok) {
    console.error('[FETCH FAILED] Could not reach remote "origin". Check internet/GitHub auth.');
    if (res.stderr) console.error(res.stderr);
  }
  return res;
}

function protectDirtyWorkspace(cwd, label) {
  const status = parseStatusLines(runGit(['status', '--porcelain'], cwd).stdout);
  const dirty =
    status.staged.length > 0 || status.unstaged.length > 0 || status.untracked.length > 0;
  if (!dirty) return null;

  const stashMsg = `lifeos-${label}-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  const res = runGit(['stash', 'push', '--include-untracked', '-m', stashMsg], cwd);
  if (!res.ok) {
    throw new Error(`Could not safely stash uncommitted changes: ${res.stderr}`);
  }
  console.log(`[PROTECTED] Temporarily stashed uncommitted changes as "${stashMsg}".`);
  return stashMsg;
}

function restoreProtectedWorkspace(cwd, stashMsg) {
  if (!stashMsg) return true;
  const popRes = runGit(['stash', 'pop'], cwd);
  if (!popRes.ok) {
    const conflicts = parseStatusLines(runGit(['status', '--porcelain'], cwd).stdout).conflicted;
    console.error('\n[STASH RESTORE CONFLICT] Your uncommitted edits are still safely stored in git stash.');
    if (conflicts.length > 0) {
      printConflictGuidance(conflicts, 'merge');
    } else {
      console.error(popRes.stderr || popRes.stdout);
      console.error('Inspect stash safely with: git stash list');
    }
    return false;
  }
  console.log('[RESTORED] Uncommitted local changes re-applied cleanly.');
  return true;
}

export function cmdStatus({ cwd = process.cwd(), fetch = false } = {}) {
  const root = getRepoRoot(cwd);
  if (fetch) {
    fetchOrigin(root);
  }
  const state = getSyncState(root);

  console.log('\n=== LIFE OS Git Synchronization Status ===');
  console.log(`Repository : ${state.root}`);
  console.log(`Local Branch : ${state.branch || '(DETACHED HEAD)'}`);
  console.log(`Remote Branch: ${state.upstream || '(none set — will configure on push)'}`);
  if (state.sharedBase) {
    console.log(`Shared Base  : ${state.sharedBase} (ahead ${state.aheadBase}, behind ${state.behindBase})`);
  }
  console.log(`Sync Status  : ${state.syncSummary}`);
  console.log(
    `Changes      : ${state.files.staged.length} staged, ${state.files.unstaged.length} modified, ${state.files.untracked.length} untracked, ${state.files.conflicted.length} conflicted`
  );
  if (state.recentUnpushed.length > 0) {
    console.log('Unpushed Commits:');
    for (const line of state.recentUnpushed) {
      console.log(`  - ${line}`);
    }
  }
  console.log('');
  return state;
}

export function cmdStart({ cwd = process.cwd(), featureName, noFetch = false } = {}) {
  const state = getSyncState(cwd);
  if (!guardInProgressState(state)) return { ok: false, state };

  if (!noFetch) {
    const fetchRes = fetchOrigin(state.root);
    if (!fetchRes.ok) return { ok: false, step: 'fetch' };
  }

  let stashMsg = null;
  const normalizedFeature = featureName ? slugifyBranchName(featureName) : null;

  try {
    if (normalizedFeature) {
      // Starting or switching to a feature branch from updated develop (or main)
      stashMsg = protectDirtyWorkspace(state.root, 'sync-start');

      const hasOriginDevelop = refExists('refs/remotes/origin/develop', state.root);
      const hasLocalDevelop = refExists('refs/heads/develop', state.root);
      const hasOriginMain = refExists('refs/remotes/origin/main', state.root);

      const baseBranch = hasOriginDevelop || hasLocalDevelop ? 'develop' : 'main';
      const baseRemote = baseBranch === 'develop' && hasOriginDevelop
        ? 'origin/develop'
        : hasOriginMain
        ? 'origin/main'
        : null;

      if (!refExists(`refs/heads/${baseBranch}`, state.root) && baseRemote) {
        const trackRes = runGit(['checkout', '-b', baseBranch, baseRemote], state.root);
        if (!trackRes.ok) throw new Error(trackRes.stderr);
      } else {
        const sw = runGit(['checkout', baseBranch], state.root);
        if (!sw.ok) throw new Error(sw.stderr);
      }

      if (baseRemote) {
        const ffRes = runGit(['merge', '--ff-only', baseRemote], state.root);
        if (!ffRes.ok) {
          console.error(`[BLOCKED] Local "${baseBranch}" diverged from "${baseRemote}".`);
          console.error(`Recovery: never force-overwrite. Move local commits onto a feature branch or inspect with "git log ${baseRemote}..${baseBranch}".`);
          restoreProtectedWorkspace(state.root, stashMsg);
          return { ok: false, step: 'ff-base' };
        }
      }

      if (refExists(`refs/heads/${normalizedFeature}`, state.root)) {
        const swFeat = runGit(['checkout', normalizedFeature], state.root);
        if (!swFeat.ok) throw new Error(swFeat.stderr);
        console.log(`[READY] Switched to existing branch "${normalizedFeature}".`);
      } else {
        const crFeat = runGit(['checkout', '-b', normalizedFeature], state.root);
        if (!crFeat.ok) throw new Error(crFeat.stderr);
        console.log(`[READY] Created fresh feature branch "${normalizedFeature}" from latest "${baseBranch}".`);
      }

      const restored = restoreProtectedWorkspace(state.root, stashMsg);
      if (!restored) return { ok: false, step: 'stash-pop' };
    } else {
      // Sync workspace updates cleanly on current branch
      const updated = getSyncState(state.root);
      if (updated.upstream && updated.behindUpstream > 0) {
        stashMsg = protectDirtyWorkspace(state.root, 'sync-start');
        const mergeRes = runGit(['merge', '--no-edit', updated.upstream], state.root);
        if (!mergeRes.ok) {
          const conflicts = parseStatusLines(runGit(['status', '--porcelain'], state.root).stdout).conflicted;
          printConflictGuidance(conflicts, 'merge');
          if (stashMsg) {
            console.log(`[NOTE] Your prior uncommitted changes remain safe in stash "${stashMsg}".`);
          }
          return { ok: false, step: 'merge-upstream', conflicts };
        }
        const restored = restoreProtectedWorkspace(state.root, stashMsg);
        if (!restored) return { ok: false, step: 'stash-pop' };
      } else {
        console.log(`[WORKSPACE READY] On branch "${updated.branch}".`);
        if (updated.behindBase > 0 && updated.sharedBase) {
          console.log(`[INFO] ${updated.sharedBase} has ${updated.behindBase} new commit(s). Run "npm run sync" when ready to integrate them.`);
        }
      }
    }

    cmdStatus({ cwd: state.root, fetch: false });
    return { ok: true };
  } catch (err) {
    console.error(`[ERROR] sync-start failed safely: ${err.message}`);
    return { ok: false, error: err.message };
  }
}

export function cmdSync({ cwd = process.cwd(), noFetch = false, noPush = false } = {}) {
  const initial = getSyncState(cwd);
  if (!guardInProgressState(initial)) return { ok: false, state: initial };

  if (!noFetch) {
    const fetchRes = fetchOrigin(initial.root);
    if (!fetchRes.ok) return { ok: false, step: 'fetch' };
  }

  let stashMsg = null;
  try {
    stashMsg = protectDirtyWorkspace(initial.root, 'sync');

    const freshState = getSyncState(initial.root);

    // 1. Pull updates from origin/<current-branch> if upstream exists
    if (freshState.upstream) {
      const pullRes = PROTECTED_BRANCHES.has(freshState.branch)
        ? runGit(['merge', '--ff-only', freshState.upstream], initial.root)
        : runGit(['merge', '--no-edit', freshState.upstream], initial.root);

      if (!pullRes.ok) {
        const conflicts = parseStatusLines(runGit(['status', '--porcelain'], initial.root).stdout).conflicted;
        if (conflicts.length > 0) {
          printConflictGuidance(conflicts, 'merge');
          if (stashMsg) console.log(`[NOTE] Stashed uncommitted work preserved as "${stashMsg}".`);
          return { ok: false, step: 'merge-upstream', conflicts };
        }
        console.error(`[SYNC BLOCKED] Could not merge ${freshState.upstream}: ${pullRes.stderr}`);
        restoreProtectedWorkspace(initial.root, stashMsg);
        return { ok: false, step: 'merge-upstream' };
      }
    }

    // 2. If on a feature branch, safely integrate latest origin/develop (or origin/main)
    if (!PROTECTED_BRANCHES.has(freshState.branch)) {
      const targetShared = refExists('refs/remotes/origin/develop', initial.root)
        ? 'origin/develop'
        : refExists('refs/remotes/origin/main', initial.root)
        ? 'origin/main'
        : null;

      if (targetShared) {
        const mergeBase = runGit(['merge', '--no-edit', targetShared], initial.root);
        if (!mergeBase.ok) {
          const conflicts = parseStatusLines(runGit(['status', '--porcelain'], initial.root).stdout).conflicted;
          if (conflicts.length > 0) {
            printConflictGuidance(conflicts, 'merge');
            if (stashMsg) console.log(`[NOTE] Stashed uncommitted work preserved as "${stashMsg}".`);
            return { ok: false, step: 'merge-shared', conflicts };
          }
          console.error(`[SYNC BLOCKED] Merge from ${targetShared} failed: ${mergeBase.stderr}`);
          restoreProtectedWorkspace(initial.root, stashMsg);
          return { ok: false, step: 'merge-shared' };
        }
      }
    }

    // Restore uncommitted edits cleanly before push check
    const restored = restoreProtectedWorkspace(initial.root, stashMsg);
    stashMsg = null;
    if (!restored) return { ok: false, step: 'stash-pop' };

    const postMerge = getSyncState(initial.root);

    // 3. Push eligible local commits (NEVER directly from main or develop)
    if (!noPush && hasOriginRemote(initial.root)) {
      if (PROTECTED_BRANCHES.has(postMerge.branch)) {
        if (postMerge.aheadUpstream > 0) {
          console.warn(
            `\n[PR POLICY] Branch "${postMerge.branch}" is a shared branch and cannot be pushed directly via sync.\n` +
            `Create a feature branch to preserve and PR these commits:\n` +
            `  git checkout -b feature/my-work && npm run sync\n`
          );
          return { ok: false, step: 'protected-branch-push' };
        }
        console.log(`[SYNCED] "${postMerge.branch}" is up to date with ${postMerge.upstream || 'remote'}.`);
      } else if (postMerge.aheadUpstream > 0 || !postMerge.upstream) {
        const pushRes = runGit(['push', '-u', 'origin', postMerge.branch], initial.root);
        if (!pushRes.ok) {
          console.error('\n[PUSH REJECTED] Remote rejected the push (no force push was attempted).');
          if (pushRes.stderr) console.error(pushRes.stderr);
          console.error('Recovery: run "npm run sync" again to pull new remote commits cleanly, then push.');
          return { ok: false, step: 'push' };
        }
        console.log(`[PUSHED] Branch "${postMerge.branch}" synchronized cleanly with origin/${postMerge.branch}.`);
      } else {
        console.log(`[SYNCED] Feature branch "${postMerge.branch}" is already up to date.`);
      }
    }

    cmdStatus({ cwd: initial.root, fetch: false });
    return { ok: true };
  } catch (err) {
    console.error(`[ERROR] sync failed safely: ${err.message}`);
    return { ok: false, error: err.message };
  }
}

function runProjectChecks(root) {
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const checks = [
    { label: 'Frontend Build (tsc & vite build)', args: ['run', 'build'] },
    { label: 'ESLint Check', args: ['run', 'lint'] },
    { label: 'Vitest Suite', args: ['test'] },
  ];

  for (const chk of checks) {
    console.log(`\n[CHECK] Running ${chk.label}...`);
    const res = spawnSync(npmCmd, chk.args, {
      cwd: root,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    if (res.status !== 0) {
      console.error(`\n[CHECK FAILED] "${chk.label}" failed. Fix errors before committing or pushing.`);
      return false;
    }
  }
  return true;
}

export async function cmdFinish({
  cwd = process.cwd(),
  message,
  files = [],
  skipChecks = false,
  noPush = false,
  noFetch = false,
} = {}) {
  const state = getSyncState(cwd);
  if (!guardInProgressState(state)) return { ok: false, state };

  if (PROTECTED_BRANCHES.has(state.branch)) {
    console.error(
      `\n[BLOCKED] You are on shared branch "${state.branch}".\n` +
      `Never commit directly to "${state.branch}". Move your changes safely onto a feature branch:\n` +
      `  npm run sync-start -- your-feature-name\n`
    );
    return { ok: false, step: 'protected-branch' };
  }

  // Explicitly select changes: use --files if given, else already-staged files, else interactive/instructions
  if (files.length > 0) {
    for (const f of files) {
      if (isSecretLikeFile(f)) {
        console.error(`[SECRET GUARD] Refusing to stage potential secret file: ${f}`);
        return { ok: false, step: 'secret-guard' };
      }
    }
    const addRes = runGit(['add', '--', ...files], state.root);
    if (!addRes.ok) {
      console.error(`[STAGE FAILED] Could not stage explicitly listed files: ${addRes.stderr}`);
      return { ok: false, step: 'stage' };
    }
  }

  let currentFiles = parseStatusLines(runGit(['status', '--porcelain'], state.root).stdout);

  if (currentFiles.staged.length === 0) {
    const candidates = [...new Set([...currentFiles.unstaged, ...currentFiles.untracked])];
    if (candidates.length === 0) {
      console.log('[INFO] No uncommitted changes to commit. Synchronizing existing branch commits...');
      return cmdSync({ cwd: state.root, noFetch, noPush });
    }

    if (process.stdin.isTTY && process.stdout.isTTY) {
      console.log('\nNo files are staged yet. Modified / untracked files:');
      candidates.forEach((f, idx) => console.log(`  [${idx + 1}] ${f}`));
      const rl = readline.createInterface({ input, output });
      const answer = (
        await rl.question('\nEnter file numbers or paths (comma-separated) to stage ONLY selected files: ')
      ).trim();
      rl.close();

      if (!answer) {
        console.error('[ABORTED] No files selected. Stage explicitly with "git add <file>" and retry.');
        return { ok: false, step: 'no-selection' };
      }

      const selected = answer
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
        .map((token) => {
          const num = Number(token);
          return Number.isInteger(num) && num >= 1 && num <= candidates.length
            ? candidates[num - 1]
            : token;
        });

      for (const f of selected) {
        if (isSecretLikeFile(f)) {
          console.error(`[SECRET GUARD] Refusing to stage potential secret file: ${f}`);
          return { ok: false, step: 'secret-guard' };
        }
      }
      const addRes = runGit(['add', '--', ...selected], state.root);
      if (!addRes.ok) {
        console.error(`[STAGE FAILED] ${addRes.stderr}`);
        return { ok: false, step: 'stage' };
      }
      currentFiles = parseStatusLines(runGit(['status', '--porcelain'], state.root).stdout);
    } else {
      console.error('\n[EXPLICIT SELECTION REQUIRED] Nothing is staged yet.');
      console.error('Modified / untracked files available:');
      for (const f of candidates) console.error(`  - ${f}`);
      console.error('\nStage ONLY the files you want to commit, then re-run:');
      console.error('  git add <file1> <file2>');
      console.error('  npm run sync-finish -- -m "feat: describe your change"');
      console.error('Or pass --files <path1>,<path2> directly.');
      return { ok: false, step: 'no-selection' };
    }
  }

  for (const f of currentFiles.staged) {
    if (isSecretLikeFile(f)) {
      console.error(`[SECRET GUARD] Unstage secret file before committing: git restore --staged "${f}"`);
      return { ok: false, step: 'secret-guard' };
    }
  }

  console.log('\n[STAGED FILES TO COMMIT]');
  for (const f of currentFiles.staged) console.log(`  + ${f}`);

  let commitMessage = (message || '').trim();
  if (!commitMessage) {
    if (process.stdin.isTTY && process.stdout.isTTY) {
      const rl = readline.createInterface({ input, output });
      commitMessage = (await rl.question('\nCommit message (e.g. feat(tasks): add export button): ')).trim();
      rl.close();
    }
    if (!commitMessage) {
      console.error('[ABORTED] Commit message is required. Pass -m "your commit message".');
      return { ok: false, step: 'no-message' };
    }
  }

  if (!skipChecks) {
    const checksOk = runProjectChecks(state.root);
    if (!checksOk) return { ok: false, step: 'checks' };
  }

  const commitRes = runGit(['commit', '-m', commitMessage], state.root);
  if (!commitRes.ok) {
    console.error(`[COMMIT FAILED] ${commitRes.stderr || commitRes.stdout}`);
    return { ok: false, step: 'commit' };
  }
  console.log(`[COMMITTED] ${commitMessage}`);

  const syncRes = cmdSync({ cwd: state.root, noFetch, noPush });
  if (syncRes.ok && !noPush && hasOriginRemote(state.root)) {
    const remoteUrlRes = runGit(['remote', 'get-url', 'origin'], state.root);
    if (remoteUrlRes.ok) {
      const cleanUrl = remoteUrlRes.stdout.trim().replace(/\.git$/, '');
      if (cleanUrl.startsWith('https://github.com/')) {
        console.log(`[PULL REQUEST] Open PR to develop:`);
        console.log(`  ${cleanUrl}/compare/develop...${state.branch}?expand=1\n`);
      }
    }
  }
  return syncRes;
}

function parseCliArgs(argv) {
  const args = [...argv];
  const command = args.shift() || 'status';
  let message = '';
  let featureName = '';
  let files = [];
  let skipChecks = false;
  let noPush = false;
  let noFetch = false;

  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token === '-m' || token === '--message') {
      message = args[++i] || '';
    } else if (token === '-f' || token === '--files') {
      const raw = args[++i] || '';
      files = files.concat(raw.split(',').map((s) => s.trim()).filter(Boolean));
    } else if (token === '--skip-checks') {
      skipChecks = true;
    } else if (token === '--no-push') {
      noPush = true;
    } else if (token === '--no-fetch') {
      noFetch = true;
    } else if (!token.startsWith('-') && !featureName) {
      featureName = token;
    }
  }

  return { command, message, featureName, files, skipChecks, noPush, noFetch };
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  let result;
  switch (opts.command) {
    case 'status':
      cmdStatus({ fetch: !opts.noFetch });
      process.exit(0);
      break;
    case 'start':
      result = cmdStart({ featureName: opts.featureName, noFetch: opts.noFetch });
      process.exit(result.ok ? 0 : 1);
      break;
    case 'sync':
      result = cmdSync({ noFetch: opts.noFetch, noPush: opts.noPush });
      process.exit(result.ok ? 0 : 1);
      break;
    case 'finish':
      result = await cmdFinish({
        message: opts.message || opts.featureName,
        files: opts.files,
        skipChecks: opts.skipChecks,
        noPush: opts.noPush,
        noFetch: opts.noFetch,
      });
      process.exit(result.ok ? 0 : 1);
      break;
    default:
      console.error(`Unknown sync command "${opts.command}". Use: status | start | sync | finish`);
      process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
