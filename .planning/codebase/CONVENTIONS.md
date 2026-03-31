# Coding Conventions

**Analysis Date:** 2024-12-19

## Naming Patterns

**Files:**
- **Backend services:** camelCase with "Service" suffix: `activityService.js`, `scheduleService.js`, `tinderService.js` (location: `src/services/`)
- **Backend controllers:** camelCase with "Controller" suffix: `authController.js`, `activityController.js` (location: `src/controllers/`)
- **Backend routes:** plural lowercase: `auth.js`, `activities.js`, `schedule.js` (location: `src/routes/`)
- **Frontend components:** PascalCase with `.jsx` extension: `SessionLobby.jsx`, `LoginForm.jsx`, `TournamentView.jsx` (location: `src/components/`)
- **Frontend hooks:** camelCase with `use` prefix and `.js` extension: `useSocket.js`, `useTags.js` (location: `src/hooks/`)
- **Frontend Redux slices:** camelCase with "Slice" suffix: `authSlice.js`, `activitiesSlice.js`, `tinderSlice.js` (location: `src/store/slices/`)
- **Test files:** Match source file name with `.test.js` suffix: `activities.test.js`, `schedule.test.js`, `tinder.test.js` (location: `backend/tests/`)

**Functions:**
- camelCase throughout
- Backend service functions are exported: `export async function createActivity(...)`
- Backend controller functions are async and exported: `export async function register(req, res, next)`
- Frontend hooks use `use` prefix: `export function useTags()` or `export default function useSocket(...)`
- Redux thunks use PascalCase action type names: `createAsyncThunk('activities/create', ...)`

**Variables:**
- camelCase for local variables: `userName`, `activityId`, `tinderSession`
- Underscore_separated for database column references: `created_by_user_id`, `effort_level`, `location_type`
- UPPERCASE for constants: `SALT_ROUNDS`, `MIN_PIN_LENGTH`, `EFFORT_LEVELS`
- Descriptive names for state: `loading`, `error`, `token`, `userId`

**Types & Interfaces:**
- No TypeScript in use; JSDoc comments for type hints where needed
- JSDoc parameter types use pattern: `@param {import('pg').PoolClient} client`
- State slices follow Redux naming: action creators lowercase (`logout`, `clearAuthError`), exported reducer default

## Code Style

**Formatting:**
- No formal linter detected (no `.eslintrc`, `.prettierrc` in root)
- Consistent 2-space indentation observed throughout
- Arrow functions used consistently in modern code
- Template literals for string interpolation: `` `${variable}` ``
- Line length appears to follow ~80-100 character limit based on code samples

**Linting:**
- Backend: ESLint mentioned in `package.json` devDependencies but no `.eslintrc` config found
- Frontend: No ESLint/Prettier config detected; Vite project defaults apply
- Note: `.eslintrc` comment observed in `src/middleware/auth.js` line 32: `// eslint-disable-next-line no-unused-vars`

**Code Organization:**
- Comments use `// ──` pattern to mark section headers:
  ```javascript
  // ── Helpers ───────────────────────────────────────────────────────────────────
  // ── Service functions ─────────────────────────────────────────────────────────
  ```
- Section comments improve readability in larger files like `src/services/activityService.js` and `src/hooks/useSocket.js`

## Import Organization

**Order:**
1. **Built-in/Standard library:** `import http from 'http'`, `import pg from 'pg'`
2. **Third-party packages:** `import express from 'express'`, `import bcrypt from 'bcryptjs'`, `import { useState } from 'react'`
3. **Local imports:** `import pool from '../config/database.js'`, `import api from '../../services/api'`
4. **Relative paths commonly use:** `../` to go up directories, `../../` for longer relative paths

**Examples:**

Backend (from `src/app.js`):
```javascript
import http from 'http';
import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';

import { config } from './config/env.js';
import { initSocketIO } from './config/socketio.js';
```

Frontend (from `src/hooks/useSocket.js`):
```javascript
import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { io } from 'socket.io-client';

import { addNotification } from '../store/slices/notificationsSlice';
```

**Path Aliases:**
- Not explicitly configured; relative imports used throughout
- Vite config present but no alias configuration observed

## Error Handling

**Patterns:**

**Backend Controllers & Routes:**
- Validation happens first; return early with error response:
  ```javascript
  if (!username || typeof username !== 'string' || username.trim() === '') {
    return res.status(400).json({ error: 'Username is required' });
  }
  ```
- Try-catch blocks catch errors; pass to Express `next(err)` for centralized handler:
  ```javascript
  try {
    // ... database operation
  } catch (err) {
    if (err.code === '23505') { // PostgreSQL unique violation
      return res.status(409).json({ error: 'Username already taken' });
    }
    next(err);
  }
  ```
- Database transactions rollback on error:
  ```javascript
  try {
    await client.query('BEGIN');
    // ... operations
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  ```

**Centralized Error Handler:**
- Location: `src/middleware/auth.js` - `errorHandler(err, req, res, next)`
- Logs all errors: `console.error('[errorHandler]', err)`
- Returns status code (from err.status, err.statusCode, or defaults to 500) with error message

**Frontend Async Thunks:**
- All Redux async thunks use `rejectWithValue` for error handling:
  ```javascript
  export const login = createAsyncThunk('auth/login', async ({ username, pin }, { rejectWithValue }) => {
    try {
      const res = await api.post('/auth/login', { username, pin });
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Login failed');
    }
  });
  ```
- Error payload stored in Redux state for UI display: `state.error = action.payload`

**Service Functions:**
- Backend service functions throw errors for caller to handle:
  ```javascript
  export async function updateActivity(activityId, updates, userId) {
    // ... validation logic
    if (activity.privacy === 'Private' && activity.created_by_user_id !== userId) {
      throw new Error('You cannot modify another user\'s private activity');
    }
  }
  ```

## Logging

**Framework:** `console` (no dedicated logging library)

**Patterns:**
- Request logging in `src/app.js`: `console.log(\`[req] ${req.method} ${req.url}\`)`
- Error logging in middleware: `console.error('[errorHandler]', err)`
- Prefix format: `[context]` indicates subsystem: `[req]`, `[errorHandler]`
- Backend console output used for development; no production log aggregation detected

## Comments

**When to Comment:**
- JSDoc comments for public functions with parameter/return types:
  ```javascript
  /**
   * Generate a signed JWT for the given user row.
   */
  function signToken(user) { ... }
  ```
- Database operations documented with JSDoc including parameter types:
  ```javascript
  /**
   * Given an array of tag names, ensure each tag exists in the tags table
   * @param {import('pg').PoolClient} client
   * @param {string[]} tagNames
   * @returns {Promise<number[]>}
   */
  async function resolveTagIds(client, tagNames) { ... }
  ```
- API endpoint documentation in controllers:
  ```javascript
  /**
   * POST /auth/register
   * Body: { username, pin }
   * Returns: { token, user: { id, username } }
   */
  ```
- Section headers for large files: `// ── Activity events ──────────────────────────────────────────────────────`

**JSDoc/TSDoc:**
- JSDoc type hints for complex parameters (especially when using pg library):
  ```javascript
  @param {import('pg').Pool|import('pg').PoolClient} db
  @throws {Error} with .statusCode if not authorized or not found
  @returns {Promise<object>} activity row with tags array
  ```

## Function Design

**Size:**
- Service functions 30-100+ lines (handle complex database operations with transactions)
- Controller functions 20-50 lines (handle request validation and delegation)
- Middleware functions 10-30 lines
- React component functions can be 50-150+ lines (include JSX rendering)

**Parameters:**
- Backend controllers: `(req, res, next)` pattern (Express standard)
- Backend services: explicit parameters for data, rarely use request objects directly
- Frontend components: Props destructuring preferred: `function SessionLobby() { const { session, loading } = useSelector(...) }`
- Async operations pass `{ rejectWithValue }` from thunk dispatch to Redux

**Return Values:**
- Backend controllers return JSON via `res.json()` or `res.status().json()`
- Backend services return objects/arrays directly or throw errors
- Frontend thunks return payload or use `rejectWithValue(error)`
- React hooks return component JSX or arrays: `const [state, setState] = useState(...)`
- Utility functions return primitives or objects

## Module Design

**Exports:**
- Backend services: Named exports for each function: `export async function createActivity(...)`
- Backend routes: Default export of Router: `export default router`
- Backend middleware: Named exports: `export function authenticateToken(...)`, `export function errorHandler(...)`
- Frontend slices: Named exports for actions, default export for reducer:
  ```javascript
  export const { logout, clearAuthError } = authSlice.actions;
  export default authSlice.reducer;
  ```
- Frontend components: Default export: `export default function LoginForm() { ... }`
- Frontend hooks: Default export: `export default function useSocket(token, userId) { ... }`

**Barrel Files:**
- Not observed; imports use direct paths: `import authRouter from './routes/auth.js'`
- No index.js re-exports pattern detected in `src/` directories

**Module Dependencies:**
- Explicit over implicit; no dynamic requires observed
- Import paths use `.js` extension (ES modules)
- Circular dependencies avoided through layered structure:
  - Routes → Controllers → Services → Database
  - Components → Hooks → Services → API

---

*Convention analysis: 2024-12-19*
