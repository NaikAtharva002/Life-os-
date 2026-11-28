# GIT TROUBLESHOOTING — LIFE OS

Beginner-friendly reference for recovering from common Git problems.
Run every command from the **root of the repository** (`life-os/`).

---

## Table of Contents

1. [Quick Sync Commands](#1-quick-sync-commands)
2. [Push Rejected (non-fast-forward)](#2-push-rejected-non-fast-forward)
3. [Merge Conflicts](#3-merge-conflicts)
4. [Accidentally Committed to main or develop](#4-accidentally-committed-to-main-or-develop)
5. [Lost or Interrupted Commits](#5-lost-or-interrupted-commits)
6. [Stash Recovery](#6-stash-recovery)
7. [Diverged Branch](#7-diverged-branch)
8. [Failed GitHub Actions](#8-failed-github-actions)
9. [Common Errors Reference](#9-common-errors-reference)
10. [Emergency Reset (ask first)](#10-emergency-reset-ask-first)

---

## 1. Quick Sync Commands

These are your everyday commands. Run them in this order before starting work.

```bash
npm run sync:status        # see branch health vs remote
npm run sync:start         # fetch + prepare your workspace
npm run sync:pull          # safely pull and integrate remote changes
npm run sync:recover       # diagnose and recover from push failures
```

Manual equivalents (if the scripts are unavailable):

```bash
git fetch origin           # download remote changes without applying them
git status                 # see what you have locally
git pull --rebase origin develop   # update your branch on top of develop
git push origin feature/your-branch  # push your work
```

---

## 2. Push Rejected (non-fast-forward)

**Symptom:**

```
! [rejected]  feature/my-branch -> feature/my-branch (non-fast-forward)
error: failed to push some refs to 'https://github.com/...'
hint: Updates were rejected because the remote contains work that you do not have locally.
```

**Cause:** Someone else pushed to the same branch, or you pushed from another device.

**Fix:**

```bash
git fetch origin
git rebase origin/feature/your-branch
# If there are conflicts, resolve them (see Section 3), then:
git rebase --continue
git push origin feature/your-branch
```

**Never use `--force` or `--force-with-lease` on `main` or `develop`.**
Only use `--force-with-lease` on your own feature branch if you understand the consequences:

```bash
# ONLY on your personal feature branch, never on shared branches:
git push --force-with-lease origin feature/your-branch
```

---

## 3. Merge Conflicts

**Symptom:**

```
CONFLICT (content): Merge conflict in src/pages/SomePage.tsx
Automatic merge failed; fix conflicts and then commit the result.
```

**Step-by-step fix:**

1. **See which files have conflicts:**
   ```bash
   git status
   # Files shown as "both modified" have conflicts
   ```

2. **Open each conflicted file.** Look for conflict markers:
   ```
   <<<<<<< HEAD
   your changes here
   =======
   their changes here
   >>>>>>> feature/their-branch
   ```

3. **Edit the file** to keep the correct version (sometimes both, sometimes one side). Remove all `<<<<<<<`, `=======`, `>>>>>>>` markers.

4. **Verify no markers remain:**
   ```bash
   # Windows PowerShell:
   Select-String -Path src -Pattern "<<<<<<|======|>>>>>>" -Recurse
   # macOS/Linux:
   grep -r "<<<<<<\|======\|>>>>>>" src/
   ```

5. **Stage the resolved files:**
   ```bash
   git add src/pages/SomePage.tsx
   ```

6. **Continue the merge or rebase:**
   ```bash
   git merge --continue    # if you were merging
   # OR
   git rebase --continue   # if you were rebasing
   ```

7. **Run tests to confirm nothing broke:**
   ```bash
   npm run typecheck
   npx vitest run --pool=threads --maxWorkers=1 --no-isolate
   ```

**To abort and start over:**
```bash
git merge --abort    # discard merge in progress
git rebase --abort   # discard rebase in progress
```

---

## 4. Accidentally Committed to main or develop

**Symptom:** You ran `git commit` while on `main` or `develop` instead of a feature branch.

**Fix (safe — does NOT lose your work):**

```bash
# 1. Create a new feature branch from your current position:
git branch feature/rescue-my-work

# 2. Move main/develop back one commit (your commit is now only on the new branch):
git checkout main
git reset --soft HEAD~1   # moves the pointer back, keeps your changes staged

# 3. Restore main to match the remote:
git reset --hard origin/main

# 4. Switch to your rescue branch and push:
git checkout feature/rescue-my-work
git push origin feature/rescue-my-work
```

---

## 5. Lost or Interrupted Commits

**Symptom:** You committed something but it seems gone after a branch switch or crash.

**Find it:**

```bash
git log --oneline --all                     # see all commits across all branches
git reflog | head -40                       # see your recent HEAD positions
git show <commit-hash>                      # inspect any commit
```

**Recover it:**

```bash
# Option A: Cherry-pick the specific commit onto your branch:
git cherry-pick <commit-hash>

# Option B: Create a new branch from that commit:
git checkout -b feature/recovered <commit-hash>
```

---

## 6. Stash Recovery

**Save your work before switching branches:**

```bash
git stash push -m "wip: description of my work"
```

**List saved stashes:**

```bash
git stash list
# Output:
# stash@{0}: On feature/my-branch: wip: description of my work
# stash@{1}: On main: some older stash
```

**Preview a stash (without applying):**

```bash
git stash show -p stash@{0}
```

**Apply a stash (keeps it in the stash list):**

```bash
git stash apply stash@{0}
```

**Apply and remove from stash list:**

```bash
git stash pop stash@{0}
```

**If applying causes conflicts**, resolve them (see Section 3), then:

```bash
git stash drop stash@{0}   # remove the stash after manual resolution
```

---

## 7. Diverged Branch

**Symptom:**

```bash
git status
# Your branch and 'origin/feature/my-branch' have diverged,
# and have 3 and 2 different commits each, respectively.
```

**This means your local branch and the remote branch are on different histories.**

**Safe fix (preserve both sides):**

```bash
git fetch origin
git rebase origin/feature/my-branch
# Resolve any conflicts (see Section 3)
git push origin feature/my-branch
```

**If rebase is too messy, merge instead:**

```bash
git fetch origin
git merge --no-ff origin/feature/my-branch
# Resolve conflicts, then commit
git push origin feature/my-branch
```

---

## 8. Failed GitHub Actions

**Check the CI output:**

1. Go to: https://github.com/NaikAtharva002/Life-os-/actions
2. Click the failing workflow run.
3. Click the failing job, then the failing step.

**Common causes and fixes:**

| Failure Message | Fix |
|---|---|
| `npm ci` fails — dependency error | Run `npm install` locally, commit updated `package-lock.json` |
| TypeScript error | Run `npm run typecheck` locally and fix the TS error |
| Test failure | Run `npx vitest run` locally to find the failing test |
| `python: command not found` | Python job needs `python3` alias; check `ci.yml` |
| Docker build fails | Check `labs/docker-compose.yml` paths |
| Rust build fails | Missing `Cargo.toml`; skip if Tauri work is not ready |

**After fixing locally:**

```bash
git add .
git commit -m "fix: resolve CI failure in <job-name>"
git push origin feature/your-branch
```

---

## 9. Common Errors Reference

### "Please tell me who you are" (git config error)

```bash
git config --global user.email "you@example.com"
git config --global user.name "Your Name"
```

### "fatal: not a git repository"

You are not inside the project folder. Run:

```bash
# Windows:
Set-Location C:\Users\athar\.gemini\antigravity\scratch\life-os
# macOS/Linux:
cd ~/projects/life-os
```

### "Your local changes would be overwritten by merge"

Git is protecting uncommitted changes. Stash them first:

```bash
git stash push -m "wip: saving before pull"
git pull --rebase origin develop
git stash pop
```

### "Detached HEAD"

You checked out a specific commit instead of a branch.

```bash
git checkout -b feature/recovery-branch   # create a branch here
# OR to get back to your normal branch:
git checkout feature/your-branch
```

### Cannot push — branch protection

```
remote: error: GH006: Protected branch update failed
```

You tried to push directly to `main` or `develop`. Push to a feature branch and open a pull request instead:

```bash
git checkout -b feature/your-name-fix
git push origin feature/your-name-fix
# Then open a PR on GitHub
```

### Large file rejected

```
remote: error: File ... is 102.00 MB; this exceeds GitHub's file size limit of 100.00 MB.
```

Add the file to `.gitignore`, then remove it from tracking:

```bash
git rm --cached path/to/large-file
# Add to .gitignore, then commit
```

---

## 10. Emergency Reset (ask first)

> ⚠️ **These commands are destructive. Always confirm with the team before running them.**

**Discard ALL local uncommitted changes (cannot be undone):**

```bash
# DESTRUCTIVE — only if you are sure you want to throw away local edits:
git checkout -- .
# OR
git restore .
```

**Reset your branch to match the remote exactly (cannot be undone):**

```bash
# DESTRUCTIVE — only use this on your own feature branch, never on main/develop:
git fetch origin
git reset --hard origin/feature/your-branch
```

**If you are stuck and need help**, do NOT run destructive commands. Instead:

1. Run `git stash push -m "emergency-backup"` to save your work.
2. Run `git reflog | head -20` and share the output with the team.
3. Wait for guidance.

---

## Additional Resources

- [TEAM_WORKFLOW.md](./TEAM_WORKFLOW.md) — Branch strategy and contribution workflow
- [TEAM_QUICKSTART.md](./TEAM_QUICKSTART.md) — First-time setup and daily commands
- [scripts/git-sync.mjs](./scripts/git-sync.mjs) — Cross-platform sync CLI
- [GitHub Actions](https://github.com/NaikAtharva002/Life-os-/actions) — CI/CD status

---

*Last updated: November 2026 — LIFE OS Team*
