# LIFE OS — Permanent Team Git Synchronization & Branching Workflow

This repository uses a standardized **Git Flow** workflow (`main` → `develop` → `feature/*`) paired with cross-platform sync commands (`npm run sync*`, PowerShell `scripts\sync*.ps1`, and Bash `scripts/sync*.sh`) and GitHub Actions CI checks.

> **Important Clarification on How Sync Works:**
> Git does **not** automatically synchronize edits across devices in real time. Synchronization always happens through explicit `fetch`, `pull`/`merge`, `commit`, and `push` actions.
> If two developers want simultaneous live editing in the same editor session, use **VS Code Live Share** for pairing, then commit and push cleanly with `npm run sync-finish`.

---

## 1. Branch Strategy

| Branch | Purpose | Who Commits Directly? | Merge Target |
|---|---|---|---|
| `main` | Stable, production-ready releases (`life-os-wheat-theta.vercel.app` & Android APK builds) | **Nobody** (PR from `develop` or `hotfix/*` only) | — |
| `develop` | Shared integration branch where verified team features come together | **Nobody** (PR from `feature/*` or `fix/*` only) | `main` |
| `feature/<name>` | Individual developer task / feature branch (e.g., `feature/task-analytics`, `feature/finance-export`) | Feature owner (push & sync freely) | `develop` |

### Required GitHub Repository Settings (One-Time Admin Setup)
Repository maintainers should enable **Branch Protection Rules** under **GitHub → Settings → Branches** for both `main` and `develop`:
1. **Require a pull request before merging** (at least 1 approval).
2. **Require status checks to pass before merging**:
   - `Branch & PR Policy Guard`
   - `Frontend Build, Lint & Tests (TS / React / Vitest)`
   - `Python AI Engine (FastAPI / Pydantic / Pytest / SQLite)`
   - `Rust Native Desktop Shell (Tauri 2 / Cargo)`
   - `Docker Container & Compose Verification`
3. **Require branches to be up to date before merging**.
4. **Do NOT allow force pushes** and **Do NOT allow deletions** on `main` or `develop`.

---

## 2. One-Command Team Sync Reference

All four commands execute the unified script at [scripts/git-sync.mjs](./scripts/git-sync.mjs) and work identically via `npm run ...`, Windows PowerShell (`scripts\sync*.ps1`), or macOS/Linux Bash (`scripts/sync*.sh`):

| Command | npm Alias | PowerShell / Bash | What It Does |
|---|---|---|---|
| **Check Status** | `npm run sync-status` | `.\scripts\sync-status.ps1` / `./scripts/sync-status.sh` | Fetches remote metadata (unless `--no-fetch`) and prints local branch, upstream branch, ahead/behind counts, uncommitted files, and unpushed commits. |
| **Start Work** | `npm run sync-start -- <feature>` | `.\scripts\sync-start.ps1 <feature>` / `./scripts/sync-start.sh <feature>` | Verifies workspace is conflict-free, safely stashes any uncommitted changes, fast-forwards `develop` from `origin/develop`, creates/switches to `feature/<feature>`, and restores stashed changes. |
| **Sync Progress** | `npm run sync` | `.\scripts\sync.ps1` / `./scripts/sync.sh` | Protects uncommitted work via stash, fetches `origin`, merges updates from `origin/<branch>` and `origin/develop`, restores uncommitted work, and pushes eligible feature commits without force-pushing. |
| **Finish & PR** | `npm run sync-finish -- -m "msg"` | `.\scripts\sync-finish.ps1 -m "msg"` / `./scripts/sync-finish.sh -m "msg"` | Blocks direct commits on `main`/`develop`, commits **only explicitly staged or `--files` selected files**, runs `npm run build`, `npm run lint`, and `npm test`, merges latest `origin/develop`, pushes the feature branch, and prints a one-click Pull Request link. |

---

## 3. Daily Developer Routine

1. **Before coding (or switching devices)**:
   ```bash
   npm run sync-start -- my-feature-name
   ```
   *(If you are already on your feature branch, run `npm run sync-start` with no arguments to inspect status and pull remote updates.)*
2. **During coding**:
   Run `npm run sync` periodically to pull teammates' merged updates from `origin/develop` into your feature branch and back up your committed work to GitHub.
3. **Before finishing**:
   Explicitly stage only the files belonging to your task:
   ```bash
   git add src/components/MyFeature.tsx tests/myFeature.test.ts
   npm run sync-finish -- -m "feat(tasks): add export button"
   ```
   Or pass `--files`:
   ```bash
   npm run sync-finish -- --files src/components/MyFeature.tsx,tests/myFeature.test.ts -m "feat(tasks): add export button"
   ```
4. **Open Pull Request**:
   Click the Pull Request URL printed by `sync-finish` targeting `develop`, fill out [the PR template](./.github/pull_request_template.md), and merge once GitHub Actions CI passes.
5. **Switching to another device**:
   On your first device, finish & push with `npm run sync-finish` (or commit & `npm run sync`). On your second device, run `npm run sync-start` / `npm run sync` to pull your commits.

---

## 4. Safety Rules (Enforced by Tooling & CI)

- **Never push directly to `main` or `develop`** — `sync` and `sync-finish` block direct shared-branch commits/pushes.
- **Never force-push (`git push --force`)** on `main`, `develop`, or any shared branch.
- **Never auto-discard edits** — uncommitted changes are never wiped (`git reset --hard` and `git clean -fd` are never run automatically).
- **Never commit secrets** — `.env`, `.env.local`, `*.pem`, `*.key`, and `*.cert` are gitignored and blocked by `sync-finish`.
- **Use merge, not history-rewriting rebase, for shared sync** — prevents overwriting teammate history when working across multiple devices.
