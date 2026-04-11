# Frontend Multi-Page PDCA Optimization Design

## Problem
We need a repeatable way to optimize frontend visual parameters across all user-facing pages, including the login page, using the `ui-ux-pro-max` skill. The process should continuously iterate using PDCA and only stop when the user intervenes.

## Scope
- In scope: all user-facing frontend pages (explicitly includes login page).
- Out of scope: changing page information architecture or copy.

## Success Criteria
Each candidate is scored with a balanced heuristic rubric:
- Visual polish / brand fit: 25%
- CTA clarity: 25%
- Readability / scannability: 25%
- Accessibility quality: 25%

Higher total score means better. A candidate is promoted only if total score improves.

## Optimization Approach (Recommended)
Use guided hill-climb PDCA:
1. Mutate 1-2 parameter families per cycle (style, palette, typography, density).
2. Keep improvements as new baseline.
3. Add periodic exploration to avoid local optima.

## PDCA Loop Design
### Plan
- Select next page from a round-robin route registry.
- Start from that page's current baseline parameters.
- Generate one candidate by mutating 1-2 parameter families.

### Do
- Apply candidate through `ui-ux-pro-max`.
- Restrict edits to presentation-layer behavior for the target page.
- Preserve existing page structure and copy.

### Check
- Score candidate against the 25/25/25/25 rubric.
- Record per-criterion subscores and total.
- Compare against that page's best-known score.

### Act
- If improved: promote candidate to page baseline.
- If not improved: reject candidate and keep current baseline.
- Continue to next page and repeat until user explicitly stops.

## Multi-Page Strategy
- Use a route registry of all user-facing pages.
- Iterate pages in round-robin order so each page receives repeated optimization passes.
- Maintain per-page optimization state:
  - best-known parameter set
  - best score
  - iteration history

Cross-page patterns can be reused as hints, but acceptance remains page-specific.

## Data and Logging
Per iteration, log:
- target page
- baseline parameters
- candidate parameters
- rubric subscores + total
- keep/reject decision
- failure reason (if any)

This log is required for auditability and resumability.

## Error Handling
- If candidate generation or application fails, mark cycle failed and keep prior baseline.
- If output quality is invalid for evaluation, reject candidate and continue loop.
- Do not silently swallow failures; each failure must be logged with cause.

## Operational Control
- Default mode is continuous repetition.
- User commands control loop lifecycle:
  - stop: terminate loop
  - pause: hold loop state
  - resume: continue from current state

## Testing Model
- Heuristic rubric only (no automated checks in this phase).
- Keep score history to detect regression trends and local maxima.

## Notes
- This design intentionally favors incremental, low-risk changes per cycle.
- The loop is designed to run indefinitely until user intervention.
