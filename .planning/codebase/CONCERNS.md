# Codebase Concerns

**Analysis Date:** 2024-12-20

## Tech Debt

**Large Service Files with Multiple Responsibilities:**
- Issue: `tinderService.js` (568 lines), `activityService.js` (416 lines), and `scheduleService.js` (348 lines) contain substantial business logic without clear separation of concerns. Each file mixes session management, voting logic, state transitions, and database operations.
- Files: `backend/src/services/tinderService.js`, `backend/src/services/activityService.js`, `backend/src/services/scheduleService.js`
- Impact: Difficult to test individual features, risk of cascading changes when modifying related functionality, high cognitive load for maintainers
- Fix approach: Extract tournament state management into separate service, break activity operations into smaller domain-focused functions, consider splitting each service by domain (e.g., `tinderSessionService.js`, `tinderTournamentService.js`)

**Direct Console Logging Instead of Structured Logging:**
- Issue: 19 instances of `console.log()`, `console.error()`, and `console.warn()` scattered throughout backend code with no central logging framework
- Files: `backend/src/app.js`, `backend/src/db/migrate.js`, `backend/src/middleware/auth.js`, all service files
- Impact: Difficult to configure log levels, no timestamps, cannot redirect logs to monitoring systems, poor searchability in production
- Fix approach: Implement a logging module using Winston or similar, centralize log configuration, replace all console calls with logger calls

**Weak Type Annotations in JSDoc:**
- Issue: Generic return types like `{object}`, `{object|null}`, sparse parameter documentation
- Files: `backend/src/services/activityService.js:55`, `backend/src/services/scoreService.js:144`
- Impact: Loss of type safety benefits, IDE autocomplete is limited, harder to catch bugs at development time
- Fix approach: Consider migrating to TypeScript or use more specific JSDoc types (e.g., `{ActivityRow}`, define interfaces in jsdoc comments)

**No Input Validation on Most Routes:**
- Issue: Controllers accept `req.body` and `req.params` directly with minimal validation. Only score and ID params have dedicated validators
- Files: `backend/src/controllers/` most endpoints, only `backend/src/middleware/validation.js` has partial coverage
- Impact: Malformed requests can cause cryptic database errors instead of clear validation messages, no protection against type coercion bugs
- Fix approach: Apply validation middleware factory to all routes requiring specific field shapes, use schema validation library (e.g., Joi or Zod)

**No Error Recovery for Long-Running Cron Job:**
- Issue: Auto-complete schedules cron runs every 60 seconds with only try/catch that logs and continues. No retry, backoff, or alerting mechanism
- Files: `backend/src/app.js:76-86`
- Impact: If auto-complete fails repeatedly (DB issues, service restart), activities won't auto-complete and no one will know
- Fix approach: Implement exponential backoff, maintain error counter with alerts if threshold exceeded, or use job queue (e.g., Bull)

**Untyped State Management in Frontend Redux:**
- Issue: Redux slices lack type definitions or proper payload typing. Actions and selectors have no type safety
- Files: `frontend/src/store/slices/tinderSlice.js` (252 lines), `frontend/src/store/slices/authSlice.js`, `frontend/src/store/slices/activitiesSlice.js`
- Impact: Runtime errors from typos in action names, no IDE hints for selectors, brittle reducers when refactoring
- Fix approach: Migrate to TypeScript with Redux Toolkit typed setup, or implement runtime validation with io-ts/Zod

**localStorage Direct Usage Without Error Handling:**
- Issue: 15+ uses of `localStorage.getItem/setItem/removeItem` without try/catch for quota exceeded or blocked storage access
- Files: `frontend/src/store/slices/authSlice.js:32-100`
- Impact: Private browsing mode will throw, quota exceeded (rare but possible) will crash app, no graceful fallback
- Fix approach: Wrap localStorage in utility with try/catch and fallback to in-memory state, handle `QuotaExceededError`

---

## Known Bugs

**Tournament State Corruption on Split Votes:**
- Symptoms: When users vote for different activities in tournament, the state resets for re-voting but no UI feedback indicates re-vote requirement
- Files: `backend/src/services/tinderService.js:500-520` (split vote logic)
- Trigger: Start tournament with even number of finalists, user1 votes for activity A, user2 votes for activity B
- Workaround: Refresh page to see updated state, but state mutation in memory may differ from database

**Missing Error Status Codes in Some Controllers:**
- Symptoms: Validation failures or authorization issues return generic 500 instead of 400/403
- Files: `backend/src/controllers/activityController.js` (create/update endpoints missing validation), `backend/src/controllers/scheduleController.js`
- Trigger: Submit activity with missing required fields, receive 500 error in response
- Workaround: Check browser console for database error message

**Empty Activity List When No Matching Filters:**
- Symptoms: Filtering activities by tags with no matches returns empty array with no indication of why
- Files: `backend/src/services/activityService.js:147-185` (listActivities with filter), `frontend/src/pages/WeViewPage.jsx`
- Trigger: Apply tag filter that no activities have
- Workaround: Clear filters to see unfiltered list

---

## Security Considerations

**JWT Secret Stored in Environment Variable Only:**
- Risk: No rotation mechanism, if leaked, attacker gains full auth bypass
- Files: `backend/src/middleware/auth.js:8-11`, `backend/src/config/env.js`
- Current mitigation: Secret in `.env` file, not committed
- Recommendations: 
  - Implement JWT rotation/expiration strategy
  - Add refresh token mechanism with shorter-lived access tokens
  - Log auth events for anomaly detection

**No SQL Injection Protection Beyond Parameterized Queries:**
- Risk: Parameterized queries are used correctly but no additional validation on complex filters
- Files: `backend/src/services/tinderService.js:26-56` (dynamic filter building), `backend/src/services/activityService.js:150-185`
- Current mitigation: Parameterized queries prevent injection
- Recommendations: 
  - Validate filter values against allowed enum values before query
  - Use SQL query builder library to prevent query manipulation

**No CORS Restriction in Development:**
- Risk: `app.use(cors())` with no origin whitelist allows any origin to access API
- Files: `backend/src/app.js:25`
- Current mitigation: Only in development, production needs configuration
- Recommendations: 
  - Add `.env` variable for allowed origins
  - Restrict to specific frontend domain in production

**No Rate Limiting on Authentication Endpoints:**
- Risk: Brute force attacks on login endpoint possible with no throttling
- Files: `backend/src/controllers/authController.js` (login, signup endpoints)
- Current mitigation: None
- Recommendations: 
  - Add rate limit middleware using express-rate-limit
  - Apply stricter limits to /auth routes

**Sensitive Data in Error Messages:**
- Risk: Database error messages may leak schema or data structure information
- Files: `backend/src/middleware/auth.js:35-37` (errorHandler logs full error)
- Current mitigation: Console.error in backend only, not sent to client
- Recommendations: 
  - Sanitize error messages before sending to client
  - Log full errors server-side, return generic message to client

---

## Performance Bottlenecks

**N+1 Query Pattern in Activity Listing:**
- Problem: Activities fetched, then tags loaded separately per activity with multiple joins
- Files: `backend/src/services/activityService.js:147-190` (listActivities uses LEFT JOIN for tags aggregation but could be optimized)
- Cause: Activity queries run first, then tag aggregation requires additional query work per activity
- Improvement path: Use single query with tag aggregation (already mostly done), verify no additional queries in service layer

**Tinder Session Activities Loaded Inefficiently:**
- Problem: `getSession()` fetches session, then loads all session_activities one-by-one
- Files: `backend/src/services/tinderService.js:195-235` (getSession builds activity array)
- Cause: Individual activity joins in loop instead of batch fetch
- Improvement path: Single query with LEFT JOIN to fetch all activities and their votes in one query, build object map

**Frontend State Update Triggers Unnecessary Re-renders:**
- Problem: Redux slices modify state directly with Immer (good) but components subscribing to entire store slice re-render on any change
- Files: `frontend/src/pages/TinderPage.jsx:91`, `frontend/src/components/TinderMode/TournamentView.jsx`, `frontend/src/pages/WeViewPage.jsx`
- Cause: Using `useSelector(state => state.tinderSlice)` selects entire slice, any action triggers re-render
- Improvement path: Use selective `useSelector` with specific selector functions, memoize components with `React.memo`

**Socket.io Event Listeners Added Every Render:**
- Problem: `useSocket()` hook creates new socket.on listeners without cleanup in effect dependency array
- Files: `frontend/src/hooks/useSocket.js:54-130` (socket listeners registered without proper cleanup)
- Cause: No dependency array or missing cleanup function
- Improvement path: Move socket listener setup outside useEffect, or use proper cleanup with event emitter pattern

**ActivityForm Component Too Complex for Single Render:**
- Problem: Component re-renders entire form (288 lines) on every keystroke in input fields
- Files: `frontend/src/components/WeView/ActivityForm.jsx` (single state object updated on each field change)
- Cause: Single `form` state object, `handleChange` updates it and triggers re-render
- Improvement path: Split into smaller controlled components or use `useCallback` with child memoization

---

## Fragile Areas

**Tournament State Machine Logic:**
- Files: `backend/src/services/tinderService.js:465-540` (castTournamentVote)
- Why fragile: Complex state transitions with vote tracking, split vote reset, winner advancement. Multiple conditions (bothVoted, split, advanced) that must align correctly. Tournament state stored as JSON in database, no validation on deserialization
- Safe modification: Add tests for every transition (no split, split then advance, queue empty, single finalist). Never modify state without corresponding test. Consider state machine library (xstate) for clarity
- Test coverage: Only basic tournament tests in `backend/tests/tinder.test.js:44-70`, no edge cases for split votes or queue transitions

**Database Migrations Without Rollback:**
- Files: `backend/src/db/migrate.js:41-90`
- Why fragile: Forward-only migrations, no down migrations. Manual SQL files. If migration fails mid-way (e.g., power loss), state becomes inconsistent
- Safe modification: Add rollback SQL files, implement transactional migrate/rollback pair
- Test coverage: Migrations not tested, only spot-checked manually

**Activity Privacy and Permissions Logic:**
- Files: `backend/src/services/activityService.js:237-320` (updateActivity), `backend/src/services/activityService.js:368-410` (deleteActivity)
- Why fragile: Shared activities can be edited by any user, no audit trail. Privacy changes not validated against existing scores/sessions
- Safe modification: Add permission tests for every operation, prevent privacy downgrade if activity scored, log permission changes
- Test coverage: No permission tests in `backend/tests/activities.test.js`

**Frontend Socket.io Connection Management:**
- Files: `frontend/src/hooks/useSocket.js:28-177` (entire hook)
- Why fragile: Socket connects/disconnects on auth changes, but no guarantee of order. Multiple dispatches to Redux while socket connecting. Race conditions possible
- Safe modification: Add socket connection state tracking, queue Redux actions until connected, add timeout for connection
- Test coverage: No socket tests, only integration tests for routes

---

## Scaling Limits

**In-Memory Activity State in Frontend:**
- Current capacity: ~1000 activities before Redux state balloon
- Limit: Browser memory limit, Redux DevTools lag, large serialization overhead
- Scaling path: Implement pagination in ListActivities view, fetch only page of activities from API, lazy-load scores on demand

**Tinder Session with Many Activities:**
- Current capacity: Hard limit of 20 activities per session (set in tinderService.js:72)
- Limit: Tournament grows exponentially - 20 activities = 10 first matchups, then 5, then 2-3, then 1 winner. No time limit on tournament progress
- Scaling path: Add timeout for session completion, implement batch filtering for very large activity pools, add session size limit enforcement

**Socket.io Broadcasting to All Users:**
- Current capacity: Single Node.js server, broadcasts to all connected clients on every session event
- Limit: 100+ concurrent users will cause lag in broadcasts
- Scaling path: Use Socket.io namespace/room isolation by session, implement Redis adapter for multi-server scaling

**PostgreSQL Connection Pool:**
- Current capacity: Default pool (5-20 connections) shared across all requests and services
- Limit: High traffic spikes cause connection pool exhaustion
- Scaling path: Add pg pool size configuration, implement connection pooling with pgBouncer, monitor pool utilization

---

## Dependencies at Risk

**Google Calendar API (googleapis v171.4.0):**
- Risk: Major version 170+, API frequently changes, no deprecation policy in Tandem code
- Impact: Google API breaking changes could break schedule integration without warning
- Migration plan: Pin to stable minor version, add changelog monitoring, implement adapter pattern around googleapis calls

**Socket.io v4.8.1 with Websocket Transports:**
- Risk: Websocket implementation varies by browser, fallback to polling on some networks causes performance regression
- Impact: Long polling over cellular networks degrades user experience significantly
- Migration plan: Consider WebRTC data channels for P2P sync, or implement custom lightweight protocol

**Bcryptjs v2.4.3 (Deprecated):**
- Risk: Bcryptjs is pure JS implementation, much slower than native bcrypt. No active maintenance
- Impact: Auth operations slower than necessary, potential security improvements missed
- Migration plan: Migrate to native bcrypt-node or use built-in crypto.scrypt for Node 22+

---

## Missing Critical Features

**No Activity Search:**
- Problem: Users can only browse all activities or filter by category, no full-text search
- Blocks: Finding specific activity in large library is slow, users can't search by partial title
- Priority: Medium - blocks user efficiency at scale

**No Session Recovery for Dropped Connections:**
- Problem: If socket disconnects mid-vote, user must refresh and rejoin
- Blocks: Mobile users with poor connectivity have poor experience
- Priority: Medium - degrades mobile UX

**No Activity Draft/Save Feature:**
- Problem: Long ActivityForm with many fields - if browser crashes, all input lost
- Blocks: Complex activities can't be edited in multiple sessions
- Priority: Low - nice-to-have

**No Notification Persistence:**
- Problem: Notifications only exist while socket connected, users miss scores/proposals when offline
- Blocks: Async collaboration notifications unreliable
- Priority: Medium - breaks async workflow

---

## Test Coverage Gaps

**Frontend Components Lack Unit Tests:**
- What's not tested: React components (ActivityForm, TournamentView, SessionLobby, etc.), Redux slices, hooks
- Files: `frontend/src/components/**/*.jsx`, `frontend/src/store/slices/**/*.js`, `frontend/src/hooks/**/*.js`
- Risk: Component refactors break silently, Redux actions have no validation, hooks dependencies may be wrong
- Priority: High - 0% coverage of frontend logic

**Tournament Edge Cases Not Covered:**
- What's not tested: Split vote re-voting, single finalist path, no finalists path, tournament timeout
- Files: `backend/tests/tinder.test.js` (only basic happy path in lines 32-70)
- Risk: Tournament state corruption undetected, game logic bugs in production
- Priority: High - tournament is core feature

**Permission and Privacy Tests Missing:**
- What's not tested: Shared activity edit permissions, privacy boundary enforcement, cascade effects of privacy changes
- Files: `backend/tests/activities.test.js` (no permission tests)
- Risk: Data leakage, unauthorized edits, inconsistent state
- Priority: High - security-critical

**Database Constraint Validation:**
- What's not tested: Foreign key cascades, unique constraint behavior, migration rollback
- Files: No tests for database integrity
- Risk: Data corruption undetected until production
- Priority: Medium - schema stability

**Error Scenario Coverage:**
- What's not tested: API timeouts, database connection loss, malformed payloads, concurrent updates
- Files: All service tests focus on happy path
- Risk: Crashes in production under load or error conditions
- Priority: Medium - resilience

---

## Deployment & Operations Concerns

**No Health Check Endpoint Details:**
- Issue: `/health` endpoint just returns `{status: 'ok'}` with no database connectivity check
- Files: `backend/src/app.js:47-49`
- Impact: Docker healthcheck passes even if database is down, load balancers don't detect unhealthy instances
- Fix: Add database ping to health check, include version info

**No Graceful Shutdown:**
- Issue: Server shuts down immediately, active connections aborted
- Files: `backend/src/app.js` no shutdown handler
- Impact: Long-running requests (uploads, exports) interrupted, socket connections dropped without cleanup
- Fix: Add SIGTERM handler that gracefully closes connections with timeout

**No Request Timeout Configuration:**
- Issue: Long-running requests can hang indefinitely
- Files: `backend/src/app.js` uses default Express timeout
- Impact: Resource exhaustion under slow client scenarios, accumulated zombie connections
- Fix: Set timeout middleware, implement streaming for large responses

---

*Concerns audit: 2024-12-20*
