# Phase 6: Export & Backup - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-04
**Phase:** 06-export-backup
**Areas discussed:** Export payload scope and structure

---

## Export payload scope and structure

| Option | Description | Selected |
|--------|-------------|----------|
| Single JSON envelope | One file with activities + remember data and metadata envelope | ✓ |
| Raw DB-like dump | Table-oriented arrays and low-level shapes | |
| Multiple domain files | Separate files per domain in one export flow | |

**User's choice:** Single JSON envelope.
**Notes:** User locked top-level metadata to exportVersion, exportedAt UTC, app name/version, and exporting user id.

| Option | Description | Selected |
|--------|-------------|----------|
| Minimal metadata | exportVersion, exportedAt UTC, app name/version, user id | ✓ |
| Extended metadata | Minimal + environment/build/feature flags | |
| Timestamp-only | Only exportedAt | |

**User's choice:** Minimal metadata.
**Notes:** Keep envelope lean but versioned for forward compatibility.

| Option | Description | Selected |
|--------|-------------|----------|
| Canonical normalized schema | Stable keys, ISO timestamps, restore-complete history fields | ✓ |
| Pass-through API shapes | Reuse current response shapes with minor inconsistencies | |
| Human-readable transform | Prioritize readability over round-trip fidelity | |

**User's choice:** Canonical normalized schema.
**Notes:** Export must prioritize reliable restore behavior.

| Option | Description | Selected |
|--------|-------------|----------|
| Visible dataset | Shared + requester private data under existing visibility rules | ✓ |
| Creator-only dataset | Only requester-created records | |
| Full database dump | Everything regardless of visibility | |

**User's choice:** Visible dataset.
**Notes:** Preserve existing authorization/visibility boundaries in export scope.

---

## the agent's Discretion

- Final field names and JSON section ordering.
- Restore execution/validation implementation details that still satisfy locked decisions.

## Deferred Ideas

None.
