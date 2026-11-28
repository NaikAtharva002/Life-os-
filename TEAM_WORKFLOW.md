# LIFE OS — Permanent Team Git Workflow

This guide defines the permanent Git synchronization, branching, and Pull Request workflow for every LIFE OS contributor across Windows, macOS, and Linux.

> **Important:** Git does **not** automatically synchronize files across devices in real time. Synchronization happens explicitly through `fetch`, `merge`/`pull`, `commit`, and `push` operations using the commands below. If two teammates want to edit the exact same file live together, use **VS Code Live Share** and then commit/push once from the host machine.

---

## 1. Branch Strategy (`feature/* -> develop -> main`)

1. **`main`** — Production release branch.
   - Never commit or push directly to `main`.
   - Only receives Pull Requests from `develop` (or urgent `hotfix/*` branches).
2. **`develop`** — Shared team integration branch.
   - Never commit or push directly to `develop`.
   - Every feature Pull Request targets `develop`.
3. **`feature/<module>-<name>`** — Individual developer branches (created from `origin/develop`).
   - Examples: `feature/goals-tasks-anamika`, `feature/habits-fitness-anamika`, `feature/finance-analytics`, `feature/academics-career`.
   - Keeps every teammate's work isolated until reviewed and merged.

---

## 2. One-Command Team Sync Suite

All sync commands live in `scripts/sync/git-sync.mjs` and are exposed via `npm run` scripts (plus `scripts/sync/sync.ps1` for PowerShell and `scripts/sync/sync.sh` for macOS/Linux):

| Command | Windows PowerShell note | What it does safely |
|---|---|---|
| `npm run sync-status` | Use `npm.cmd` if `.ps1` scripts are blocked | Fetches `origin`, shows local & remote branch, ahead/behind counts, uncommitted files, unpushed commits, and conflict status. |
| `npm run sync-start` | Optional `-- --branch feature/...` | Safely stashes uncommitted work if needed, fetches `origin`, updates/creates your branch from `origin/develop`, merges remote updates, and restores your stash. |
| `npm run sync` | — | Protects uncommitted work in a safety stash, fetches `origin`, merges `origin/<branch>` and `origin/develop`, restores your stash, and pushes eligible feature commits. |
| `npm run sync-finish` | Supports `-- --files a,b --message "..."` | Refuses `main`/`develop`, lets you explicitly pick files to stage, runs `lint` + `test` + `build`, commits, merges latest `origin/develop`, and pushes your feature branch. |

Direct script invocations also work:
- **macOS / Linux:** `bash scripts/sync/sync.sh start --branch feature/your-branch`
- **Windows PowerShell:** `.\scripts\sync\sync.ps1 start --branch feature/your-branch`

---

## 3. Daily Developer Loop

1. **Start of session:**
   ```bash
   npm run sync-start -- --branch feature/<module>-<yourname>
   ```
   (If you are already on your feature branch, `npm run sync-start` pulls the latest `origin/<branch>` and `origin/develop`.)
2. **Check status anytime:**
   ```bash
   npm run sync-status
   ```
3. **Mid-day / before stepping away:**
   ```bash
   npm run sync
   ```
4. **Ready to share work & open a PR:**
   ```bash
   npm run sync-finish -- --files path/to/file1,path/to/file2 --message "feat(scope): summary"
   ```
   Then open the printed GitHub Compare link to create a Pull Request targeting **`develop`**.

---

## 4. Safety Guarantees

- **No silent discards:** Uncommitted work is never deleted (`git reset --hard` and `git clean -fd` are never run automatically). When needed, local changes are stored in a timestamped safety stash (`lifeos-sync-*`) and restored automatically.
- **No force pushes:** `git push --force` is never executed on shared or feature branches by the sync tools.
- **Protected shared branches:** `sync-finish` and `sync` block direct commits/pushes to `main` and `develop`.
- **Conflict transparency:** If merging `origin/develop` hits a conflict, syncing stops immediately and prints the exact conflicted file paths and resolution steps.

---

## 5. Module Boundaries & Shared Core Rules

- **Goals / Tasks / Habits:** `GoalsPage`, `TasksPage`, `HabitsPage`, and their modal/card components.
- **Design System (`src/components/ui/`, `src/index.css`):** Coordinate with **Khanak** before changing shared UI primitives or design tokens.
- **Database & Shared Schemas (`src/types/index.ts`, `src/db/index.ts`, `src/db/repository.ts`):** Coordinate with **Atharva** before changing shared models or Dexie schema versions.
- **Shared Zustand Store (`src/store/useStore.ts`):** Keep edits strictly scoped to your module slice and run `npm run sync` before opening a PR.
- **Never commit secrets:** Keep `.env*`, API keys, and local credentials out of commits.

---

## 6. GitHub Actions CI & Recommended Branch Protection

Every push to `main`, `develop`, or `feature/**` and every Pull Request to `main` or `develop` runs `.github/workflows/ci.yml`:
1. **PR Branch Policy Check** — Blocks feature PRs targeting `main` directly (must target `develop`).
2. **Frontend Checks** — `npm ci`, `npm run lint`, `npm test`, `npm run build`.
3. **Python AI Engine (`labs/ai_engine`)** — SQLite migrations + `pytest -v`.
4. **Rust Tauri Check (`labs/src-tauri`)** — `cargo check --verbose`.
5. **Docker Build Verification** — `docker compose -f labs/docker-compose.yml config --quiet` + Docker image build from `./labs/ai_engine`.

### Recommended Repository Settings (GitHub -> Settings -> Branches)
Enable branch protection rules on both **`main`** and **`develop`**:
- Require a pull request before merging (at least 1 approval).
- Require status checks to pass before merging (`Frontend Checks (Lint, Vitest, TypeScript, Vite)`, `PR Branch Policy Check`).
- Do not allow force pushes or branch deletions.
