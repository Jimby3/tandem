# Codebase Structure

**Analysis Date:** 2024-03-31

## Directory Layout

```
tandem/
├── backend/                    # Node.js/Express REST API server
│   ├── src/
│   │   ├── app.js              # Entry point, Express setup, Socket.io init
│   │   ├── config/
│   │   │   ├── env.js           # Environment variable parsing
│   │   │   ├── database.js       # PostgreSQL pool singleton
│   │   │   └── socketio.js       # Socket.io server initialization
│   │   ├── controllers/         # HTTP request handlers
│   │   ├── routes/              # Express router definitions
│   │   ├── services/            # Business logic layer
│   │   ├── middleware/          # Express middleware (auth, error handling)
│   │   └── db/
│   │       ├── migrations/      # SQL migration files
│   │       ├── migrate.js        # Migration runner
│   │       └── seed.js           # Database seed script
│   ├── tests/                   # Jest test files
│   ├── package.json
│   ├── Dockerfile
│   └── .gitignore
│
├── frontend/                   # React/Vite SPA client
│   ├── src/
│   │   ├── main.jsx             # Entry point, ReactDOM + Provider + Router
│   │   ├── App.jsx              # Root component with route definitions
│   │   ├── components/          # React components by feature
│   │   │   ├── Auth/
│   │   │   ├── Common/
│   │   │   ├── Remember/
│   │   │   ├── Scheduling/
│   │   │   ├── Scoring/
│   │   │   ├── Settings/
│   │   │   ├── TinderMode/
│   │   │   ├── WeView/
│   │   │   └── ...
│   │   ├── pages/               # Page-level components (one per route)
│   │   ├── store/               # Redux configuration
│   │   │   ├── store.js          # configureStore setup
│   │   │   └── slices/           # Redux slices (one per domain)
│   │   ├── services/            # Utility services (API client)
│   │   ├── hooks/               # Custom React hooks
│   │   └── styles/              # Global CSS
│   ├── public/                  # Static assets
│   ├── dist/                    # Built output (generated, not committed)
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── index.html
│   ├── Dockerfile
│   └── .gitignore
│
├── docs/                        # Documentation and project specs
├── docker-compose.yml           # Local dev environment (PostgreSQL)
├── .env.example                 # Template for environment variables
└── .planning/                   # GSD planning and codebase analysis
    └── codebase/                # Architecture/structure analysis documents
```

## Directory Purposes

**backend/src/:**
- Purpose: All backend application code
- Contains: Node.js modules using ES6 imports
- Key files: `app.js` (entry), route handlers, business logic

**backend/src/config/:**
- Purpose: Configuration and initialization modules
- Contains: Environment variables, database connection, Socket.io setup
- Key files: `env.js` (dotenv loader), `database.js` (PostgreSQL pool), `socketio.js` (Socket.io init)

**backend/src/controllers/:**
- Purpose: HTTP request/response handlers for each domain
- Contains: 1 file per domain (authController.js, activityController.js, tinderController.js, etc.)
- Pattern: Each export is an async function matching a route (e.g., `create`, `list`, `getOne`, `update`)
- Key files: `activityController.js` (activities CRUD), `tinderController.js` (tournament logic), `authController.js` (register/login)

**backend/src/routes/:**
- Purpose: Express Router definitions mapping HTTP paths to controllers
- Contains: 1 file per domain (auth.js, activities.js, tinder.js, etc.)
- Pattern: Each file exports a Router instance with path + method + controller setup
- Key files: `activities.js` (CRUD routes), `tinder.js` (session/tournament routes), `auth.js` (register/login)

**backend/src/services/:**
- Purpose: Business logic layer with database queries and domain-specific functions
- Contains: 1 file per domain (activityService.js, tinderService.js, scoreService.js, etc.)
- Pattern: Exported functions like `createActivity(data, userId)`, `joinSession(sessionId, userId)`
- Key files: `activityService.js` (activity CRUD with tag resolution), `tinderService.js` (tournament logic with SQL), `scheduleService.js` (calendar integration)

**backend/src/middleware/:**
- Purpose: Express middleware for cross-cutting concerns
- Contains: `auth.js` (JWT verification + global error handler)
- Key files: `authenticateToken` (verify Bearer token), `errorHandler` (catch-all error handler)

**backend/src/db/:**
- Purpose: Database initialization and schema management
- Contains: Migration runner, seed script, migrations folder
- Key files: `migrate.js` (applies SQL migrations), `seed.js` (populates test data), `migrations/` (numbered .sql files)
- Generated: No; all files committed to git

**backend/tests/:**
- Purpose: Jest unit and integration tests
- Contains: .test.js files matching service/controller names
- Key files: Test files for auth, activities, schedules
- Pattern: Supertest for HTTP testing, mocked database via jest.mock()

**frontend/src/:**
- Purpose: All frontend application code
- Contains: React components, Redux slices, hooks, CSS

**frontend/src/components/:**
- Purpose: Reusable and feature-specific React components
- Contains: Organized by feature domain (Auth/, Scheduling/, TinderMode/, WeView/, etc.)
- Pattern: Each subdirectory groups related components
- Key files:
  - `Auth/LoginForm.jsx` (login UI)
  - `WeView/ActivityList.jsx`, `ActivityForm.jsx`, `ActivityDetail.jsx` (activity management)
  - `TinderMode/TournamentView.jsx`, `SwipeCard.jsx` (tinder tournament)
  - `Scheduling/CountdownWidget.jsx`, `ScheduleConfirmation.jsx` (schedule management)

**frontend/src/pages/:**
- Purpose: Page-level components, one per route
- Contains: One .jsx file per route (WeViewPage, TinderPage, SettingsPage, etc.)
- Pattern: Each page imports feature components, manages layout, handles page-level state
- Key files:
  - `WeViewPage.jsx` (home: activity list + filter)
  - `TinderPage.jsx` (tournament mode)
  - `RememberPage.jsx` (saved memories/notes)
  - `SettingsPage.jsx` (user preferences)

**frontend/src/store/:**
- Purpose: Redux configuration and state slices
- Contains: Redux store setup and domain-specific slices
- Key files:
  - `store.js` (configureStore with all reducers)
  - `slices/authSlice.js` (auth state + async thunks)
  - `slices/activitiesSlice.js` (activities list + CRUD thunks)
  - `slices/tinderSlice.js` (tournament state + complex updates)
  - `slices/scheduleSlice.js`, `rememberSlice.js`, `scoresSlice.js` (domain-specific state)

**frontend/src/hooks/:**
- Purpose: Custom React hooks for shared behavior
- Contains: Reusable logic extracted to hooks
- Key files:
  - `useSocket.js` (Socket.io connection + event listener dispatch)
  - `useTags.js` (tag management helper)

**frontend/src/services/:**
- Purpose: Utility services for API communication
- Contains: Axios configuration and HTTP helpers
- Key files: `api.js` (axios instance with JWT interceptor)

**frontend/src/styles/:**
- Purpose: Global CSS and Tailwind setup
- Contains: globals.css and any shared utility styles
- Key files: `globals.css` (global typography, colors)

**frontend/public/:**
- Purpose: Static files served as-is
- Contains: Favicons, manifest.json, service worker, images
- Generated: No; all files committed

**docker-compose.yml:**
- Purpose: Local development environment definition
- Contains: PostgreSQL service configuration
- Usage: `docker-compose up` to run local database

## Key File Locations

**Entry Points:**
- `backend/src/app.js`: Backend HTTP server, Socket.io, cron job setup
- `frontend/src/main.jsx`: React app bootstrap with Redux + Router providers
- `frontend/src/App.jsx`: Route definitions and auth guard

**Configuration:**
- `backend/src/config/env.js`: Environment variable loading and defaults
- `backend/src/config/database.js`: PostgreSQL pool setup
- `backend/src/config/socketio.js`: Socket.io server and user socket mapping
- `frontend/src/store/store.js`: Redux store with all slices
- `vite.config.js`: Frontend build configuration (Vite)
- `tailwind.config.js`: Tailwind CSS customization

**Core Logic:**
- `backend/src/services/activityService.js`: Activity CRUD, tag resolution, filtering
- `backend/src/services/tinderService.js`: Tournament logic, activity matching, voting
- `backend/src/services/scheduleService.js`: Schedule proposal/confirmation, Google Calendar sync
- `backend/src/services/scoreService.js`: Score entry and retrieval
- `frontend/src/store/slices/activitiesSlice.js`: Activity state + async thunks
- `frontend/src/store/slices/tinderSlice.js`: Tournament state + complex updates
- `frontend/src/hooks/useSocket.js`: Real-time event listener that dispatches Redux actions

**Testing:**
- `backend/tests/`: Jest test files for services/controllers
- `frontend` has no test files committed; Vitest configured but no tests yet
- Test config: `backend/package.json` jest config, `frontend/vitest.config.js`

## Naming Conventions

**Files:**

- **Controllers:** `<domain>Controller.js` (e.g., `activityController.js`, `tinderController.js`)
- **Services:** `<domain>Service.js` (e.g., `activityService.js`, `scheduleService.js`)
- **Routes:** `<domain>.js` (e.g., `activities.js`, `tinder.js`)
- **Pages:** `<FeatureName>Page.jsx` (e.g., `WeViewPage.jsx`, `TinderPage.jsx`)
- **Components:** `<ComponentName>.jsx` in feature folder (e.g., `ActivityList.jsx`, `SwipeCard.jsx`)
- **Redux Slices:** `<domain>Slice.js` (e.g., `activitiesSlice.js`, `tinderSlice.js`)
- **Hooks:** `use<Feature>.js` (e.g., `useSocket.js`, `useTags.js`)
- **Tests:** `<module>.test.js` matching source file name (e.g., `activityService.test.js`)

**Directories:**

- **Feature folders:** PascalCase (e.g., `WeView/`, `TinderMode/`, `Scheduling/`)
- **Utility folders:** lowercase (e.g., `config/`, `services/`, `hooks/`)
- **Plural for collections:** `components/`, `routes/`, `services/`, `store/slices/`

**Functions/Exports:**

- **Controllers:** Verbs like `create`, `list`, `getOne`, `update`, `remove`, `archive`, `unarchive`
- **Services:** Domain verbs like `createActivity`, `joinSession`, `voteTournament`, `autoCompleteSchedules`
- **Redux thunks:** `fetchActivities`, `createActivity`, `updateActivity` (describe HTTP operation)
- **Redux reducers:** `setFilter`, `clearFilters` (describe state mutation)

## Where to Add New Code

**New Feature (e.g., Reports):**

Backend:
1. Create `backend/src/controllers/reportController.js` with handler functions
2. Create `backend/src/routes/reports.js` with Router setup
3. Create `backend/src/services/reportService.js` with business logic
4. Register route in `backend/src/app.js`: `app.use('/reports', reportsRouter);`
5. Add migrations in `backend/src/db/migrations/` if new tables needed

Frontend:
1. Create `frontend/src/pages/ReportsPage.jsx` (or add route to existing page)
2. Create `frontend/src/components/Reports/` folder with feature components
3. Create `frontend/src/store/slices/reportsSlice.js` with Redux thunks for API calls
4. Add route in `frontend/src/App.jsx`: `<Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />`
5. Add menu item in `frontend/src/components/Common/Navigation.jsx`

**New Component (e.g., Modal):**

Frontend:
- Add to appropriate feature folder: `frontend/src/components/<Feature>/<ComponentName>.jsx`
- Import and use in consuming components
- If generic (used everywhere): add to `frontend/src/components/Common/`

**Utilities/Helpers:**

- Shared functions → `frontend/src/services/` or new util file
- Custom hooks → `frontend/src/hooks/<hookName>.js`
- Backend helpers → Add to `backend/src/services/` or create `utils.js`

## Special Directories

**backend/src/db/migrations/:**
- Purpose: SQL schema change tracking
- Generated: No; developer writes .sql files
- Committed: Yes; all migrations committed to git
- Pattern: Numbered files (001-create_users.sql, 002-create_activities.sql)
- Usage: `npm run migrate` applies all un-run migrations

**frontend/dist/:**
- Purpose: Built frontend output
- Generated: Yes; created by `npm run build`
- Committed: No; in .gitignore
- Usage: Run `npm run build` before deploying; `npm run preview` to test build

**frontend/node_modules/, backend/node_modules/:**
- Purpose: Installed dependencies
- Generated: Yes; created by `npm install`
- Committed: No; in .gitignore
- Lockfiles committed: Yes; `package-lock.json` in both

**docs/:**
- Purpose: Project documentation, design specs, plans
- Generated: Partially (GSD outputs to `.planning/`)
- Committed: Yes; docs and specs committed
- Structure: `docs/superpowers/specs/` (feature specs), `docs/superpowers/plans/` (implementation plans)

**.planning/codebase/:**
- Purpose: GSD codebase analysis (this document and related)
- Generated: Yes; generated by `/gsd-map-codebase`
- Committed: Yes; checked in to git
- Files: ARCHITECTURE.md, STRUCTURE.md, CONVENTIONS.md, TESTING.md, STACK.md, INTEGRATIONS.md, CONCERNS.md

---

*Structure analysis: 2024-03-31*
