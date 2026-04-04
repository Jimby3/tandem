# Phase 6: Export & Backup - Research

**Researched:** 2026-04-04  
**Domain:** JSON export/restore workflow in existing Express + React + PostgreSQL app  
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Export is a **single JSON file** containing both activities and remember data under one top-level envelope.
- **D-02:** Top-level metadata includes **exportVersion**, **exportedAt (UTC)**, **app name/version**, and **exporting user id**.
- **D-03:** Payload uses a **canonical normalized schema** with stable keys and ISO timestamps, and includes full history fields required for complete restore.
- **D-04:** Export includes the **full visible dataset for the requesting user** (shared + their private) aligned with existing visibility rules.

### the agent's Discretion
- Final key naming for envelope fields, as long as D-02 is preserved.
- Exact ordering/grouping of top-level sections in JSON.
- Serialization helpers and response mechanics for file download.
- Restore-path details for validation and transactional execution, constrained by phase boundary and requirements.

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| EXPORT-01 | User can export all activities as JSON from settings | Add authenticated backend export endpoint returning versioned envelope; wire Settings button to download it |
| EXPORT-02 | User can export all remember entries as JSON from settings | Export service includes `remember_entries` in same envelope with visibility filtering |
| EXPORT-03 | Export includes complete activity history with dates and metadata | Include activity rows + related schedules, scores, completion log, tags, timestamps in normalized sections |
| EXPORT-04 | One-click restore capability from exported JSON | Add authenticated restore endpoint that validates envelope and performs transactional restore |
</phase_requirements>

## Summary

The codebase already has a Settings export UI, but it only downloads `/activities` directly from the frontend and does not include remember data or full history metadata. The backend already has strong reusable visibility logic in `activityService.getAllActivities(userId)` and `rememberService.getEntries(userId)`, plus established transaction patterns in service functions (BEGIN/COMMIT/ROLLBACK).

Best implementation path is to add dedicated backend export/restore endpoints and keep the frontend as a thin trigger + file upload UI in Settings. Export should produce one versioned envelope JSON (D-01, D-02, D-03) and restore should be atomic in PostgreSQL so partial imports cannot occur.

**Primary recommendation:** Implement export/restore as authenticated service-layer operations with strict schema validation + one DB transaction for restore.

## Project Constraints (from copilot-instructions.md)

- Stay within existing stack: Node/Express backend, React/Redux frontend, PostgreSQL.
- Keep self-hosted model; do not introduce cloud backup services.
- Preserve two-user/PIN-auth assumptions; no multi-account redesign.
- Follow existing layered backend pattern: route → controller → service.
- Follow existing naming/style conventions (camelCase JS, existing file organization).
- Use GSD workflow discipline (research/planning artifacts aligned before implementation edits).

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| express | 4.19.2 (project) / 5.2.1 latest | Export/restore HTTP endpoints | Already used across all backend routes |
| pg | 8.13.3 (project) / 8.20.0 latest | Transactional restore + SQL persistence | Existing DB access layer and transaction pattern |
| axios | 1.7.9 (project) / 1.14.0 latest | Frontend API calls from Settings | Existing authenticated client already in use |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| react | 18.3.1 (project) / 19.2.4 latest | Settings export/restore UI flow | User-triggered download/upload interactions |
| @reduxjs/toolkit | 2.5.1 (project) / 2.11.2 latest | Notifications / async UI state | Surface success/failure toasts during export/restore |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Server-generated export envelope | Frontend merges multiple endpoint responses | Risks schema drift, weaker validation, no single canonical payload |
| Transactional restore | Multi-call per-table restore | Higher risk of partial/corrupt restore |

**Installation:**
```bash
# No new packages required for this phase.
```

**Version verification:** npm registry checked on 2026-04-04 via `npm view <package> version time`.

## Architecture Patterns

### Recommended Project Structure
```text
backend/src/
├── routes/backup.js
├── controllers/backupController.js
└── services/backupService.js
frontend/src/
└── pages/SettingsPage.jsx (extend existing Export Data card with restore action)
```

### Pattern 1: Versioned envelope export
**What:** Single JSON response with metadata + normalized data sections.
**When to use:** Every export request.
**Example:**
```json
{
  "exportVersion": 1,
  "exportedAt": "2026-04-04T04:00:00.000Z",
  "app": { "name": "tandem", "version": "0.1.0" },
  "exportingUserId": 1,
  "data": {
    "activities": [],
    "activityTags": [],
    "activityScores": [],
    "scheduledActivities": [],
    "completionLog": [],
    "rememberEntries": []
  }
}
```

### Pattern 2: Transactional restore with ID remapping
**What:** Validate payload first, then restore in one DB transaction using map tables (`oldActivityId -> newActivityId`).
**When to use:** One-click restore action (EXPORT-04).
**Example:**
```javascript
const client = await pool.connect();
try {
  await client.query('BEGIN');
  // validate + insert in dependency order + remap FKs
  await client.query('COMMIT');
} catch (err) {
  await client.query('ROLLBACK');
  throw err;
} finally {
  client.release();
}
```

### Anti-Patterns to Avoid
- **Frontend-only export composition:** makes canonical schema enforcement hard.
- **Non-atomic restore:** can leave dangling foreign keys or half-restored user data.
- **Blind trust of imported IDs/user IDs:** can violate visibility and ownership rules.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Download plumbing | Custom string/file hacks | Existing Blob + ObjectURL pattern in `SettingsPage.jsx` | Already proven and browser-compatible |
| Multi-table consistency | Manual best-effort sequence without tx | PostgreSQL transaction pattern used in services | Prevents partial restore |
| Visibility filtering | New custom access logic | `getAllActivities` + `getEntries` visibility semantics | Keeps D-04 aligned with app behavior |

**Key insight:** Reuse existing service visibility and DB transaction patterns; avoid introducing a second interpretation of “what data user can see.”

## Common Pitfalls

### Pitfall 1: Incomplete “history” export
**What goes wrong:** Only `activities` exported, missing schedules/scores/completion dates.  
**Why it happens:** Existing UI baseline currently fetches only `/activities`.  
**How to avoid:** Export all related history sections explicitly (scores, schedule rows, completion log, tags, timestamps).  
**Warning signs:** Restored activities appear but timeline/status context is missing.

### Pitfall 2: Restore foreign-key breakage
**What goes wrong:** Imported child rows reference old IDs not present in target DB.  
**Why it happens:** Serial IDs differ between environments.  
**How to avoid:** Build deterministic remap dictionaries during restore and insert parent tables first.  
**Warning signs:** FK violations during restore or silent child-row drops.

### Pitfall 3: Partial restore state
**What goes wrong:** Some tables restored before failure, leaving inconsistent app state.  
**Why it happens:** Missing transaction wrapper.  
**How to avoid:** Wrap entire restore in one transaction and rollback on any validation/insert error.  
**Warning signs:** User sees mixed old/new data after failed restore.

## Code Examples

### Existing frontend download flow
```javascript
const res = await api.get('/activities');
const json = JSON.stringify(res.data, null, 2);
const blob = new Blob([json], { type: 'application/json' });
const url = URL.createObjectURL(blob);
```
Source: `frontend/src/pages/SettingsPage.jsx`

### Existing transaction pattern in backend services
```javascript
await client.query('BEGIN');
// ...writes...
await client.query('COMMIT');
// on error -> ROLLBACK
```
Source: `backend/src/services/activityService.js`, `backend/src/services/scheduleService.js`

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Frontend fetches one resource and downloads directly | Backend owns canonical export envelope and schema versioning | Needed for Phase 6 requirements | Enables complete backup + reliable restore |
| Ad-hoc import logic | Validated transactional restore | Required for one-click restore safety | Prevents corruption/partial state |

**Deprecated/outdated:**
- Settings “Download activities.json” as full backup solution — insufficient for EXPORT-02/03/04.

## Open Questions

1. **Ownership semantics on restore for shared rows**
   - What we know: Export includes full visible dataset (shared + own private).
   - What's unclear: Whether restored shared rows should preserve original creator IDs or be remapped to restorer in all cases.
   - Recommendation: Decide and codify in restore contract before implementation tasks.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Backend/frontend runtime | ✓ | v24.14.1 | — |
| npm | Scripts/tests/package mgmt | ✓ | 11.11.0 | — |
| PostgreSQL CLI (`psql`) | DB diagnostics/manual verification | ✓ | 14.22 | — |
| PostgreSQL service | Running export/restore integration tests | ✗ (no response on 5432) | — | Start DB via docker-compose |
| Docker | Local PostgreSQL container | ✓ | 29.3.1 | Manual local Postgres |

**Missing dependencies with no fallback:**
- None (PostgreSQL can be started via Docker).

**Missing dependencies with fallback:**
- Running PostgreSQL instance (start with `docker compose up -d` or local service).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Backend: Jest 29.7.0 + Supertest 7.0.0; Frontend: Vitest 3.0.5 |
| Config file | Backend: `backend/package.json` (inline jest config); Frontend: Vite/Vitest defaults |
| Quick run command | `npm --prefix backend test -- export-backup.test.js -x` |
| Full suite command | `npm --prefix backend test && npm --prefix frontend test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| EXPORT-01 | Settings-triggered activities export JSON | integration + frontend page | `npm --prefix backend test -- export-backup.test.js -t EXPORT-01` | ❌ Wave 0 |
| EXPORT-02 | Export includes remember entries | integration | `npm --prefix backend test -- export-backup.test.js -t EXPORT-02` | ❌ Wave 0 |
| EXPORT-03 | Export includes full activity history dates/metadata | integration | `npm --prefix backend test -- export-backup.test.js -t EXPORT-03` | ❌ Wave 0 |
| EXPORT-04 | One-click restore from exported JSON | integration + negative validation tests | `npm --prefix backend test -- export-backup.test.js -t EXPORT-04` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npm --prefix backend test -- export-backup.test.js`
- **Per wave merge:** `npm --prefix backend test && npm --prefix frontend test`
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `backend/tests/export-backup.test.js` — export envelope + restore transaction behavior (EXPORT-01..04)
- [ ] `frontend/src/tests/pages/SettingsExportRestore.test.jsx` — one-click UX wiring + notifications
- [ ] Test fixtures for representative history graph (activities + scores + schedules + completion + remember)

## Sources

### Primary (HIGH confidence)
- `.planning/phases/06-export-backup/06-CONTEXT.md` — locked decisions D-01..D-04
- `.planning/REQUIREMENTS.md` — EXPORT-01..EXPORT-04 requirements
- `frontend/src/pages/SettingsPage.jsx` — existing export UX baseline
- `backend/src/services/activityService.js` — activity visibility and transaction patterns
- `backend/src/services/rememberService.js` — remember visibility patterns
- `backend/src/db/migrations/*.sql` — canonical table/relationship shape for restore scope
- `.planning/config.json` — `workflow.nyquist_validation: true`

### Secondary (MEDIUM confidence)
- npm registry (`npm view`) — current package versions and publish dates for express/pg/axios/react/RTK

### Tertiary (LOW confidence)
- None

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - based on existing project stack + npm registry verification
- Architecture: HIGH - directly aligned to established route/controller/service + transaction patterns in repo
- Pitfalls: HIGH - derived from current implementation gap and relational schema constraints

**Research date:** 2026-04-04  
**Valid until:** 2026-05-04
