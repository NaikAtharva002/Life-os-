# LIFE OS — Team Quickstart (5-Minute Onboarding)

Follow this once on each device to start collaborating safely on LIFE OS.

---

## 1. One-Time Setup on a New Device

1. **Install prerequisites:**
   - [Git](https://git-scm.com/)
   - [Node.js 20+](https://nodejs.org/)
2. **Clone the repository (once):**
   ```bash
   git clone https://github.com/NaikAtharva002/Life-os-.git
   cd Life-os-
   ```
   *(If you cloned into a different folder name like `Life OS`, `cd "Life OS"`.)*
3. **Configure your Git identity (if not already set):**
   ```bash
   git config user.name "Your Name"
   git config user.email "your-email@example.com"
   ```
4. **Install dependencies:**
   ```bash
   npm install
   ```
   *(Windows PowerShell note: if `npm` fails with `running scripts is disabled`, use `npm.cmd` instead of `npm`, e.g. `npm.cmd install` and `npm.cmd run sync-status`.)*

---

## 2. Daily Commands You Actually Need

### Check where you are
```bash
npm run sync-status
```
Shows your current branch, whether you are behind/ahead of GitHub, any uncommitted files, and any unpushed commits.

### Start working (create or update your feature branch)
```bash
npm run sync-start -- --branch feature/<module>-<yourname>
```
Example:
```bash
npm run sync-start -- --branch feature/goals-tasks-anamika
```
Already on your feature branch? Just run:
```bash
npm run sync-start
```

### Sync mid-day with teammates' merged changes
```bash
npm run sync
```
Safely fetches `origin`, merges updates from `develop` and your remote branch, preserves uncommitted edits, and pushes your eligible commits.

### Finish a task: check, commit, sync, and push
```bash
npm run sync-finish -- --files src/pages/GoalsPage.tsx --message "feat(goals): improve goal validation"
```
Or run interactively without flags and pick files when prompted:
```bash
npm run sync-finish
```
It will:
1. Verify you are on a `feature/*` branch (never `main` or `develop`).
2. Run `npm run lint`, `npm test`, and `npm run build`.
3. Commit only your chosen files.
4. Fetch and merge the latest `origin/develop`.
5. Push your feature branch and print the link to open a Pull Request targeting **`develop`**.

---

## 3. Working Together Live (Optional)

Git sync updates code through `fetch`, `pull`/`merge`, `commit`, and `push`—changes do **not** appear automatically on another teammate's computer while typing.

If two teammates need to pair-program on the same file at the exact same moment, use **VS Code Live Share** for the live session, and have the host run `npm run sync-finish` when finished.
