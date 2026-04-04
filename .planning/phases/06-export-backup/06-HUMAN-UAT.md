---
status: partial
phase: 06-export-backup
source: [06-VERIFICATION.md]
started: 2026-04-04T04:17:41Z
updated: 2026-04-04T04:17:41Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. Settings backup export in real browser
expected: Clicking Download backup JSON downloads `tandem-backup-YYYY-MM-DD.json` and file content contains canonical envelope metadata plus activities and remember sections.
result: [pending]

### 2. Restore backup against real database
expected: Uploading a valid backup restores data; uploading invalid backup returns explicit error and leaves no partial writes.
result: [pending]

## Summary

total: 2
passed: 0
issues: 0
pending: 2
skipped: 0
blocked: 0

## Gaps
