# LIFE OS — Team Quickstart (5-Minute Setup)

Welcome to **LIFE OS**! Follow this one-time setup on each laptop or workstation you use. Once cloned, use the simple `sync-*` commands below every day.

> **Important Note:** Git does **not** sync automatically in real time while you type. Always run `sync-start`, `sync`, and `sync-finish` to fetch updates and push commits between teammates and devices. (For real-time pair editing inside one session, use **VS Code Live Share**.)

---

## Step 1 — Prerequisites

Install once per machine:
- **Git** (`git --version`)
- **Node.js 20+** (`node --version` and `npm --version`)
- *(Optional, only if modifying Python AI engine or Docker/Rust labs)*: Python 3.12+, Docker Desktop, Rust

---

## Step 2 — Clone & Install Once

```bash
git clone https://github.com/NaikAtharva002/Life-os-.git
cd Life-os-
npm install
```

*(If PowerShell on Windows blocks `npm` or `.ps1` scripts, use `npm.cmd run ...`, `powershell -ExecutionPolicy Bypass -File scripts\sync-status.ps1`, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.)*

Make Bash scripts executable once on macOS/Linux (if your filesystem dropped `+x`):
```bash
chmod +x scripts/*.sh
```

---

## Step 3 — Check Where You Are (`sync-status`)

**Windows / macOS / Linux (via npm):**
```bash
npm run sync-status
```
**PowerShell:**
```powershell
.\scripts\sync-status.ps1
```
**macOS / Linux / Git Bash:**
```bash
./scripts/sync-status.sh
```

---

## Step 4 — Start a Task Safely (`sync-start`)

Always start from the latest shared code on `develop`:
```bash
npm run sync-start -- calendar-filters
```
This safely fetches remote updates, fast-forwards `develop`, creates/checks out `feature/calendar-filters`, and keeps any uncommitted local edits protected.

---

## Step 5 — Pull Teammate Changes & Sync (`sync`)

While working (or after switching to another device):
```bash
npm run sync
```
What happens:
1. Protects any uncommitted edits cleanly (`git stash`), never discarding them.
2. Fetches `origin` and merges new updates from your remote branch and `origin/develop`.
3. Restores your uncommitted edits.
4. Pushes committed feature-branch work to GitHub.

---

## Step 6 — Validate, Commit Selected Files & Push (`sync-finish`)

Never use `git add .` blindly. Select only the files you intend to ship:

```bash
git add src/pages/TasksPage.tsx tests/tasksModule.test.tsx
npm run sync-finish -- -m "feat(tasks): refine task filter toolbar"
```

Or pass `--files` directly without running `git add` first:
```bash
npm run sync-finish -- --files src/pages/TasksPage.tsx,tests/tasksModule.test.tsx -m "feat(tasks): refine task filter toolbar"
```

What `sync-finish` does automatically:
1. Confirms you are on a `feature/*` branch (blocks accidental commits to `main` or `develop`).
2. Blocks `.env` / secret files.
3. Runs `npm run build`, `npm run lint`, and `npm test`.
4. Commits your explicitly selected files, integrates latest `origin/develop`, pushes your branch, and prints the **Open Pull Request** URL.

---

## Switching Between Devices (Laptop ↔ Desktop)

1. **Before leaving Device A**:
   Run `npm run sync-finish -- --files <your-files> -m "wip: save progress"` (or commit and `npm run sync`).
2. **When opening Device B**:
   ```bash
   git fetch origin
   git checkout feature/your-branch   # first time on Device B
   npm run sync
   ```
   Wait — if you made changes without pushing on Device A, Device B cannot see them until Device A commits and pushes to GitHub.
