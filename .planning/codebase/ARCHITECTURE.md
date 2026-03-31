# Architecture

**Analysis Date:** 2024-03-31

## Pattern Overview

**Overall:** Monorepo with decoupled frontend and backend using MVC + Redux pattern

**Key Characteristics:**
- Layered backend: Routes → Controllers → Services → Database
- Redux state management on frontend with async thunks
- Real-time bidirectional communication via Socket.io
- Shared JWT-based authentication
- PostgreSQL as single source of truth

## Layers

**Database Layer:**
- Purpose: Persistent storage and complex data queries
- Location: `backend/src/db/` and `backend/src/config/database.js`
- Contains: PostgreSQL pool, migrations, seed scripts
- Depends on: Nothing (bottom layer)
- Used by: Service layer via `pool` singleton

**Service Layer:**
- Purpose: Business logic and data manipulation
- Location: `backend/src/services/`
- Contains: Functions like `createActivity()`, `joinTinderSession()`, `getScheduledActivities()`
- Depends on: Database pool, external APIs (Google Calendar via `googleapis`)
- Used by: Controllers and cron jobs

**Controller Layer:**
- Purpose: HTTP request/response handling and validation
- Location: `backend/src/controllers/`
- Contains: Express request handlers that delegate to services
- Depends on: Service layer, request middleware
- Used by: Route layer

**Route Layer:**
- Purpose: HTTP endpoint definition and method routing
- Location: `backend/src/routes/`
- Contains: Express Router setup with path definitions
- Depends on: Controller layer, authentication middleware
- Used by: Express app in `app.js`

**Middleware Layer:**
- Purpose: Cross-cutting concerns (authentication, error handling)
- Location: `backend/src/middleware/`
- Contains: `authenticateToken` (JWT verification), `errorHandler` (global error catching)
- Depends on: JWT, Express
- Used by: All routes and app error handler

**Frontend State Layer (Redux):**
- Purpose: Client-side state management for UI sync
- Location: `frontend/src/store/slices/`
- Contains: Redux slices (activitiesSlice, authSlice, tinderSlice, etc.)
- Depends on: Frontend API service
- Used by: All pages and components via `useSelector`/`useDispatch`

**Frontend Component Layer:**
- Purpose: UI rendering and user interaction
- Location: `frontend/src/components/` and `frontend/src/pages/`
- Contains: React components organized by feature (WeView, TinderMode, Scheduling, etc.)
- Depends on: Redux store, custom hooks, API service
- Used by: React Router in `App.jsx`

**API Client Layer:**
- Purpose: HTTP communication with backend
- Location: `frontend/src/services/api.js`
- Contains: Axios instance with JWT interceptor
- Depends on: Axios, localStorage for token
- Used by: Redux async thunks

**Real-time Communication Layer:**
- Purpose: Bi-directional event streaming for live updates
- Location: `backend/src/config/socketio.js` and `frontend/src/hooks/useSocket.js`
- Contains: Socket.io server setup and client hooks
- Depends on: Socket.io library
- Used by: Controllers (via `io.emit()`) and components (via reducer actions)

## Data Flow

**Activity Creation Flow:**

1. User fills ActivityForm in `frontend/src/components/WeView/ActivityForm.jsx`
2. Dispatches `createActivity()` async thunk from `frontend/src/store/slices/activitiesSlice.js`
3. Thunk calls `api.post('/activities', activity)` via `frontend/src/services/api.js`
4. Request intercepted and token appended to Authorization header
5. Backend `POST /activities` received by `backend/src/routes/activities.js`
6. Route handler calls controller `create()` from `backend/src/controllers/activityController.js`
7. Controller validates and calls `createActivity()` service from `backend/src/services/activityService.js`
8. Service handles tag resolution (upsert tags, fetch tag IDs), inserts activity to PostgreSQL
9. Service returns activity with tags array
10. Controller broadcasts via `broadcastToAll()` which emits Socket.io event to all connected clients
11. Response sent back with HTTP 201 + activity JSON
12. Redux thunk receives data and updates `state.activities.items`
13. Frontend components subscribed via `useSelector` re-render with new activity
14. Socket.io event also updates other clients in real-time via `socket.on('activityCreated')`

**Tinder Session Tournament Flow (Complex):**

1. User initiates tournament in `TinderPage` → dispatches `tinderSlice` async thunk
2. API call to `POST /tinder` creates session with activity filters
3. `createSession()` service builds parameterized SQL to find ~20 matching activities
4. Service inserts session and session_activities entries in single transaction
5. Returns session with activities array to frontend
6. Frontend renders `TournamentView` showing paired matchups
7. User swipes (votes) on activity pairs
8. `POST /tinder/:sessionId/vote` called with vote data
9. Controller calls `voteTournament()` service which updates votes in database
10. Service broadcasts via Socket.io: `socketTournamentVote` event
11. Other clients (if pair-matching) receive update and can see opponent's progress
12. When all matchups complete, user presses "done"
13. `PATCH /tinder/:sessionId/done` triggers tournament advancement (losers drop out)
14. Service calculates next round matchups in memory (sorts by vote count)
15. When both users done, `POST /tinder/:sessionId/complete` finalizes winner
16. Broadcasts `socketTournamentComplete` to finalize both clients

**State Management:**

- **Auth state** (`frontend/src/store/slices/authSlice.js`): Stores token, userId, username
  - Persisted to localStorage by LoginForm component
  - Auto-cleared on 401/403 responses
- **Activities state** (`frontend/src/store/slices/activitiesSlice.js`): Array of activities + loading/error state
  - Hydrated on page mount via `fetchActivities()` dispatch
  - Updated via Socket.io events from other clients
  - Supports local filtering (no backend re-query)
- **Tinder state** (`frontend/src/store/slices/tinderSlice.js`): Current session, activities, votes, round
  - Complex nested structure tracking tournament brackets and progress
  - Updated via both thunk responses and Socket.io events
- **Socket.io Event → Redux**: `useSocket()` hook dispatches Redux actions on each event type
  - Event `activityCreated` → dispatch `createActivity()` reducer
  - Event `socketVoteCast` → dispatch `socketVoteCast()` reducer
  - Event `schedulesAutoCompleted` → dispatch notification

## Key Abstractions

**Activity:**
- Purpose: Core domain entity representing a "thing to do"
- Examples: `backend/src/services/activityService.js` (persistance), `frontend/src/store/slices/activitiesSlice.js` (state)
- Pattern: Created with title, description, tags, effort_level, location_type, distance_miles, duration_minutes, privacy
- Statuses: ReadyForScoring → Scored → Scheduled → Completed OR Archived
- Can be filtered by tags, location, effort, distance on creation

**Tinder Session:**
- Purpose: Pair-based tournament bracket for activity selection
- Examples: `backend/src/services/tinderService.js`, `frontend/src/store/slices/tinderSlice.js`
- Pattern: Created with filters, ~20 activities randomly selected, paired into brackets
- Supports two users voting simultaneously, advancing winners to next round
- Culminates in final pick and score entry

**Schedule:**
- Purpose: Calendar event representation for shared activities
- Examples: `backend/src/services/scheduleService.js`
- Pattern: Proposed by one user, confirmed by partner, synced to Google Calendar
- Statuses: Proposed → Confirmed → Completed OR Rejected
- Auto-completes after date passes (cron job every 60s via `app.js` setInterval)

**Score:**
- Purpose: Post-activity reflection entry
- Examples: `backend/src/services/scoreService.js`
- Pattern: Created after activity completion, rates satisfaction (1-10), stores notes
- Linked to activity, used for sorting "next activity to do" in schedule

**Deletion Request:**
- Purpose: Async workflow for deleting partner-shared activities
- Examples: `backend/src/services/deletionRequestService.js`
- Pattern: One user requests deletion, partner must approve or reject
- If approved, soft-deletes activity; if rejected, stays active

**Tag:**
- Purpose: Flexible labeling system for activities
- Examples: `backend/src/services/tagService.js`
- Pattern: Has `is_predefined` flag; user can create custom tags on-the-fly
- Many-to-many relationship with activities via `activity_tags` junction table

## Entry Points

**Backend:**
- Location: `backend/src/app.js`
- Triggers: `npm run dev` or `node src/app.js` or `npm test`
- Responsibilities:
  1. Initialize Express app with CORS and body-parser middleware
  2. Create HTTP server and initialize Socket.io
  3. Register all route handlers at prefixes (/auth, /activities, /tinder, etc.)
  4. Attach global error handler
  5. Start listening on PORT from `config.port`
  6. Launch cron job for auto-completing schedules every 60 seconds

**Frontend:**
- Location: `frontend/src/main.jsx`
- Triggers: `npm run dev` or `vite build` or `vite preview`
- Responsibilities:
  1. Initialize ReactDOM root
  2. Wrap app with Redux Provider (store from `store/store.js`)
  3. Wrap app with BrowserRouter (react-router-dom)
  4. Register service worker for offline support
  5. Render `App` component

**Frontend Router:**
- Location: `frontend/src/App.jsx`
- Triggers: On app mount
- Responsibilities:
  1. Define all route patterns (/, /login, /history, /tinder, /remember, /requests, /settings)
  2. Wrap protected routes with `ProtectedRoute` component (checks token from auth state)
  3. Initialize Socket.io connection via `useSocket()` hook when user has token + userId
  4. Render Navigation sidebar and Toast notifications

## Error Handling

**Strategy:** Try-catch in controllers, delegate to middleware, return standardized JSON errors

**Patterns:**

**Backend:**
- Controllers wrap service calls in try-catch
- Catch block calls `next(err)` to pass to global error handler
- Error handler in `backend/src/middleware/auth.js` catches all errors:
  ```javascript
  export function errorHandler(err, req, res, next) {
    const status = err.status || err.statusCode || 500;
    const message = err.message || 'An unexpected error occurred';
    res.status(status).json({ error: message });
  }
  ```
- Services throw errors with optional `.status` or `.statusCode` property for custom HTTP codes
- Database errors (duplicate key, constraint violation) propagate up to error handler

**Frontend:**
- Redux thunks wrap api calls in try-catch
- Catch block: `return rejectWithValue(err.response?.data?.error || 'Failed to...')`
- Extra reducers set `state.error` on `.rejected` action
- Components check for error state and display Toast notification:
  ```javascript
  dispatch(addNotification({ type: 'error', message: errorText }));
  ```
- API interceptor checks for 401/403 response → clears auth state → redirects to login via `ProtectedRoute`

## Cross-Cutting Concerns

**Logging:** Console-based
- Backend: `console.log('[req]', ...)` for HTTP, `console.log('[cron]', ...)` for scheduled tasks, `console.error()` for errors
- Frontend: Minimal; only error states log via Redux devtools

**Validation:**
- Backend: Input validation in controllers (type checks, required fields, length checks)
  - Example: `if (!username || typeof username !== 'string' || username.trim() === '')` in register
  - Enforced before service calls
- Frontend: Minimal; relies on backend to reject invalid data
  - Form components may validate before submit (e.g., pin length in LoginForm)

**Authentication:**
- Backend: JWT in Authorization header (`Bearer <token>`)
  - Generated on login/register in `authController.js` via `signToken()`
  - Verified by `authenticateToken` middleware before protected routes
  - Token payload: `{ id: userId, username }`
  - Secret from `config.jwt.secret` env var
- Frontend: Token stored in localStorage by LoginForm
  - Injected by axios interceptor in `api.js`
  - Checked in Redux `authSlice` and `App.jsx` ProtectedRoute

**Authorization:**
- All endpoints require token (enforced by `authenticateToken` middleware)
- Resources scoped to user: activities filtered by `created_by_user_id`, schedules filtered by both users
- No role-based access control (single user type)

---

*Architecture analysis: 2024-03-31*
