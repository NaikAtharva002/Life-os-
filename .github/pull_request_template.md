## Description

### What changed?
<!-- Provide a clear, bulleted summary of the specific code changes. -->

### Why was it changed?
<!-- Explain the bug fix, feature goal, or team issue this addresses. -->

### Which modules are affected?
- [ ] Shell / Navigation / Design System / Routing
- [ ] Dashboard / Planner & Calendar
- [ ] Goals / Tasks / Habits / Fitness
- [ ] Finance & Budget Management
- [ ] Academics / Career / Lifestyle / Journal Notes
- [ ] Knowledge Universe / Analytics
- [ ] RIT AI Companion & `/api/ai/*` Proxy
- [ ] Database Schema / Dexie Migration / PWA / Android / Labs / CI

---

## Synchronization & Safety Checks
- [ ] Ran `npm run sync:status` and synced cleanly with `origin/develop` (`npm run sync:pull -- --with-develop`) with **0 conflicts**.
- [ ] Branch targets `develop` (or `main` **only** when releasing from `develop` or via an approved repair PR).
- [ ] No `.env*`, API keys, certificates, or local SQLite databases are included.
- [ ] Never used `git push --force` on `main` or `develop`.

---

## Verification Completed
- [ ] `npm run lint` passed with **0 errors**.
- [ ] `npm run typecheck` & `npm run typecheck:api` passed with **0 errors**.
- [ ] `npm run build` passed with **0 errors**.
- [ ] `npx vitest run --pool=threads --maxWorkers=1 --no-isolate` passed all suites.
- [ ] Verified mobile & desktop responsive behavior locally (when UI changed).
