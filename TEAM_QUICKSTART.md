# LIFE OS Team Quickstart

## First-time setup

```bash
git clone https://github.com/NaikAtharva002/Life-os-.git
cd Life-os-
npm ci --legacy-peer-deps
```

## Start a task

```bash
git switch develop
git fetch origin --prune
git pull --rebase origin develop
git switch -c feature/<your-name>-<task>
```

## Save and share your work

```bash
git add .
git commit -m "feat(scope): describe your change"
git push -u origin HEAD
```

Then open a pull request into `develop`. Do not push feature work directly to `main`.

## Update your local copy

After another teammate has pushed changes:

```bash
git fetch origin --prune
git pull --rebase
```

If you are on a different branch and need the latest shared integration changes:

```bash
git fetch origin --prune
git switch develop
git pull --rebase origin develop
```

**Remember:** GitHub sync happens after commit + push + pull; it is not live file mirroring. Use VS Code Live Share when you need multiple people to edit together in real time.
