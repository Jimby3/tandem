# Phase 5: Notification System - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-04
**Phase:** 05-notification-system
**Areas discussed:** Immediate delivery behavior, Batched digest timing, Failure handling, Dedupe scope

---

## Immediate delivery behavior

| Option | Description | Selected |
|--------|-------------|----------|
| Push + in-app Requests entry | Immediate push plus durable in-app fallback queue | ✓ |
| Push only | Fast external alert only, no guaranteed in-app queue entry | |
| In-app Requests only | No push, user must open app to see updates | |

**User's choice:** Push + in-app Requests entry (Recommended)
**Notes:** Selected as default for immediate schedule events.

---

## Batched digest timing

| Option | Description | Selected |
|--------|-------------|----------|
| Single daily digest at user-local morning time | Batch non-urgent items once per day in recipient local timezone | ✓ |
| Single daily digest at fixed server time | One shared schedule regardless of user timezone | |
| No batching—send immediately | Converts digest events into real-time notifications | |

**User's choice:** Single daily digest at user-local morning time (Recommended)
**Notes:** Applies to scoring request and new-idea batch notifications.

---

## Failure handling

| Option | Description | Selected |
|--------|-------------|----------|
| Keep request actionable in-app and continue schedule flow with no blocking | Preserve UX even when push transport fails | ✓ |
| Retry push until success before marking request visible | Delay request progression until delivery succeeds | |
| Show an error and require user retry | User intervention required to proceed after failure | |

**User's choice:** Keep request actionable in-app and continue schedule flow with no blocking (Recommended)
**Notes:** Locking non-blocking behavior aligns with NOTIF-07.

---

## Dedupe scope

| Option | Description | Selected |
|--------|-------------|----------|
| Per event type + entity + recipient, one active notification at a time | Prevent duplicate alerts for same event target | ✓ |
| Per day only | Allows repeats within day boundary logic | |
| No strict dedupe (allow repeats) | No deterministic duplicate suppression | |

**User's choice:** Per event type + entity + recipient, one active notification at a time (Recommended)
**Notes:** Locking this supports NOTIF-08.

---

## the agent's Discretion

- Exact digest send hour defaults and user preference mechanics.
- Retry/backoff detail for push transports.
- Schema/index specifics for dedupe enforcement.

## Deferred Ideas

None.
