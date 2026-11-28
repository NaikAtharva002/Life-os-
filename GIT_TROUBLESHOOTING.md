# LIFE OS — Git Troubleshooting & Safe Recovery Guide

This guide helps you recover safely from any Git issue without losing your work or overwriting teammates' code.

> **Golden Rule:** Never run `git reset --hard`, `git clean -fd`, or `git push --force` on shared branches.

---

## 1. "CONFLICT: Merge conflicts detected" during `sync` or `sync-start`

**What happened:** You and a teammate edited overlapping lines in the same file. Git paused the merge so nothing is overwritten.

**How to fix:**
1. Look at the conflicted file list printed by `npm run sync` (or run `git status`).
2. Open each conflicted file and find the markers:
   ```text
   <<<<<<< HEAD
   Your local changes
   =======
   Teammate's incoming changes from origin/develop
   >>>>>>> origin/develop
   ```
3. Edit the file to keep the correct combined code and remove the `<<<<<<<`, `=======`, `>>>>>>>` lines.
4. Verify your code compiles and passes tests:
   ```bash
   npm run lint && npm test && npm run build
   ```
5. Stage and finish the merge commit:
   ```bash
   git add <resolved-file-1> <resolved-file-2>
   git commit --no-edit
   npm run sync
   ```
6. **Need to cancel the merge instead?** Run `git merge --abort`. Your prior commits remain intact.

---

## 2. "PUSH REJECTED (non-fast-forward / fetch first)"

**What happened:** GitHub has newer commits on your branch (for example, from another device you used earlier or a teammate on the same branch).

**How to fix:**
```bash
npm run sync
```
`npm run sync` fetches the remote commits, merges them safely with your local commits, and pushes cleanly. Never force-push.

---

## 3. "You are on main / develop" (Blocked Commit or Push)

**What happened:** `sync-finish` or `sync` stopped you from committing or pushing directly to `main` or `develop`.

**How to fix (if you haven't committed yet):**
```bash
npm run sync-start -- --branch feature/<module>-<yourname>
```
Your uncommitted changes are safely carried into the new feature branch.

**How to fix (if you already made a commit on `main` or `develop` locally):**
```bash
git branch feature/<module>-<yourname>
git checkout feature/<module>-<yourname>
```
Then ask the team lead or carefully reset your local `develop`/`main` back to `origin/develop` *only after* verifying your commit is safely on `feature/<module>-<yourname>`:
```bash
git log -1 --oneline feature/<module>-<yourname>
```

---

## 4. "Restoring your local stash hit a conflict"

**What happened:** `sync-start` or `sync` saved your uncommitted work in a safety stash (`lifeos-sync-...`) before pulling, and popping it overlapped with incoming updates.

**Why you're safe:** Your work is **still stored** inside Git's stash list.

**How to fix:**
1. Check conflicted files with `git status`.
2. Resolve conflict markers in those files, then run `npm run lint && npm test && npm run build`.
3. Once verified, drop the applied stash entry:
   ```bash
   git stash list
   git stash drop stash@{0}
   ```

---

## 5. "HEAD is detached"

**What happened:** You checked out a commit hash or tag instead of a branch.

**How to fix without losing commits:**
```bash
git checkout -b feature/recovery-<yourname>
```
This immediately saves your current state onto a named branch.

---

## 6. Interrupted Commit or `MERGE_HEAD` / `REBASE_HEAD` Exists

**What happened:** A previous merge, rebase, or commit editor was closed mid-way.

**How to check & recover:**
```bash
npm run sync-status
```
- If a merge is half-done and you want to cancel it: `git merge --abort`
- If a merge is resolved and ready to finish: `git commit --no-edit`
- If a rebase was started accidentally: `git rebase --abort`

---

## 7. Windows PowerShell Says `npm.ps1 cannot be loaded`

Use `npm.cmd` instead of `npm` in PowerShell, or run the script with `node`:
```powershell
npm.cmd run sync-status
node scripts/sync/git-sync.mjs status
```

---

## 8. GitHub Actions CI Failed on Your Pull Request

1. Open the **Checks** tab on your GitHub Pull Request to see which job failed (`Frontend Checks`, `Python AI Engine`, `Rust Native Desktop Shell`, `Docker Container Build`, or `PR Branch Policy Check`).
2. Reproduce frontend checks locally:
   ```bash
   npm run lint
   npm test
   npm run build
   ```
3. Fix the failure, then run `npm run sync-finish` to push the fix to the same PR branch.
