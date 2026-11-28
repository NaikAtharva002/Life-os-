#!/usr/bin/env node
/**
 * LIFE OS — Safe Multi-Developer Git Synchronization & Safety Hook Engine
 *
 * Cross-platform CLI (Windows, macOS, Linux) preventing:
 * - Direct non-PR commits or pushes to `main` and `develop`
 * - Uncommitted work loss during pulls or branch switches
 * - Force-push overwrites on shared branches
 * - Accidental secret (.env/.key/.pem) or conflict-marker commits
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const PROTECTED_BRANCHES = new Set(['main', 'develop']);
const ZERO_SHA = '0000000000000000000000000000000000000000';
const SECRET_FILE_RE = /(^|\/)(\.env(\..+)?|.*\.(pem|key|p12|pfx|keystore|jks))$/i;
const CONFLICT_MARKER_RE = /^(<{7}\s|={7}$|>{7}\s)/m;

function git(args, { allowFail = false, timeout = 10000 } = {}) {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout,
    }).trimEnd();
  } catch (err) {
    if (allowFail) {
      return null;
    }
    const stderr = err?.stderr ? String(err.stderr).trim() : '';
    const stdout = err?.stdout ? String(err.stdout).trim() : '';
    throw new Error(stderr || stdout || `git ${args.join(' ')} failed`);
  }
}

function getRepoRoot() {
  return git(['rev-parse', '--show-toplevel'], { allowFail: true });
}

function getCurrentBranch() {
  return git(['symbolic-ref', '--short', 'HEAD'], { allowFail: true }) || 'HEAD';
}

function getDirtyEntries() {
  const out = git(['status', '--porcelain'], { allowFail: true }) || '';
  return out ? out.split(/\r?\n/).filter(Boolean) : [];
}

function refExists(ref) {
  return git(['show-ref', '--verify', '--quiet', ref], { allowFail: true }) !== null;
}

function getAheadBehind(leftRef, rightRef) {
  const raw = git(['rev-list', '--left-right', '--count', `${leftRef}...${rightRef}`], {
    allowFail: true,
  });
  if (!raw) return null;
  const [leftStr, rightStr] = raw.trim().split(/\s+/);
  return {
    leftOnly: Number(leftStr || 0),
    rightOnly: Number(rightStr || 0),
  };
}

function tryFetchOrigin(quiet = false) {
  try {
    execFileSync('git', ['fetch', 'origin', '--prune'], {
      encoding: 'utf8',
      stdio: quiet ? 'ignore' : 'inherit',
      timeout: 8000,
    });
    return true;
  } catch {
    if (!quiet) {
      console.warn('[sync] Warning: could not reach origin (offline or auth unavailable). Showing local state.');
    }
    return false;
  }
}

function cmdInstallHooks() {
  const root = getRepoRoot();
  if (!root || !fs.existsSync(path.join(root, '.git'))) {
    // Expected inside Vercel / Docker / tarball builds without .git metadata.
    return;
  }
  const hooksDir = path.join(root, '.githooks');
  if (!fs.existsSync(hooksDir)) return;

  git(['config', 'core.hooksPath', '.githooks'], { allowFail: true });
  git(['config', 'fetch.prune', 'true'], { allowFail: true });
  console.log('[life-os] Git safety hooks enabled (core.hooksPath = .githooks, fetch.prune = true).');
}

function cmdStatus() {
  const root = getRepoRoot();
  if (!root) {
    console.error('[sync] Not inside a Git repository.');
    process.exit(1);
  }

  const fetched = tryFetchOrigin(false);
  const branch = getCurrentBranch();
  const dirty = getDirtyEntries();
  const stashes = (git(['stash', 'list'], { allowFail: true }) || '').split(/\r?\n/).filter(Boolean);

  console.log('\n=== LIFE OS Git Synchronization Status ===');
  console.log(`Branch         : ${branch}`);
  console.log(`Origin fetched : ${fetched ? 'yes' : 'no (offline)'}`);
  console.log(`Working tree   : ${dirty.length === 0 ? 'clean' : `${dirty.length} uncommitted change(s)`}`);
  console.log(`Saved stashes  : ${stashes.length}`);

  const upstream = `refs/remotes/origin/${branch}`;
  if (refExists(upstream)) {
    const counts = getAheadBehind('HEAD', upstream);
    if (counts) {
      console.log(`vs origin/${branch} : ahead ${counts.leftOnly}, behind ${counts.rightOnly}`);
      if (counts.leftOnly > 0 && counts.rightOnly > 0) {
        console.warn(
          `[warn] Branch "${branch}" has diverged. Do NOT force-push; run "npm run sync:pull" after committing/stashing local work.`
        );
      } else if (counts.rightOnly > 0) {
        console.warn(`[warn] Branch "${branch}" is behind origin by ${counts.rightOnly} commit(s). Run: npm run sync:pull`);
      }
    }
  } else if (branch !== 'HEAD') {
    console.log(`vs origin/${branch} : not yet pushed to origin`);
  }

  if (refExists('refs/remotes/origin/develop')) {
    const devCounts = getAheadBehind('HEAD', 'refs/remotes/origin/develop');
    if (devCounts && devCounts.rightOnly > 0) {
      console.log(`vs origin/develop  : behind origin/develop by ${devCounts.rightOnly} commit(s)`);
    } else if (devCounts) {
      console.log('vs origin/develop  : up to date with latest integration commits');
    }
  }

  if (refExists('refs/remotes/origin/main')) {
    const mainCounts = getAheadBehind('HEAD', 'refs/remotes/origin/main');
    if (mainCounts && mainCounts.rightOnly > 0) {
      console.log(`vs origin/main     : missing ${mainCounts.rightOnly} production commit(s) from origin/main`);
    }
  }

  if (dirty.length > 0) {
    console.log('\nUncommitted local changes (protected from overwrite):');
    dirty.slice(0, 12).forEach((line) => console.log(`  ${line}`));
    if (dirty.length > 12) console.log(`  ...and ${dirty.length - 12} more`);
  }
  console.log('');
}

function cmdStart(args) {
  const targetBranch = (args[0] || '').trim();
  if (!targetBranch) {
    console.error('Usage: npm run sync:start -- feature/<your-name>-<task>');
    process.exit(1);
  }
  if (PROTECTED_BRANCHES.has(targetBranch)) {
    console.error(`[sync] Refusing to start work directly on protected branch "${targetBranch}".`);
    process.exit(1);
  }

  const dirty = getDirtyEntries();
  if (dirty.length > 0) {
    console.error('[sync] You have uncommitted changes. Commit or stash them first so nothing is lost:');
    console.error('  git add . && git commit -m "wip: save progress"');
    console.error('  OR: git stash push -u -m "wip before new branch"');
    process.exit(1);
  }

  tryFetchOrigin(false);
  const baseRef = refExists('refs/remotes/origin/develop')
    ? 'origin/develop'
    : 'origin/main';

  if (refExists('refs/heads/develop') && refExists('refs/remotes/origin/develop')) {
    git(['switch', 'develop']);
    git(['merge', '--ff-only', 'origin/develop']);
  }

  console.log(`[sync] Creating branch "${targetBranch}" from ${baseRef}...`);
  git(['switch', '-c', targetBranch, baseRef]);
  console.log(`[sync] Ready on "${targetBranch}".`);
}

function cmdPull(args) {
  const includeDevelop = args.includes('--with-develop');
  const dirty = getDirtyEntries();
  if (dirty.length > 0) {
    console.error('[sync] Pull aborted to protect uncommitted local changes:');
    dirty.slice(0, 8).forEach((line) => console.error(`  ${line}`));
    console.error('\nSave your local changes safely first:');
    console.error('  git add . && git commit -m "wip: save local changes"');
    console.error('  OR: git stash push -u -m "wip before sync"');
    console.error('Then run: npm run sync:pull');
    process.exit(1);
  }

  const branch = getCurrentBranch();
  if (branch === 'HEAD') {
    console.error('[sync] Detached HEAD detected. Switch to a named branch first.');
    process.exit(1);
  }

  if (!tryFetchOrigin(false)) {
    console.error('[sync] Cannot pull while offline.');
    process.exit(1);
  }

  const remoteBranchRef = `refs/remotes/origin/${branch}`;
  if (refExists(remoteBranchRef)) {
    const counts = getAheadBehind('HEAD', remoteBranchRef);
    if (counts && counts.rightOnly > 0 && counts.leftOnly === 0) {
      console.log(`[sync] Fast-forwarding ${branch} from origin/${branch}...`);
      git(['merge', '--ff-only', `origin/${branch}`]);
    } else if (counts && counts.rightOnly > 0 && counts.leftOnly > 0) {
      console.log(`[sync] Integrating ${counts.rightOnly} remote commit(s) onto ${branch} safely with rebase...`);
      try {
        execFileSync('git', ['pull', '--rebase', 'origin', branch], { stdio: 'inherit' });
      } catch {
        console.error('[sync] Rebase paused on merge conflicts. Resolve them carefully, then run:');
        console.error('  git add <resolved-files> && git rebase --continue');
        console.error('Or cancel cleanly without losing local commits: git rebase --abort');
        process.exit(1);
      }
    } else {
      console.log(`[sync] "${branch}" is already up to date with origin/${branch}.`);
    }
  } else {
    console.log(`[sync] Local branch "${branch}" has no origin tracking branch yet.`);
  }

  if (!PROTECTED_BRANCHES.has(branch) && refExists('refs/remotes/origin/develop')) {
    const devCounts = getAheadBehind('HEAD', 'refs/remotes/origin/develop');
    if (devCounts && devCounts.rightOnly > 0) {
      if (includeDevelop) {
        console.log(`[sync] Merging ${devCounts.rightOnly} commit(s) from origin/develop into ${branch}...`);
        try {
          execFileSync('git', ['merge', '--no-edit', 'origin/develop'], { stdio: 'inherit' });
        } catch {
          console.error('[sync] Conflicts merging origin/develop. Resolve them, test locally, then run:');
          console.error('  git add <resolved-files> && git commit');
          process.exit(1);
        }
      } else {
        console.log(
          `[sync] Note: origin/develop has ${devCounts.rightOnly} newer commit(s). To bring them in safely, run: npm run sync:pull -- --with-develop`
        );
      }
    }
  }
}

function cmdRecover() {
  tryFetchOrigin(true);
  const branch = getCurrentBranch();
  const dirty = getDirtyEntries();
  const stashes = (git(['stash', 'list'], { allowFail: true }) || '').split(/\r?\n/).filter(Boolean);

  console.log('\n=== LIFE OS Safe Recovery Inspector (Read-Only) ===');
  console.log(`Current branch : ${branch}`);
  console.log(`Dirty files    : ${dirty.length}`);
  console.log(`Stashes        : ${stashes.length}`);
  stashes.slice(0, 5).forEach((s) => console.log(`  ${s}`));

  for (const target of ['main', 'develop']) {
    if (refExists(`refs/heads/${target}`) && refExists(`refs/remotes/origin/${target}`)) {
      const diff = getAheadBehind(`refs/heads/${target}`, `refs/remotes/origin/${target}`);
      if (diff && diff.leftOnly > 0) {
        console.warn(
          `\n[action needed] Local "${target}" has ${diff.leftOnly} unpushed local commit(s)!`
        );
        console.warn(`Move them safely to a feature branch without losing work:`);
        console.warn(`  git branch feature/recovered-from-${target} ${target}`);
        console.warn(`  git switch ${target} && git merge --ff-only origin/${target}   # only after verifying feature branch exists!`);
      }
    }
  }

  if (!PROTECTED_BRANCHES.has(branch) && refExists(`refs/remotes/origin/${branch}`)) {
    const counts = getAheadBehind('HEAD', `refs/remotes/origin/${branch}`);
    if (counts && counts.leftOnly > 0 && counts.rightOnly > 0) {
      console.warn(`\n[diverged] "${branch}" has ${counts.leftOnly} local commit(s) and ${counts.rightOnly} remote commit(s).`);
      console.warn('Recover rejected push safely (NO --force):');
      console.warn(`  git fetch origin --prune`);
      console.warn(`  git merge origin/${branch}   # preserves history without rewriting SHAs`);
    }
  }

  console.log('\nRecent reflog entries:');
  const reflog = git(['reflog', '-n', '8', '--oneline'], { allowFail: true });
  if (reflog) console.log(reflog);
  console.log('');
}

function hookPreCommit() {
  const root = getRepoRoot();
  const branch = getCurrentBranch();
  const isMergeCommit = Boolean(root && fs.existsSync(path.join(root, '.git', 'MERGE_HEAD')));

  if (PROTECTED_BRANCHES.has(branch) && !isMergeCommit && process.env.LIFEOS_ALLOW_DIRECT_COMMIT !== '1') {
    console.error(`\n[blocked] Direct commits to "${branch}" are disabled by team safety policy.`);
    console.error('Move your uncommitted work cleanly onto a feature branch (nothing will be lost):');
    console.error('  git switch -c feature/<your-name>-<task>');
    console.error('  git commit -m "feat(scope): describe your change"\n');
    process.exit(1);
  }

  const stagedOut = git(['diff', '--cached', '--name-only', '--diff-filter=ACM'], { allowFail: true }) || '';
  const stagedFiles = stagedOut ? stagedOut.split(/\r?\n/).filter(Boolean) : [];

  for (const file of stagedFiles) {
    if (SECRET_FILE_RE.test(file.replace(/\\/g, '/'))) {
      console.error(`\n[blocked] Refusing to commit sensitive environment/key file: ${file}`);
      console.error(`Unstage it with: git restore --staged "${file}"\n`);
      process.exit(1);
    }

    const abs = root ? path.join(root, file) : file;
    if (!fs.existsSync(abs)) continue;
    const ext = path.extname(file).toLowerCase();
    if (['.png', '.jpg', '.jpeg', '.ico', '.woff', '.woff2', '.pdf', '.mjs', '.apk'].includes(ext)) {
      continue;
    }

    try {
      const content = fs.readFileSync(abs, 'utf8');
      if (CONFLICT_MARKER_RE.test(content)) {
        console.error(`\n[blocked] Unresolved Git conflict marker found in staged file: ${file}`);
        console.error('Resolve all <<<<<<< / ======= / >>>>>>> blocks and re-stage before committing.\n');
        process.exit(1);
      }
    } catch {
      // Ignore binary/unreadable blobs
    }
  }
}

function hookPrePush() {
  const stdin = fs.readFileSync(0, 'utf8').trim();
  if (!stdin) return;

  for (const line of stdin.split(/\r?\n/)) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 4) continue;
    const [, localSha, remoteRef, remoteSha] = parts;

    if (remoteRef === 'refs/heads/main' || remoteRef === 'refs/heads/develop') {
      const shortName = remoteRef.replace('refs/heads/', '');
      if (localSha === ZERO_SHA) {
        console.error(`\n[blocked] Deleting shared branch "${shortName}" is prohibited.\n`);
        process.exit(1);
      }
      if (remoteSha !== ZERO_SHA) {
        const isAncestor = git(['merge-base', '--is-ancestor', remoteSha, localSha], {
          allowFail: true,
        });
        if (isAncestor === null) {
          console.error(`\n[blocked] Force/non-fast-forward push to "${shortName}" is strictly prohibited.\n`);
          process.exit(1);
        }
      }
      if (process.env.LIFEOS_ALLOW_PROTECTED_PUSH !== '1') {
        console.error(`\n[blocked] Direct pushes to protected branch "${shortName}" are disabled.`);
        console.error('Push a feature or repair branch and open a Pull Request instead:');
        console.error('  git push -u origin HEAD\n');
        process.exit(1);
      }
    } else if (remoteSha !== ZERO_SHA && localSha !== ZERO_SHA) {
      const isAncestor = git(['merge-base', '--is-ancestor', remoteSha, localSha], {
        allowFail: true,
      });
      if (isAncestor === null && process.env.LIFEOS_CONFIRM_FORCE_PUSH !== '1') {
        console.error(`\n[blocked] Rejected non-fast-forward (force) push to ${remoteRef}.`);
        console.error('Remote has commits not present in your local branch. Never overwrite teammate work.');
        console.error('Run "npm run sync:pull" to merge remote changes cleanly first.\n');
        process.exit(1);
      }
    }
  }
}

function hookPostSwitch(hookName, args) {
  // For post-checkout, git passes: prevHead newHead branchFlag (1 = branch switch)
  if (hookName === 'post-checkout' && args[2] !== '1') {
    return;
  }

  try {
    execFileSync('git', ['fetch', '--quiet', 'origin'], {
      stdio: 'ignore',
      timeout: 2500,
    });
  } catch {
    return;
  }

  const branch = getCurrentBranch();
  if (branch === 'HEAD') return;

  const upstream = `refs/remotes/origin/${branch}`;
  if (refExists(upstream)) {
    const counts = getAheadBehind('HEAD', upstream);
    if (counts && counts.rightOnly > 0) {
      console.log(
        `\n[life-os sync] Branch "${branch}" is behind origin/${branch} by ${counts.rightOnly} commit(s). Run "npm run sync:pull" before editing.\n`
      );
    }
  }
  if (!PROTECTED_BRANCHES.has(branch) && refExists('refs/remotes/origin/develop')) {
    const devCounts = getAheadBehind('HEAD', 'refs/remotes/origin/develop');
    if (devCounts && devCounts.rightOnly > 0) {
      console.log(
        `[life-os sync] origin/develop has ${devCounts.rightOnly} newer integration commit(s). Sync with: npm run sync:pull -- --with-develop`
      );
    }
  }
}

const [, , cmd, ...rest] = process.argv;

switch (cmd) {
  case 'install-hooks':
    cmdInstallHooks();
    break;
  case 'status':
    cmdStatus();
    break;
  case 'start':
    cmdStart(rest);
    break;
  case 'pull':
    cmdPull(rest);
    break;
  case 'recover':
    cmdRecover();
    break;
  case 'hook': {
    const [hookName, ...hookArgs] = rest;
    if (hookName === 'pre-commit') hookPreCommit();
    else if (hookName === 'pre-push') hookPrePush();
    else if (hookName === 'post-checkout' || hookName === 'post-merge') hookPostSwitch(hookName, hookArgs);
    break;
  }
  default:
    console.log('Usage: node scripts/git-sync.mjs <install-hooks|status|start|pull|recover>');
    process.exit(1);
}
