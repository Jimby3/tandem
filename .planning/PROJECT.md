# Tandem

## What This Is

Tandem is a mobile-first PWA that helps couples remove friction from planning time together. It solves the "What do you want to do?" problem by letting you filter activities by mood/effort, quickly agree on something in the moment via "Right Now" mode, and keep track of what you've done. Self-hosted on a home server with real-time sync.

## Core Value

Quickly agree on activities to do together without the "what do you want to do?" loop that kills spontaneity.

## Requirements

### Validated

<!-- Shipped and confirmed valuable -->

- ✓ Activity management (create, edit, delete, archive) — existing
- ✓ Activity scoring system (both partners score ideas, advance when both scored) — existing  
- ✓ Activity lifecycle tracking (idea → scoring → ready to schedule → scheduled → done → archived) — existing
- ✓ Filtering by tags, effort level, location type — existing
- ✓ "Right Now" mode for instant decision making (swipe-based session) — existing
- ✓ Remember drawer for shared/private notes with custom categories — existing
- ✓ Requests tab for pending actions (scoring, scheduling, deletion) — existing
- ✓ Real-time sync via Socket.io across devices — existing
- ✓ PIN-based authentication (separate 4-6 digit PINs per person) — existing
- ✓ Dark mode UI with Tailwind CSS — existing
- ✓ Activity audit trail (who created, who scheduled) — existing
- ✓ Average score display and sorting — existing
- ✓ User-defined tags (no default tags, Home/Out primary locations) — existing
- ✓ Suggestions menu for feature ideas — existing

### Active

<!-- Current scope — building toward these -->

- [ ] Scheduling system (propose date/time, partner accepts/rejects, syncs to calendar)
- [ ] Google Calendar integration (read + write access, conflict detection)
- [ ] Countdown widget showing time until next scheduled activity
- [ ] Batch notifications (time-based batches for scoring/scheduling requests)
- [ ] Immediate notifications (schedule proposals, cancellations)
- [ ] Auto-completion when scheduled time passes
- [ ] Export & backup (download all data as JSON, one-click restore)
- [ ] Backend test coverage (scoring, activities, schedule, tinder mode)
- [ ] Frontend test coverage (critical flows with Vitest)
- [ ] PWA offline-first capabilities (optimistic sync, queue changes)

### Out of Scope

- Cloud storage / multi-user system beyond the couple — Self-hosted only
- Photo uploads — Links only in v1
- Native mobile apps — PWA sufficient
- Social sharing features — Private couple app
- Analytics/usage tracking — No surveillance, just utility
- Complex calendar integrations beyond Google Calendar — Keep it simple
- Desktop-specific UI layout — Responsive mobile-first is enough for v1
- Activity rating/review system — Defer to v2
- External activity sharing — Private for v1

## Context

**Technical Environment:**
- Self-hosted on home server (Node.js + PostgreSQL + Socket.io)
- Mobile-first PWA (installable, works offline)
- Real-time sync critical for instant agreement flows
- Two users only (no multi-tenant complexity)

**What Already Exists:**
The core app is built and working. Most features from the original spec are implemented:
- Activity CRUD with lifecycle states
- Scoring system with hidden scores until both vote
- Right Now mode (Tinder-style swipe sessions)
- Remember drawer with categories
- Requests page for pending actions
- Real-time sync across devices
- Custom tagging system

**Current Phase:**
Completing v1 by filling gaps:
- Scheduling + calendar integration
- Notifications
- Testing infrastructure
- PWA offline capabilities

**Known Issues:**
- All bugs from docs/bugs.md are marked resolved
- Future features in docs/future.md are tracked but deferred

## Constraints

- **Deployment**: Self-hosted only — No cloud, no app stores, no external hosting
- **Tech Stack**: Node.js/Express + React/Redux + PostgreSQL + Socket.io — Already built on this
- **Users**: Two people only — No multi-account, no sharing, no social features
- **Timeline**: No hard deadline — Quality over speed
- **Calendar**: Google Calendar API required — Smarttasks mentioned in spec but Google Calendar is primary
- **Auth**: PIN-based only — No OAuth, no email/password complexity

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Self-hosted over cloud | Privacy, control, no recurring costs | ✓ Good |
| PIN auth over traditional | Simpler for two trusted users, no password reset complexity | ✓ Good |
| Socket.io for real-time sync | Critical for instant agreement flows, better UX than polling | ✓ Good |
| Mobile-first PWA over native app | Avoid app store complexity, works everywhere, easier updates | ✓ Good |
| PostgreSQL over simpler DB | Structured data with relationships, handles migrations well | ✓ Good |
| Redux Toolkit for state | Standard React pattern, good for complex state like Tinder sessions | ✓ Good |
| User-defined tags only | Avoids imposing structure, adapts to couple's actual usage | ✓ Good |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-03-31 after GSD initialization*
