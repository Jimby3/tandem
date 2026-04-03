# Session Handoff - 2026-04-02

## What Was Completed This Session

### 1. Deployment Simplification ✅
- **Removed dual-container setup** (was confusing with dev/prod on different ports)
- **New setup:** Database in Docker, frontend + backend run directly
- **Benefits:** Hot reload on both frontend and backend, no container rebuilds
- **Files changed:**
  - `docker-compose.yml` - removed frontend containers
  - `.env` - updated to localhost URLs
  - `DEVELOPMENT.md` - created new dev guide

### 2. Phase 2 - Core Scheduling & Countdown ✅ (Backend)
- **Added decline endpoint** (was missing from Phase 2):
  - `backend/src/services/scheduleService.js` - `declineSchedule()` function
  - `backend/src/controllers/scheduleController.js` - `decline` handler
  - `backend/src/routes/schedule.js` - `PATCH /schedule/:scheduleId/decline` route
- **Existing features already working:**
  - Countdown widget on homepage
  - Schedule proposal/accept/cancel
  - Socket.io real-time updates

### 3. Phase 3 - Calendar Sync & Conflicts ✅ (COMPLETE!)

#### Backend Complete:
- **Database migration** `017_add_partner_calendar_event_id.sql`:
  - Added `proposer_calendar_event_id` and `partner_calendar_event_id` columns
  - Allows tracking separate Google Calendar event IDs for both partners
  
- **Calendar sync on schedule confirmation** (`confirmSchedule` function):
  - Creates calendar events in BOTH users' Google Calendars when partner accepts
  - Stores event IDs in database for future updates/deletes
  - Graceful error handling (logs but doesn't block confirmation)

- **Calendar deletion on cancellation** (`cancelSchedule` function):
  - Deletes calendar events from both users' calendars when schedule cancelled
  - Graceful error handling (logs but doesn't block cancellation)

- **✅ NEW: updateCalendarEvent function** in `calendarService.js`:
  - Updates calendar events (e.g., mark as "Done")
  - Used when activities auto-complete

- **✅ NEW: Conflict detection in proposeSchedule**:
  - Checks user's calendar for conflicts when proposing schedule
  - Returns `{ schedule, conflicts }` from API
  - Non-blocking (soft warning)

- **✅ NEW: /api/calendar/conflicts endpoint**:
  - `GET /api/calendar/conflicts?startTime=...&endTime=...`
  - Returns conflicting calendar events in time range
  - Used by frontend for real-time conflict checking

- **✅ NEW: Calendar event update on completion**:
  - `autoCompleteSchedules()` now updates calendar events with ✅
  - Both users see "✅" appended to event title when activity completes

#### Frontend Complete:
- **✅ NEW: Schedule button in ActivityDetail modal**:
  - "📅 Schedule This" button added to activity details
  - Opens schedule proposal modal

- **✅ NEW: ScheduleProposal component fully wired**:
  - Real-time conflict checking as user picks date/time
  - Debounced API calls to `/api/calendar/conflicts`
  - Visual warning when conflicts detected (yellow alert box)
  - Non-blocking (can still propose despite conflicts)

- **✅ NEW: WeViewPage schedule integration**:
  - Added `onSchedule` handler
  - Wired up ScheduleProposal modal
  - Dispatches `proposeSchedule` Redux action
  - Shows notification with conflict count if present

### 4. PM2 Setup for Background Process Management ✅
- **Installed PM2 globally** - process manager for Node.js
- **Created `ecosystem.config.cjs`**:
  - Runs backend with nodemon (hot reload)
  - Runs frontend with Vite (hot reload)
  - Both run in background, auto-restart on crash

- **Created `tandem.sh` helper script**:
  - `./tandem.sh start` - Start everything (DB, backend, frontend)
  - `./tandem.sh stop` - Stop everything
  - `./tandem.sh restart` - Restart backend/frontend
  - `./tandem.sh logs` - View all logs
  - `./tandem.sh status` - Check process status
  - `./tandem.sh backend` - Backend logs only
  - `./tandem.sh frontend` - Frontend logs only

### 5. Bug Fixes ✅
- **Fixed database connection error** "SASL: SCRAM-SERVER-FIRST-MESSAGE":
  - Updated `backend/src/config/database.js` to load .env from project root
  - Updated `backend/src/config/env.js` to load .env from project root
  - Added `DB_*` env vars to `.env`

- **Fixed Tailscale access**:
  - Updated `frontend/vite.config.js` with `host: '0.0.0.0'`
  - Added Tailscale hostname to `allowedHosts`
  - App now accessible via Tailscale DNS

## Current State of Code

### Running Services:
```bash
# All services managed by PM2:
./tandem.sh start    # Start everything
./tandem.sh status   # Check status
./tandem.sh logs     # View logs

# Or manually:
docker-compose up -d              # Database on localhost:5432
pm2 start ecosystem.config.cjs   # Backend + Frontend
```

### Key Files Modified:
- `backend/src/services/calendarService.js` - Added `updateCalendarEvent()` function
- `backend/src/services/scheduleService.js` - Conflict detection, calendar updates on completion
- `backend/src/controllers/scheduleController.js` - Returns conflicts in proposal response
- `backend/src/api/calendar/oauth.js` - Added `/api/calendar/conflicts` endpoint
- `backend/src/config/database.js` - Fixed .env path
- `backend/src/config/env.js` - Fixed .env path
- `frontend/src/components/Scheduling/ScheduleProposal.jsx` - Real-time conflict checking
- `frontend/src/components/WeView/ActivityDetail.jsx` - Added schedule button
- `frontend/src/pages/WeViewPage.jsx` - Schedule modal integration
- `frontend/vite.config.js` - Tailscale support
- `.env` - Added DB_* vars for backend
- `ecosystem.config.cjs` - PM2 config (new file)
- `tandem.sh` - Helper script (new file)

## Next Steps for Continuation

### Phase 3 Complete! ✅
All Phase 3 objectives achieved:
- ✅ Conflict detection endpoint
- ✅ Frontend conflict warning UI
- ✅ Event update on activity completion
- ✅ Full schedule proposal flow in frontend

### Ready for Phase 4: Auto-Completion & Lifecycle
- Auto-complete logic already exists (`autoCompleteSchedules()` runs every 60 seconds)
- Calendar events now update with ✅ on completion
- Potential additions:
  - Grace period before auto-complete?
  - Notifications before auto-complete?
  - Manual "mark as done" button?

### Then Continue With:
- **Phase 5:** Notification System (push notifications)
- **Phase 6:** Export & Backup (data export/restore)
- **Phase 7:** Testing & PWA (comprehensive tests, offline support)

## Access Points

- Frontend: http://localhost:3000 (or via Tailscale: http://home-server.tail7ea870.ts.net:3000)
- Backend: http://localhost:5000
- Database: postgres://tandem:tandem_secret_2024@localhost:5432/tandem_db

## Commands Reference

```bash
# PM2 Management (recommended)
./tandem.sh start     # Start all services
./tandem.sh stop      # Stop all services
./tandem.sh restart   # Restart backend + frontend
./tandem.sh logs      # View all logs (Ctrl+C to exit)
./tandem.sh status    # Check process status
./tandem.sh backend   # Backend logs only
./tandem.sh frontend  # Frontend logs only

# Manual (if needed)
docker-compose up -d                    # Database only
pm2 start ecosystem.config.cjs          # Backend + Frontend
pm2 logs                                # View logs
pm2 restart all                         # Restart all
pm2 stop all                            # Stop all

# Database
cd backend && npm run migrate           # Run migrations
psql postgres://tandem:tandem_secret_2024@localhost:5432/tandem_db  # Access DB
```
