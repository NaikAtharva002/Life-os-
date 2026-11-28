# LIFE OS — Git Troubleshooting & Safe Recovery Guide

If `sync`, `sync-start`, or `sync-finish` stops with an error, **do not panic and do not run `git reset --hard` or `git clean -fd`**. Every script stops safely before overwriting work. Use the matching recovery playbook below.

---

## 1. Merge Conflict During `sync` or `sync-start`

**Symptom:**
`[CONFLICT DETECTED] Synchronization paused safely to protect all changes.` followed by a list of conflicted files.

**Fix safely:**
1. Open each file listed in the terminal output (or run `git diff --name-only --diff-filter=U`).
2. Find the conflict markers:
   ```text
   <<<<<<< HEAD
   Your local branch code
   =======
   Incoming code from origin/develop or teammate commit
   >>>>>>> origin/develop
   ```
3. Edit the file to keep the correct combined code, and remove `<<<<<<<`, `=======`, and `>>>>>>>`.
4. Run tests/build (`npm run build` / `npm test`) to confirm everything compiles cleanly.
5. Stage the resolved files and finish the merge commit:
   ```bash
   git add path/to/resolved-file.ts
   git commit --no-edit
   npm run sync
   ```

**Want to cancel the merge instead and return to your pre-sync state?**
```bash
git merge --abort
```

---

## 2. Rejected Push (`non-fast-forward` / `failed to push some refs`)

**Symptom:**
`[PUSH REJECTED] Remote rejected the push (no force push was attempted).`

**Why it happened:**
Another device (or teammate) pushed newer commits to the same branch on GitHub since your last `fetch`.

**Fix safely:**
```bash
npm run sync
```
`sync` fetches remote commits, merges them cleanly into your branch, and then pushes safely without overwriting anyone's commits.

---

## 3. Direct Push Blocked on `main` or `develop`

**Symptom:**
`[BLOCKED] You are on shared branch "develop"` or `[PR POLICY] Branch "main" is a shared branch`.

**If you haven't committed yet:**
```bash
npm run sync-start -- my-feature-name
```
Your uncommitted changes will be safely carried onto `feature/my-feature-name`.

**If you already committed locally on `main` or `develop` (and haven't pushed):**
```bash
git branch feature/my-recovered-work   # saves your commits on a feature branch
git checkout feature/my-recovered-work
# Verify commits exist on feature/my-recovered-work with: git log -n 3 --oneline
```
*(Ask a maintainer before touching local `main`/`develop` pointers, or simply stay on `feature/my-recovered-work` and push a PR from there.)*

---

## 4. Interrupted Commit or `sync-finish` Stopped Midway

**Case A — `npm run build`, `lint`, or `test` failed inside `sync-finish`:**
Your staged files were **not** committed yet and are still safely staged!
1. Fix the TypeScript/ESLint/Vitest error.
2. Stage any extra edited files: `git add <file>`
3. Re-run: `npm run sync-finish -- -m "your message"`

**Case B — Commit succeeded, but `push` failed (offline / GitHub auth error):**
Your work is already committed locally! Once internet/GitHub credentials are restored, simply run:
```bash
npm run sync
```

---

## 5. Uncommitted Changes Remaining in Stash (`lifeos-sync-...`)

If `sync` or `sync-start` printed `[STASH RESTORE CONFLICT]` or paused due to a merge conflict, your uncommitted edits are preserved in Git's stash list.

Inspect stashes:
```bash
git stash list
```
Re-apply your latest stash once conflicts are cleared:
```bash
git stash pop
```
*(If `git stash pop` hits a conflict, resolve the conflict markers in the listed files and stage them with `git add <file>`. Git keeps the stash entry until you verify and drop it with `git stash drop`.)*

---

## 6. Detached HEAD State

**Symptom:**
`[BLOCKED] Detached HEAD detected.`

**Fix safely (preserves commits you created in detached HEAD):**
```bash
git switch -c feature/recovery-branch
npm run sync-status
```

---

## 7. Windows PowerShell Execution Policy Error

**Symptom:**
`npm.ps1 cannot be loaded because running scripts is disabled on this system.`

**Fix:**
Either run `npm.cmd run sync-status`, run `node scripts/git-sync.mjs status`, or enable local signed scripts once in PowerShell:
```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```
