# Phase 6: Export & Backup

## Phase Goal
Users can export all data and restore from backup

## Requirements Covered
- EXPORT-01: User can export all activities as JSON from settings
- EXPORT-02: User can export all remember entries as JSON from settings
- EXPORT-03: Export includes complete activity history with dates
- EXPORT-04: One-click restore capability from exported JSON

## Decisions

### Export Scope
**Decision:** Export includes:
- All activities (all statuses: idea, ready, scheduled, done, archived)
- All remember entries (shared + private for requesting user)
- All tags
- All activity scores
- All scheduled activity history
- Metadata: export date, app version, user who exported
**Rationale:** Complete data portability, can migrate to new server or recover from disaster
**Impact:** Export file contains everything user needs to restore full state

### Export Format
**Decision:** JSON format with structure:
```json
{
  "export_metadata": { "exported_at": "...", "version": "1.0", "user_id": 1 },
  "activities": [...],
  "remember_entries": [...],
  "tags": [...],
  "scores": [...],
  "scheduled_activities": [...]
}
```
**Rationale:** JSON is human-readable, standard, easy to parse/restore, debuggable
**Impact:** User can inspect export, edit manually if needed, restore programmatically

### Export Trigger
**Decision:** "Export Data" button in Settings → Data Management section, downloads JSON file immediately (no email, no background processing)
**Rationale:** Instant download is simple, no server-side file storage needed, user gets file immediately
**Impact:** Synchronous export, limited by request timeout (fine for couple app with limited data)

### Privacy in Export
**Decision:** Export includes requesting user's private remember entries only (not partner's private entries)
**Rationale:** Private means private. Partner's private notes should never be visible, even in export.
**Impact:** Each partner exports their own private data separately

### Restore Strategy
**Decision:** "Restore from Backup" button in Settings uploads JSON file, validates schema, inserts data with conflict resolution:
- Activities with matching title+created_by → skip (already exists)
- New activities → insert
- Remember entries with matching key+category → overwrite
- New entries → insert
**Rationale:** Idempotent restore allows running multiple times safely. Skip duplicates prevents data explosion.
**Impact:** User can restore old backup without creating duplicates

### Restore Validation
**Decision:** Before restore, validate:
- JSON schema matches expected structure
- All referenced user_ids exist (or remap to current user)
- No SQL injection in text fields (sanitize)
- File size < 10 MB (prevent DoS)
**Rationale:** Malformed or malicious backups could corrupt database or crash server
**Impact:** Restore fails gracefully with clear error if validation fails

### Restore Confirmation
**Decision:** Show preview before restore: "This will import X activities, Y remember entries. Existing data won't be deleted. Continue?"
**Rationale:** Prevents accidental restore of wrong file, sets expectations (additive, not replacement)
**Impact:** User confirms before restore executes

### Export Filename
**Decision:** `tandem-backup-[YYYY-MM-DD]-[user-name].json`
**Rationale:** Descriptive filename helps organize multiple backups, date makes newest obvious
**Impact:** Downloaded files are self-documenting

## Implementation Notes

### Existing Infrastructure
- Database queries for all data types already exist
- Express file upload handling (multer) for restore
- Just needs export/restore endpoints and UI

### New Components
- **Export Endpoint:**
  - GET /export/data
  - Queries all tables for requesting user's data
  - Returns JSON response with `Content-Disposition: attachment`
- **Restore Endpoint:**
  - POST /export/restore
  - Accepts multipart/form-data with JSON file
  - Validates, parses, inserts data
  - Returns summary (X inserted, Y skipped)
- **UI Components:**
  - Settings → Data Management section
  - Export button (downloads file)
  - Restore button (opens file picker, uploads, shows preview)
  - Restore confirmation modal

### Database Considerations
- No schema changes needed
- Restore operations wrapped in transaction (rollback if any insert fails)
- Large exports paginated if needed (but unlikely with 2-user app)

### Success Criteria Checklist
- [ ] User can export all activities as JSON from settings
- [ ] User can export all remember entries as JSON from settings
- [ ] Export includes complete activity history with dates and metadata
- [ ] User can restore data from exported JSON with one-click action

## Out of Scope
- Scheduled exports (automatic backups) - v2, requires cron + file storage
- Selective export (choose specific activities) - v1 exports everything
- Export to other formats (CSV, SQL) - JSON sufficient
- Cloud backup integration (Google Drive, Dropbox) - self-hosted only

## Risks & Mitigations
- **Risk:** Export file too large (>100 MB if thousands of activities)
  - **Mitigation:** Unlikely with couple app. If needed, paginate export or compress with gzip.
- **Risk:** Restore corrupts database (partial insert fails)
  - **Mitigation:** Wrap restore in transaction, rollback on any error, validate before inserting
- **Risk:** User restores old backup over new data (data loss)
  - **Mitigation:** Restore is additive (doesn't delete), conflict resolution skips duplicates. Show preview with counts.
- **Risk:** Export contains sensitive data (passwords, tokens)
  - **Mitigation:** Export excludes password hashes, calendar tokens, session data. Only user-created content.

## References
- Spec: `docs/superpowers/specs/2026-03-29-tandem-design.md` (Export & Backup section)
- Similar pattern: Notion export, Twitter archive
