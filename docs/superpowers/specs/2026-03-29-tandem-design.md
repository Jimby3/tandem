---
name: Tandem App Design
description: Complete design specification for the Tandem couple activity planning app
type: design
---

# Tandem: App Design Specification

**Date:** March 29, 2026
**Project:** Tandem (Couple Activity Planning App)
**Status:** Design Approved

---

## Overview

Tandem is a mobile-first web app (PWA) that helps couples remove friction from planning time together. It solves the "What do you want to do?" problem by letting you filter activities by mood/effort, quickly agree on something in the moment, and keep track of what you've done.

The app is self-hosted on a home server with real-time sync via Socket.io, built with Node.js + React.

---

## Core Philosophy

Every feature should either:
1. Help you add/tag activities
2. Help you filter/find activities based on mood/vibe
3. Help you remember context (favorites, ideas, etc.)

If it doesn't do one of these three things, it doesn't belong in v1.

---

## Architecture

**Backend:** Node.js + Express
**Frontend:** React (PWA, mobile-first responsive)
**Database:** PostgreSQL
**Real-time Sync:** Socket.io
**Authentication:** PIN-based (2 separate accounts)
**Deployment:** Self-hosted on home server
**Calendar Integration:** Google Calendar / Smarttasks (read + write)

---

## Feature: We-View (Main Activity List)

### Purpose
A unified view of all activities—past, present, future, ideas—organized and filterable by mood/effort/vibe.

### Activity Lifecycle
1. **Idea** - One person adds it; initial state
2. **Ready for Scoring** - Waiting for the other person to score it
3. **Ready for Schedule** - Both have scored it; time to pick a date
4. **Scheduled** - Specific date/time locked in, pending both acceptance
5. **Done** - Activity completed (auto-moves when scheduled time passes)
6. **Archived** - Optionally moved here after completion; hidden from default view

### Activity Data Model

**Required Fields:**
- Title (string)
- Effort Level (Low/Medium/High)

**Optional Fields:**
- Description (text)
- Tags (array of strings, predefined + custom)
- Location Type (Home / Outdoor / Indoor)
- Distance from Home (number, miles/km)
- Duration Estimate (number, minutes)
- Links (array of URLs)
- Address (string)
- Privacy (Shared / Private)

### Display & Organization

**List View (Default):**
- Sort by recency (newest first)
- Filterable by: tags, location type, distance, completion status
- Each item shows: Title + Effort Level + Top 2-3 Tags
- Separate "History" tab for completed activities

**Detail View:**
- All fields displayed
- Edit button to modify any field
- Completion date log (for repeatable activities)
- Links are clickable

### Key Behaviors

- **Repeatable Activities:** After marked Done, can be re-scheduled again without deleting
- **One-time Activities:** Stay in Done/History until explicitly archived
- **Editing While Scoring:** When one person scores an activity, they can simultaneously edit/add tags/description
- **Deletion/Archiving:** Requires creator's confirmation
- **Simultaneous Edits:** Last person to save wins
- **Offline Mode:** Changes sync when connection returns
- **Multi-device Sync:** Real-time across phone/tablet/computer

---

## Feature: Scoring System

### Purpose
Enable agreed decisions on which ideas to pursue, without the friction of the "what do you want to do?" loop.

### How It Works

1. Person A adds an idea → moves to "Ready for Scoring"
2. Person B sees it and scores it (1-100)
3. Person A is notified and scores it
4. Once both scored → auto-moves to "Ready for Schedule"
5. Ideas are sorted by average score in the list

### Constraints

- Scores are hidden until both people have scored
- Scoring is mandatory to move from Idea → Ready for Schedule
- No score threshold; all ideas advance once both score
- While scoring, the other person can edit/refine the activity (add tags, description, effort level, etc.)

---

## Feature: Scheduling & Confirmation

### Purpose
Turn agreed-upon ideas into locked-in plans with calendar integration.

### How It Works

1. One person selects an activity from "Ready for Schedule"
2. They propose a date/time
3. Other person receives immediate notification: "She proposed [Activity] for Friday at 6 PM. Accept?"
4. If accepted → moves to "Scheduled" + syncs to Google Calendar/Smarttasks
5. If proposal expires (time passes without response) → expires and returns to "Ready for Schedule"
6. Either person can unilaterally cancel a Scheduled activity → returns to "Ready for Schedule"

### Auto-Completion

- When scheduled time passes, activity auto-moves to "Done"
- If activity has a duration estimate, end time is auto-calculated
- Completion date is logged

### Calendar Integration

- Read + write access to Google Calendar / Smarttasks
- Proposed activities check for conflicts before confirming
- (Read-only integration is stretch goal if too complex)

---

## Feature: Tinder "Right Now" Mode

### Purpose
Quickly agree on something to do *right now* without the scoring/scheduling overhead. Separate from the main system.

### How It Works

1. One person creates a "Right Now Session" with filters (tags, location, distance)
2. Sends invite to the other person (or they join via notification)
3. You both swipe through top 20 matching activities
4. Either person's "yes" advances the activity (OR logic, no hard vetoes)
5. Once narrowed to 3-5 finalists, you both score those and pick the winner
6. Winner can be done immediately (moves to Done) or scheduled

### Key Behaviors

- Completely separate from the scoring system
- Filters work the same way as main list (tags, location, distance, effort)
- Session-based (explicit invite/join)
- Optimized for quick decisions

---

## Feature: Remember Drawer

### Purpose
Store shared context that helps you pick activities: favorite restaurants, gift ideas, links, etc.

### How It Works

1. Simple key-value entries: `favorite_restaurants: ["Thai place", "Olive Garden"]`
2. Searchable flat list
3. Custom categories (you define structure; no forced schema)
4. **Shared Section:** Both see and edit
5. **Private Section:** Completely hidden from the other person

### Data Format

- Flexible JSON-like structure (key-value)
- No predefined fields; you create what you need
- Supports text, arrays, lists
- Full-text search across all entries

---

## Feature: Tags System

### Predefined Tags

**Energy Level:**
- Low Energy, Medium Energy, High Energy

**Effort Level:**
- Low Effort, Medium Effort, High Effort

**Setting:**
- Home, Outdoor, Indoor

**Relationship Vibe:**
- Just Us, Social, Romantic, Adventure, Spontaneous

**Activity Type:**
- Creative, Physical, Relaxing, Educational, Competitive, Food/Cooking

### Custom Tags

- Users can create any tag on the fly
- Predefined set + custom tags are all treated equally
- Multiple tags per activity allowed
- Effort Level field auto-tags activities (Low/Medium/High)

---

## Feature: Notifications

### Batching Strategy

- Time-based batches (once per day, customizable as stretch goal)
- Each item notified only once; no repeated notifications
- Batched message example: "5 new ideas ready to score"

### Notification Types

**Batched:**
- New ideas ready to score
- Ideas ready to schedule
- (No pre-activity reminders)

**Immediate (not batched):**
- Proposed schedule awaiting acceptance: "She proposed [Activity] for Friday 6 PM. Accept?"
- Schedule cancelled/rescheduled

---

## Feature: Authentication & Login

### How It Works

1. Two separate 4-6 digit PINs (one per person)
2. PIN required on first login, then cached locally
3. App remembers who last logged in
4. Session persists indefinitely (until manual logout)
5. No auto-logout

### Security

- PINs stored in backend (hashed)
- Sessions use JWT tokens cached in browser
- Optimistic sync for offline changes

---

## Feature: Suggestions Menu

### Purpose
Capture feature ideas from you two without leaving the app.

### How It Works

1. Button in Settings/Menu
2. Simple text input modal: "What should we add?"
3. Saves to `suggestions.md` in repo with:
   - Timestamp
   - Who submitted it
   - The suggestion text

---

## Feature: Real-time Sync

- All changes sync instantly across devices via Socket.io
- Optimistic sync: changes apply locally immediately, sync in background
- If offline, changes queued and sync when connection returns
- No manual refresh needed

---

## UI/UX Requirements

- **Theme:** Dark mode by default; light mode added later
- **Responsive:** Mobile-first, adapts to tablet/desktop
- **Error Handling:** Friendly error messages ("Couldn't connect to server, will retry when online")
- **Empty States:** Helpful prompts ("No ideas yet—add one to get started!")
- **Empty State Messages:** Guide users on what to do next

---

## Data Validation

- Title: minimum 1 character
- Duration/Distance: positive numbers only (if provided)
- No character limits on description
- Links validated as URLs (basic check)
- Everything else is permissive

---

## Countdown Widget

- Displays on home page: countdown timer to next scheduled activity
- Shows activity title + time remaining
- Updates in real-time
- Phone home screen widget is a stretch goal

---

## Export & Backup

- Manual export button in settings
- Downloads all activities/remember entries as JSON
- One-click restore capability

---

## Stretch Goals (Future Phases)

### Phase 2:
- Activity sharing with external users (time + location + optional address)
- Notification customization (granular on/off per notification type)
- Photo album with ability to attach photos to activities
- Home screen widget countdown

### Phase 3:
- Desktop-specific UI layout (not just responsive)
- Activity rating/review system (1-5 stars after completion)
- Quick-add presets for frequently scheduled activities
- Calendar read-only integration (show conflicts without syncing back)

---

## Testing Strategy

- Unit tests for business logic (scoring, state transitions, filtering)
- Integration tests for API endpoints
- E2E tests for critical flows (add idea → score → schedule → complete)
- Manual testing on real devices

---

## Deployment

- Backend: Node.js server on home machine
- Frontend: Served from same server as PWA
- Database: PostgreSQL on same machine
- Can be containerized later (Docker)

---

## Known Constraints

- Self-hosted only (no cloud, no app stores)
- No real user support system (just you two)
- Calendar integration depends on Google Calendar/Smarttasks availability
- Offline-first design means sync complexity (acceptable trade-off)

---

## Success Criteria (v1)

✓ Can add and score ideas together
✓ Can schedule activities and see countdown
✓ Can use Tinder mode to pick something right now
✓ Activities persist in history
✓ Real-time sync works across devices
✓ Remember drawer helps with context
✓ Tags filter effectively
✓ App works offline and syncs on reconnect
✓ Dark theme is polished

---

## Out of Scope (v1)

- Cloud storage / multi-account system
- Photo uploads (links only)
- Complex calendar integrations beyond basic sync
- Real notifications on native phones (PWA notifications only)
- Social sharing features
- Analytics/usage tracking
