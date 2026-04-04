# Phase 6: Export & Backup - Context

**Gathered:** 2026-04-04
**Status:** Ready for planning

<domain>
## Phase Boundary

Provide a Settings-based export and restore flow where users can download their Tandem data as JSON and restore from that JSON with one click, covering full history and metadata needed for round-trip backup/restore.

</domain>

<decisions>
## Implementation Decisions

### Export payload scope and structure
- **D-01:** Export is a **single JSON file** containing both activities and remember data under one top-level envelope.
- **D-02:** Top-level metadata includes **exportVersion**, **exportedAt (UTC)**, **app name/version**, and **exporting user id**.
- **D-03:** Payload uses a **canonical normalized schema** with stable keys and ISO timestamps, and includes full history fields required for complete restore.
- **D-04:** Export includes the **full visible dataset for the requesting user** (shared + their private) aligned with existing visibility rules.

### the agent's Discretion
- Final key naming for envelope fields, as long as D-02 is preserved.
- Exact ordering/grouping of top-level sections in JSON.
- Serialization helpers and response mechanics for file download.
- Restore-path details for validation and transactional execution, constrained by phase boundary and requirements.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Roadmap and phase scope
- `.planning/ROADMAP.md` §Phase 6: Export & Backup — Phase goal, dependency, and success criteria.

### Requirements
- `.planning/REQUIREMENTS.md` §Export & Backup — EXPORT-01, EXPORT-02, EXPORT-03, EXPORT-04.
- `.planning/REQUIREMENTS.md` §Out of Scope — guardrails against adding adjacent capabilities.

### Existing implementation and integration points
- `frontend/src/pages/SettingsPage.jsx` — Existing Settings export entry point and UX patterns.
- `backend/src/routes/activities.js` — Authenticated activities API surface used for current export baseline.
- `backend/src/routes/remember.js` — Authenticated remember API surface used for current export baseline.
- `backend/src/services/activityService.js` — Activity history/data shape and visibility logic.
- `backend/src/services/rememberService.js` — Remember entry shape and visibility logic.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `frontend/src/pages/SettingsPage.jsx`: Existing "Export Data" card, button flow, and notification usage.
- `frontend/src/services/api.js`: Shared authenticated API client for download/restore endpoints.
- `backend/src/services/activityService.js`: Canonical activity querying and visibility filtering.
- `backend/src/services/rememberService.js`: Canonical remember querying and visibility filtering.

### Established Patterns
- Settings is the user-facing management location for account/system controls.
- Backend follows route → controller → service layering with explicit auth middleware.
- Errors surface through explicit responses and frontend notifications rather than silent fallback.

### Integration Points
- Add/export endpoints alongside existing authenticated backend routes/services.
- Wire restore actions into Settings UI near existing export controls.
- Keep payload derivation aligned with service-level visibility behavior used throughout the app.

</code_context>

<specifics>
## Specific Ideas

- Keep export as a durable backup artifact first (machine-restorable), not a human-edited report.
- Preserve complete historical fidelity so restore can reconstruct meaningful timelines.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 06-export-backup*
*Context gathered: 2026-04-04*
