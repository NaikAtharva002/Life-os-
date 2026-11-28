# LIFE OS Team Git Workflow

## The important limitation

GitHub does not live-sync uncommitted files between computers. A change becomes available to teammates only after it is committed and pushed. Other devices then download it with fetch/pull. For true real-time co-editing, use VS Code Live Share during a shared session.

## Branch roles

- `main`: stable, release-ready code only.
- `develop`: shared integration branch. All completed features are combined here first.
- `feature/<name>-<topic>`: one short-lived branch per developer and task.
- `fix/<topic>`: isolated bug fixes.

Do not use `main` as a working branch. Avoid multiple people committing to the same feature branch. If two people need to work on one feature, give each person a separate branch and combine them through a pull request.

## Daily workflow

1. Start from the latest `develop`:
   ```bash
   git switch develop
   git fetch origin --prune
   git pull --rebase origin develop
   ```
2. Create your own branch:
   ```bash
   git switch -c feature/<your-name>-<task>
   ```
3. Make a focused change and verify it:
   ```bash
   npm ci --legacy-peer-deps
   npm run lint
   npm run build
   npx vitest run --pool=threads --maxWorkers=1 --no-isolate
   ```
4. Save and publish your work:
   ```bash
   git add .
   git commit -m "feat(scope): describe the change"
   git push -u origin HEAD
   ```
5. Open a pull request from your feature branch into `develop`. Wait for checks and review before merging.
6. Release by opening a pull request from `develop` into `main`.

## Keep another device up to date

On the other device, commit and push on the first device, then run:

```bash
git fetch origin --prune
git switch <your-branch>
git pull --rebase
```

If the same branch is intentionally used on both devices, make sure all work on the current device is committed or safely stashed before pulling.

## Avoid lost work and failed pushes

- Never run `git push --force` on shared branches.
- Do not pull with uncommitted changes unless you know they are safe; commit or stash first.
- Pull before starting work and push small, complete commits frequently.
- Do not commit `.env`, API keys, local databases, build output, `node_modules`, or machine-specific files.
- If a push is rejected, fetch first and integrate the remote changes. Do not delete or reset local commits to make the error disappear.
- Resolve conflicts deliberately, run the checks again, then push.
- Keep pull requests small and focused. Avoid having two developers edit the same high-conflict file at the same time.

## Recommended repository settings

Repository administrators should protect `main` and `develop` with pull-request-only changes, required CI checks, and no force pushes. Enable automatic deletion of merged feature branches if the team prefers a clean branch list.
