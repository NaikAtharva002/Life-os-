## Description

### What changed?
<!-- Provide a clear, bulleted summary of the specific code changes. -->

### Why was it changed?
<!-- Explain the user problem, bug fix, or feature goal that motivated this change. -->

### Which modules are affected?
<!-- Check all applicable areas: -->
- [ ] Foundation / Global Design System / Navigation / Shell
- [ ] Goals & Priority Management
- [ ] Tasks & Execution Views (List / Kanban / Calendar)
- [ ] Habits & Daily Routines
- [ ] Gym & Fitness Tracking
- [ ] Finance & Budget Management
- [ ] Analytics & Productivity Intelligence
- [ ] Academics & Attendance
- [ ] Career & Skill Roadmap
- [ ] Personal AI Agent (RIT) & Briefing
- [ ] Obsidian Notes Vault
- [ ] Evening Review / Archive
- [ ] Database Schema / Repository (Dexie.js)
- [ ] Shared Store / TypeScript Types

---

## Visual Verification (Screenshots / Recordings)
<!-- If any UI or layout changes were made, attach before/after screenshots or clips here. -->
<!-- Note: Follow Obsidian & Paper Ink design rules and the Geist typography scale. -->

---

## Testing Completed
<!-- Describe the manual and automated verification conducted. -->
- [ ] `npm run lint` passes with **0 errors**.
- [ ] `npm test` passes completely.
- [ ] `npm run build` succeeds with **0 errors**.
- [ ] Local manual testing performed in browser.
- [ ] Responsive behavior verified on mobile/desktop viewports.

---

## Potential Breaking Changes
<!-- Are there any database schema migrations, breaking prop changes, or type signature modifications? -->
- [ ] None.
- [ ] Yes (explain migration steps and coordinate with the team lead).

---

## Pre-Merge Checklist
- [ ] **Synchronized with `develop`**: Ran `npm run sync` (or merged `origin/develop`) with 0 conflicts.
- [ ] **Design System & Typography**: Follows Obsidian & Paper Ink surfaces and Geist typography system.
- [ ] **Target Branch**: This pull request targets `develop` (NEVER target `main` directly).
- [ ] **No Secrets**: Verified no API keys, credentials, or `.env` files are included.
- [ ] **Code Quality**: Meaningful commit messages, no orphaned `console.log` statements, clean TypeScript typing.
