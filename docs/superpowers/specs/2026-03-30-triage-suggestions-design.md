# Triage Suggestions Skill — Design Spec

**Date:** 2026-03-30

## Overview

A Claude Code skill (`/triage-suggestions`) that reads user-submitted suggestions from the database, classifies each as a bug or future feature using AI judgment, appends them to tracked markdown files, and deletes the processed rows from the database.

## Behavior

When invoked, the skill instructs Claude to:

1. Query all rows from the `suggestions` table via `docker exec d90810995994_tandem_db psql -U tandem -d tandem_db`
2. If no rows exist, report "nothing to process" and stop
3. Classify each suggestion as **bug** or **future feature** based on the text content
4. Append new entries to `docs/bugs.md` and/or `docs/future.md` (creating files if they don't exist)
5. Delete all processed rows from the database
6. Print a summary of what was added where

## Output File Format

Both `docs/bugs.md` and `docs/future.md` follow the same structure:

```markdown
# Bugs

- [ ] Description of the issue *(YYYY-MM-DD)*
- [ ] Another issue *(YYYY-MM-DD)*
```

```markdown
# Future Features

- [ ] Description of the feature *(YYYY-MM-DD)*
- [ ] Another feature *(YYYY-MM-DD)*
```

- Checkboxes (`- [ ]`) allow manual tracking of completion
- Date in italics appended per entry for context
- New entries are appended below existing ones — files are never rewritten from scratch
- Files are created with the header if they don't yet exist

## Implementation

- **Skill file:** `~/.claude/skills/triage-suggestions/SKILL.md` (personal skill, available globally)
- **DB access:** Direct via `docker exec d90810995994_tandem_db psql -U tandem -d tandem_db` — no API changes required
- **Classification:** Claude judges intent from the suggestion text; ambiguous items default to "future feature"

## Scope

- No backend changes
- No frontend changes
- Two new markdown files: `docs/bugs.md`, `docs/future.md`
- One new skill file
