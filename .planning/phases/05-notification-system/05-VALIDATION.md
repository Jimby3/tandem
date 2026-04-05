---
phase: 05
slug: 05-notification-system
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-04-04
---

# Phase 05 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | jest 29.x |
| **Config file** | `backend/package.json` (Jest config) |
| **Quick run command** | `cd backend && npm test -- tests/services/pushService.test.js --runInBand` |
| **Full suite command** | `cd backend && npm test` |
| **Estimated runtime** | ~20-30 seconds quick run; ~90 seconds full suite |

---

## Sampling Rate

- **After every task commit:** Run the task-specific smoke command from the map below (target <=30s)
- **After every plan wave:** Run `cd backend && npm test`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** <=30 seconds per task smoke run; ~90 seconds for wave/full gates

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 05-01-01 | 01 | 1 | NOTIF-07, NOTIF-08 | unit | `cd backend && npm test -- tests/services/notificationService.test.js --runInBand` | ✅ | ⬜ pending |
| 05-01-02 | 01 | 1 | NOTIF-07, NOTIF-08 | unit | `cd backend && npm test -- tests/services/pushService.test.js --runInBand` | ✅ | ⬜ pending |
| 05-02-01 | 02 | 2 | NOTIF-01, NOTIF-02, NOTIF-03, NOTIF-04, NOTIF-08 | unit | `cd backend && npm test -- tests/services/digestService.test.js --runInBand` | ✅ | ⬜ pending |
| 05-02-02 | 02 | 2 | NOTIF-01, NOTIF-02, NOTIF-07, NOTIF-08 | integration | `cd backend && npm test -- schedule.test.js --runInBand` | ✅ | ⬜ pending |
| 05-03-01 | 03 | 2 | NOTIF-05, NOTIF-06 | frontend unit | `cd frontend && npm test -- src/tests/pwa/pushServiceWorker.test.js --runInBand` | ✅ | ⬜ pending |
| 05-03-02 | 03 | 2 | NOTIF-05, NOTIF-06, NOTIF-07 | frontend integration | `cd frontend && npm test -- src/tests/pages/RequestsPage.test.jsx --runInBand` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| PWA installed push receive path on mobile home screen | NOTIF-05 | Browser APIs + device push transport behavior are environment-specific | Install PWA, grant push permission, trigger proposal + cancellation, verify push visible and tap deep-links to app state |
| Permission prompt timing and decline/re-enable UX | NOTIF-05, NOTIF-06 | UX timing and browser permission UI cannot be fully asserted in unit tests | Trigger first-run settings flow, deny then re-enable permission, confirm non-blocking fallback in Requests tab |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Task-level smoke feedback latency <= 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
