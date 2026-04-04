---
phase: 06
slug: export-backup
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-04
---

# Phase 06 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Backend: Jest 29.7.0 + Supertest 7.0.0; Frontend: Vitest 3.0.5 |
| **Config file** | Backend: `backend/package.json` (inline jest config); Frontend: `frontend/vitest.config.js` |
| **Quick run command** | `npm --prefix backend test -- export-backup.test.js -x` |
| **Full suite command** | `npm --prefix backend test && npm --prefix frontend test` |
| **Estimated runtime** | ~120 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm --prefix backend test -- export-backup.test.js -x`
- **After every plan wave:** Run `npm --prefix backend test && npm --prefix frontend test`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 120 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 06-00-01 | 00 | 0 | EXPORT-01 | integration | `npm --prefix backend test -- export-backup.test.js -t EXPORT-01` | ❌ W0 | ⬜ pending |
| 06-00-02 | 00 | 0 | EXPORT-02 | integration | `npm --prefix backend test -- export-backup.test.js -t EXPORT-02` | ❌ W0 | ⬜ pending |
| 06-00-03 | 00 | 0 | EXPORT-03 | integration | `npm --prefix backend test -- export-backup.test.js -t EXPORT-03` | ❌ W0 | ⬜ pending |
| 06-00-04 | 00 | 0 | EXPORT-04 | integration + negative | `npm --prefix backend test -- export-backup.test.js -t EXPORT-04` | ❌ W0 | ⬜ pending |
| 06-00-05 | 00 | 0 | EXPORT-01, EXPORT-04 | frontend page | `npm --prefix frontend test -- SettingsExportRestore.test.jsx` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/export-backup.test.js` — endpoint + envelope + transactional restore tests for EXPORT-01..04
- [ ] `frontend/src/tests/pages/SettingsExportRestore.test.jsx` — Settings export/restore UI flow assertions
- [ ] `backend/tests/fixtures/exportBackupFixture.js` (or equivalent) — representative history graph fixtures

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Download and restore from mobile PWA install context | EXPORT-01, EXPORT-04 | Browser/PWA permission + file picker behavior is environment-specific | Install PWA, export backup, restore same file, confirm success notification and visible data integrity |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
