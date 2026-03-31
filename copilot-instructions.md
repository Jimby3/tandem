<!-- GSD:project-start source:PROJECT.md -->
## Project

**Tandem**

Tandem is a mobile-first PWA that helps couples remove friction from planning time together. It solves the "What do you want to do?" problem by letting you filter activities by mood/effort, quickly agree on something in the moment via "Right Now" mode, and keep track of what you've done. Self-hosted on a home server with real-time sync.

**Core Value:** Quickly agree on activities to do together without the "what do you want to do?" loop that kills spontaneity.

### Constraints

- **Deployment**: Self-hosted only — No cloud, no app stores, no external hosting
- **Tech Stack**: Node.js/Express + React/Redux + PostgreSQL + Socket.io — Already built on this
- **Users**: Two people only — No multi-account, no sharing, no social features
- **Timeline**: No hard deadline — Quality over speed
- **Calendar**: Google Calendar API required — Smarttasks mentioned in spec but Google Calendar is primary
- **Auth**: PIN-based only — No OAuth, no email/password complexity
<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->
## Technology Stack

## Languages
- JavaScript - Backend (Node.js) and Frontend (React)
- JSX - React components in frontend
## Runtime
- Node.js 22.x - Required minimum (`"engines": {"node": ">=22"}`)
- npm - Used for both backend and frontend
- Lockfiles: `package-lock.json` present in both `backend/` and `frontend/`
## Frameworks
- Express.js 4.19.2 - Backend HTTP server (`/home/jimby/tandem/backend/src/app.js`)
- React 18.3.1 - Frontend UI library
- Vite 6.1.0 - Frontend build tool and dev server (`/home/jimby/tandem/frontend/vite.config.js`)
- Redux 5.0.1 - Frontend state management
- Redux Toolkit 2.5.1 - Simplified Redux patterns (`/home/jimby/tandem/frontend/src/store/slices/`)
- React Router DOM 6.28.2 - Frontend client-side routing
- Socket.io 4.8.1 - WebSocket communication for real-time updates
- Jest 29.7.0 - Backend unit and integration testing (`backend/package.json`)
- Vitest 3.0.5 - Frontend testing
- Supertest 7.0.0 - HTTP assertion library for backend tests
- Tailwind CSS 3.4.17 - Utility-first CSS framework
- PostCSS 8.5.8 - CSS processor
- Autoprefixer 10.4.27 - Automatic vendor prefixes
- Vite 6.1.0 - Module bundler and dev server (`/home/jimby/tandem/frontend/vite.config.js`)
- Nodemon 3.1.9 - Automatic restart on file changes (dev only)
## Key Dependencies
- Express 4.19.2 - Core backend framework
- React 18.3.1 - Core frontend framework
- Socket.io 4.8.1 - Real-time communication (bi-directional)
- Axios 1.7.9 - HTTP client for frontend API calls (`/home/jimby/tandem/frontend/src/services/api.js`)
- PostgreSQL (pg) 8.13.3 - SQL database client
- jsonwebtoken 9.0.2 - JWT token creation and verification
- bcryptjs 2.4.3 - Password hashing for PIN authentication
- googleapis 171.4.0 - Google Calendar API client (`/home/jimby/tandem/backend/src/services/calendarService.js`)
- cors 2.8.5 - CORS middleware for Express
- body-parser 1.20.3 - JSON/URL-encoded body parsing
- dotenv 16.4.7 - Environment variable loading
- classnames 2.5.1 - Dynamic CSS class generation for React
## Configuration
- `.env` file for configuration (exists at `/home/jimby/tandem/.env`)
- `.env.example` as template at `/home/jimby/tandem/.env.example`
- Environment variables use `process.env` in Node.js
- Frontend uses `import.meta.env.VITE_*` pattern for Vite (only variables prefixed `VITE_` are exposed to browser)
# Database
# or: POSTGRES_USER, POSTGRES_PASSWORD, DB_HOST, DB_PORT, DB_NAME
# Backend
# Google Calendar OAuth
# Frontend
- Vite configuration: `/home/jimby/tandem/frontend/vite.config.js`
- Jest configuration: In `backend/package.json` (inline config)
## Platform Requirements
- Node.js 22.x or higher
- npm (comes with Node.js)
- Docker and Docker Compose (for containerized development)
- Docker container stack
- PostgreSQL 14+ (via Docker image `postgres:14-alpine`)
- Node.js 22-alpine runtime (in Docker)
- Docker Compose orchestration (see `/home/jimby/tandem/docker-compose.yml`)
- Three services: PostgreSQL, Express backend, Vite frontend
- Networking: Docker bridge network `tandem_net`
- Volume: Named PostgreSQL data volume `tandem_pgdata`
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

## Naming Patterns
- **Backend services:** camelCase with "Service" suffix: `activityService.js`, `scheduleService.js`, `tinderService.js` (location: `src/services/`)
- **Backend controllers:** camelCase with "Controller" suffix: `authController.js`, `activityController.js` (location: `src/controllers/`)
- **Backend routes:** plural lowercase: `auth.js`, `activities.js`, `schedule.js` (location: `src/routes/`)
- **Frontend components:** PascalCase with `.jsx` extension: `SessionLobby.jsx`, `LoginForm.jsx`, `TournamentView.jsx` (location: `src/components/`)
- **Frontend hooks:** camelCase with `use` prefix and `.js` extension: `useSocket.js`, `useTags.js` (location: `src/hooks/`)
- **Frontend Redux slices:** camelCase with "Slice" suffix: `authSlice.js`, `activitiesSlice.js`, `tinderSlice.js` (location: `src/store/slices/`)
- **Test files:** Match source file name with `.test.js` suffix: `activities.test.js`, `schedule.test.js`, `tinder.test.js` (location: `backend/tests/`)
- camelCase throughout
- Backend service functions are exported: `export async function createActivity(...)`
- Backend controller functions are async and exported: `export async function register(req, res, next)`
- Frontend hooks use `use` prefix: `export function useTags()` or `export default function useSocket(...)`
- Redux thunks use PascalCase action type names: `createAsyncThunk('activities/create', ...)`
- camelCase for local variables: `userName`, `activityId`, `tinderSession`
- Underscore_separated for database column references: `created_by_user_id`, `effort_level`, `location_type`
- UPPERCASE for constants: `SALT_ROUNDS`, `MIN_PIN_LENGTH`, `EFFORT_LEVELS`
- Descriptive names for state: `loading`, `error`, `token`, `userId`
- No TypeScript in use; JSDoc comments for type hints where needed
- JSDoc parameter types use pattern: `@param {import('pg').PoolClient} client`
- State slices follow Redux naming: action creators lowercase (`logout`, `clearAuthError`), exported reducer default
## Code Style
- No formal linter detected (no `.eslintrc`, `.prettierrc` in root)
- Consistent 2-space indentation observed throughout
- Arrow functions used consistently in modern code
- Template literals for string interpolation: `` `${variable}` ``
- Line length appears to follow ~80-100 character limit based on code samples
- Backend: ESLint mentioned in `package.json` devDependencies but no `.eslintrc` config found
- Frontend: No ESLint/Prettier config detected; Vite project defaults apply
- Note: `.eslintrc` comment observed in `src/middleware/auth.js` line 32: `// eslint-disable-next-line no-unused-vars`
- Comments use `// ──` pattern to mark section headers:
- Section comments improve readability in larger files like `src/services/activityService.js` and `src/hooks/useSocket.js`
## Import Organization
- Not explicitly configured; relative imports used throughout
- Vite config present but no alias configuration observed
## Error Handling
- Validation happens first; return early with error response:
- Try-catch blocks catch errors; pass to Express `next(err)` for centralized handler:
- Database transactions rollback on error:
- Location: `src/middleware/auth.js` - `errorHandler(err, req, res, next)`
- Logs all errors: `console.error('[errorHandler]', err)`
- Returns status code (from err.status, err.statusCode, or defaults to 500) with error message
- All Redux async thunks use `rejectWithValue` for error handling:
- Error payload stored in Redux state for UI display: `state.error = action.payload`
- Backend service functions throw errors for caller to handle:
## Logging
- Request logging in `src/app.js`: `console.log(\`[req] ${req.method} ${req.url}\`)`
- Error logging in middleware: `console.error('[errorHandler]', err)`
- Prefix format: `[context]` indicates subsystem: `[req]`, `[errorHandler]`
- Backend console output used for development; no production log aggregation detected
## Comments
- JSDoc comments for public functions with parameter/return types:
- Database operations documented with JSDoc including parameter types:
- API endpoint documentation in controllers:
- Section headers for large files: `// ── Activity events ──────────────────────────────────────────────────────`
- JSDoc type hints for complex parameters (especially when using pg library):
## Function Design
- Service functions 30-100+ lines (handle complex database operations with transactions)
- Controller functions 20-50 lines (handle request validation and delegation)
- Middleware functions 10-30 lines
- React component functions can be 50-150+ lines (include JSX rendering)
- Backend controllers: `(req, res, next)` pattern (Express standard)
- Backend services: explicit parameters for data, rarely use request objects directly
- Frontend components: Props destructuring preferred: `function SessionLobby() { const { session, loading } = useSelector(...) }`
- Async operations pass `{ rejectWithValue }` from thunk dispatch to Redux
- Backend controllers return JSON via `res.json()` or `res.status().json()`
- Backend services return objects/arrays directly or throw errors
- Frontend thunks return payload or use `rejectWithValue(error)`
- React hooks return component JSX or arrays: `const [state, setState] = useState(...)`
- Utility functions return primitives or objects
## Module Design
- Backend services: Named exports for each function: `export async function createActivity(...)`
- Backend routes: Default export of Router: `export default router`
- Backend middleware: Named exports: `export function authenticateToken(...)`, `export function errorHandler(...)`
- Frontend slices: Named exports for actions, default export for reducer:
- Frontend components: Default export: `export default function LoginForm() { ... }`
- Frontend hooks: Default export: `export default function useSocket(token, userId) { ... }`
- Not observed; imports use direct paths: `import authRouter from './routes/auth.js'`
- No index.js re-exports pattern detected in `src/` directories
- Explicit over implicit; no dynamic requires observed
- Import paths use `.js` extension (ES modules)
- Circular dependencies avoided through layered structure:
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

## Pattern Overview
- Layered backend: Routes → Controllers → Services → Database
- Redux state management on frontend with async thunks
- Real-time bidirectional communication via Socket.io
- Shared JWT-based authentication
- PostgreSQL as single source of truth
## Layers
- Purpose: Persistent storage and complex data queries
- Location: `backend/src/db/` and `backend/src/config/database.js`
- Contains: PostgreSQL pool, migrations, seed scripts
- Depends on: Nothing (bottom layer)
- Used by: Service layer via `pool` singleton
- Purpose: Business logic and data manipulation
- Location: `backend/src/services/`
- Contains: Functions like `createActivity()`, `joinTinderSession()`, `getScheduledActivities()`
- Depends on: Database pool, external APIs (Google Calendar via `googleapis`)
- Used by: Controllers and cron jobs
- Purpose: HTTP request/response handling and validation
- Location: `backend/src/controllers/`
- Contains: Express request handlers that delegate to services
- Depends on: Service layer, request middleware
- Used by: Route layer
- Purpose: HTTP endpoint definition and method routing
- Location: `backend/src/routes/`
- Contains: Express Router setup with path definitions
- Depends on: Controller layer, authentication middleware
- Used by: Express app in `app.js`
- Purpose: Cross-cutting concerns (authentication, error handling)
- Location: `backend/src/middleware/`
- Contains: `authenticateToken` (JWT verification), `errorHandler` (global error catching)
- Depends on: JWT, Express
- Used by: All routes and app error handler
- Purpose: Client-side state management for UI sync
- Location: `frontend/src/store/slices/`
- Contains: Redux slices (activitiesSlice, authSlice, tinderSlice, etc.)
- Depends on: Frontend API service
- Used by: All pages and components via `useSelector`/`useDispatch`
- Purpose: UI rendering and user interaction
- Location: `frontend/src/components/` and `frontend/src/pages/`
- Contains: React components organized by feature (WeView, TinderMode, Scheduling, etc.)
- Depends on: Redux store, custom hooks, API service
- Used by: React Router in `App.jsx`
- Purpose: HTTP communication with backend
- Location: `frontend/src/services/api.js`
- Contains: Axios instance with JWT interceptor
- Depends on: Axios, localStorage for token
- Used by: Redux async thunks
- Purpose: Bi-directional event streaming for live updates
- Location: `backend/src/config/socketio.js` and `frontend/src/hooks/useSocket.js`
- Contains: Socket.io server setup and client hooks
- Depends on: Socket.io library
- Used by: Controllers (via `io.emit()`) and components (via reducer actions)
## Data Flow
- **Auth state** (`frontend/src/store/slices/authSlice.js`): Stores token, userId, username
- **Activities state** (`frontend/src/store/slices/activitiesSlice.js`): Array of activities + loading/error state
- **Tinder state** (`frontend/src/store/slices/tinderSlice.js`): Current session, activities, votes, round
- **Socket.io Event → Redux**: `useSocket()` hook dispatches Redux actions on each event type
## Key Abstractions
- Purpose: Core domain entity representing a "thing to do"
- Examples: `backend/src/services/activityService.js` (persistance), `frontend/src/store/slices/activitiesSlice.js` (state)
- Pattern: Created with title, description, tags, effort_level, location_type, distance_miles, duration_minutes, privacy
- Statuses: ReadyForScoring → Scored → Scheduled → Completed OR Archived
- Can be filtered by tags, location, effort, distance on creation
- Purpose: Pair-based tournament bracket for activity selection
- Examples: `backend/src/services/tinderService.js`, `frontend/src/store/slices/tinderSlice.js`
- Pattern: Created with filters, ~20 activities randomly selected, paired into brackets
- Supports two users voting simultaneously, advancing winners to next round
- Culminates in final pick and score entry
- Purpose: Calendar event representation for shared activities
- Examples: `backend/src/services/scheduleService.js`
- Pattern: Proposed by one user, confirmed by partner, synced to Google Calendar
- Statuses: Proposed → Confirmed → Completed OR Rejected
- Auto-completes after date passes (cron job every 60s via `app.js` setInterval)
- Purpose: Post-activity reflection entry
- Examples: `backend/src/services/scoreService.js`
- Pattern: Created after activity completion, rates satisfaction (1-10), stores notes
- Linked to activity, used for sorting "next activity to do" in schedule
- Purpose: Async workflow for deleting partner-shared activities
- Examples: `backend/src/services/deletionRequestService.js`
- Pattern: One user requests deletion, partner must approve or reject
- If approved, soft-deletes activity; if rejected, stays active
- Purpose: Flexible labeling system for activities
- Examples: `backend/src/services/tagService.js`
- Pattern: Has `is_predefined` flag; user can create custom tags on-the-fly
- Many-to-many relationship with activities via `activity_tags` junction table
## Entry Points
- Location: `backend/src/app.js`
- Triggers: `npm run dev` or `node src/app.js` or `npm test`
- Responsibilities:
- Location: `frontend/src/main.jsx`
- Triggers: `npm run dev` or `vite build` or `vite preview`
- Responsibilities:
- Location: `frontend/src/App.jsx`
- Triggers: On app mount
- Responsibilities:
## Error Handling
- Controllers wrap service calls in try-catch
- Catch block calls `next(err)` to pass to global error handler
- Error handler in `backend/src/middleware/auth.js` catches all errors:
- Services throw errors with optional `.status` or `.statusCode` property for custom HTTP codes
- Database errors (duplicate key, constraint violation) propagate up to error handler
- Redux thunks wrap api calls in try-catch
- Catch block: `return rejectWithValue(err.response?.data?.error || 'Failed to...')`
- Extra reducers set `state.error` on `.rejected` action
- Components check for error state and display Toast notification:
- API interceptor checks for 401/403 response → clears auth state → redirects to login via `ProtectedRoute`
## Cross-Cutting Concerns
- Backend: `console.log('[req]', ...)` for HTTP, `console.log('[cron]', ...)` for scheduled tasks, `console.error()` for errors
- Frontend: Minimal; only error states log via Redux devtools
- Backend: Input validation in controllers (type checks, required fields, length checks)
- Frontend: Minimal; relies on backend to reject invalid data
- Backend: JWT in Authorization header (`Bearer <token>`)
- Frontend: Token stored in localStorage by LoginForm
- All endpoints require token (enforced by `authenticateToken` middleware)
- Resources scoped to user: activities filtered by `created_by_user_id`, schedules filtered by both users
- No role-based access control (single user type)
<!-- GSD:architecture-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
