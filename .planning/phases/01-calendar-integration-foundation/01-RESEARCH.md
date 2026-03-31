# Phase 1: Calendar Integration Foundation - Research

**Researched:** 2025-03-31
**Domain:** Google Calendar OAuth2 Integration with Token Persistence
**Confidence:** HIGH

## Summary

Phase 1 establishes secure Google Calendar integration using OAuth2 web server flow with automatic token refresh, database-backed token persistence with AES-256-GCM encryption, and UTC-based timezone handling. The existing `calendarService.js` provides OAuth skeleton functions (`getAuthUrl()`, `getTokensFromCode()`, `createCalendarEvent()`, `deleteCalendarEvent()`, `checkConflicts()`) but lacks token persistence and proactive refresh mechanisms.

**Primary recommendation:** Extend existing service with encrypted token storage in new `user_calendar_tokens` table, implement proactive token refresh on every calendar operation (check expiry, refresh if <5 min remaining), and use Node.js built-in `crypto` module for AES-256-GCM encryption. Follow established patterns from `authSlice.js` for frontend state management and `authenticateToken` middleware for backend validation.

**Key insight:** Token refresh is critical — Google access tokens expire in 1 hour. Without proactive refresh, calendar sync silently fails after initial setup. Must implement refresh-before-expiry pattern, not catch-and-refresh-on-failure pattern.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Calendar connection initiated from Settings page with "Connect Calendar" button (clear, expected location)
- **D-02:** OAuth flow uses standard redirect to Google (leaves app temporarily)
- **D-03:** After successful OAuth, user returns to Settings page with success message
- **D-04:** Settings page shows calendar connection status with badge/checkmark indicator
- **D-05:** OAuth tokens stored in database table per user (follows existing JWT auth pattern)
- **D-06:** Tokens encrypted in database (best practice for OAuth credentials)
- **D-07:** Token refresh checked on every calendar operation (most reliable approach)
- **D-08:** If token refresh fails (user revoked access), show error and prompt re-authentication
- **D-09:** All times stored as UTC in database, converted to display timezone on frontend
- **D-10:** User's display timezone detected automatically from browser (works for PWA)
- **D-11:** Frontend uses date-fns or dayjs for timezone conversions (handles edge cases)
- **D-12:** Google Calendar events created with explicit timezone (e.g., America/New_York)
- **D-13:** Users disconnect calendar via "Disconnect Calendar" button in Settings page
- **D-14:** Disconnection requires confirmation modal ("This will remove calendar access. Continue?")
- **D-15:** When disconnecting, keep existing scheduled activities but disable future sync
- **D-16:** Reconnection uses same flow as initial connection (Settings page button)

### Agent's Discretion
- Encryption algorithm for token storage (AES-256 or similar standard)
- Database schema for calendar_tokens table
- Error messages for OAuth failures
- Visual design of connection status indicator

### Deferred Ideas (OUT OF SCOPE)
- None
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CAL-01 | User can connect their Google Calendar via OAuth2 | OAuth2 web server flow with `googleapis` 171.4.0 (already installed), redirect to Settings page after auth |
| CAL-02 | OAuth tokens are securely stored in database with refresh capability | New `user_calendar_tokens` table with AES-256-GCM encryption using Node.js `crypto` module, refresh tokens persisted |
| CAL-07 | Access tokens auto-refresh when expired (transparent to user) | Proactive refresh pattern: check token expiry before every calendar operation, refresh if <5 min remaining |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| googleapis | 171.4.0 | Google Calendar API client | **Already installed.** Official Google library, actively maintained. Handles OAuth2, event CRUD, conflict detection. Current version verified 2025-03-31. |
| pg | 8.13.3 | PostgreSQL client | **Already installed.** Used for token persistence, existing pattern in codebase. |
| crypto (Node.js built-in) | Node 22.x | Token encryption/decryption | Built-in module, no dependencies. Industry standard AES-256-GCM for OAuth token security. |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| date-fns | 4.1.0 | Date/time manipulation and timezone handling | **Add to backend and frontend.** Lightweight (10KB minified), tree-shakeable, immutable. Best for timezone-aware scheduling. Already recommended in STACK.md. |
| dotenv | 16.4.7 | Environment variable loading | **Already installed.** Used for Google OAuth client ID/secret/redirect URL configuration. |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Node.js crypto (AES-256-GCM) | crypto-js library | crypto-js (4.2.0 available on npm) adds 10KB dependency but has simpler API. Node.js crypto is built-in and zero-dependency, prefer built-in for server-side encryption. |
| date-fns | Day.js (smaller) | Day.js is 2KB vs 10KB but lacks advanced timezone utilities. date-fns has better TypeScript support and immutable API. |
| date-fns | Luxon (heavyweight) | Luxon is 70KB with full Intl API support. Overkill for basic timezone conversion — date-fns sufficient. |
| googleapis OAuth2 | passport-google-oauth20 | Passport adds abstraction layer and session management. Not needed — googleapis OAuth2 is straightforward and already in use. |

**Installation:**
```bash
# Backend addition
cd backend
npm install --save-exact date-fns@4.1.0

# Frontend addition
cd ../frontend
npm install --save-exact date-fns@4.1.0
```

**Version verification:** Completed 2025-03-31 via `npm view googleapis version` (171.4.0), `npm view date-fns version` (4.1.0). Both are current.

## Architecture Patterns

### Recommended Project Structure
```
backend/src/
├── services/
│   └── calendarService.js       # Extend existing OAuth functions
├── controllers/
│   └── calendarController.js    # NEW: OAuth callback, token management endpoints
├── routes/
│   └── calendar.js              # NEW: /calendar/* routes
├── middleware/
│   └── auth.js                  # Existing: JWT auth (reuse pattern)
├── db/
│   └── migrations/
│       └── 016_create_user_calendar_tokens.sql  # NEW: Token storage table
└── utils/
    └── encryption.js            # NEW: Token encryption/decryption utilities

frontend/src/
├── store/slices/
│   └── calendarSlice.js         # NEW: Calendar connection state management
├── components/
│   └── Settings/
│       ├── CalendarConnection.jsx    # NEW: Connect/disconnect UI
│       └── CalendarStatus.jsx        # NEW: Connection status indicator
└── services/
    └── api.js                   # Existing: Extend with calendar endpoints
```

### Pattern 1: Proactive Token Refresh
**What:** Check token expiry before every calendar operation, refresh if access token expires in <5 minutes
**When to use:** Before calling `calendar.events.insert()`, `calendar.events.list()`, `calendar.events.delete()`
**Example:**
```javascript
// backend/src/services/calendarService.js
import { google } from 'googleapis';
import { getTokensForUser, updateTokensForUser } from './tokenService.js';

/**
 * Get OAuth2 client with auto-refreshed tokens.
 * Checks token expiry and refreshes proactively if <5 minutes remaining.
 * @param {number} userId
 * @returns {Promise<OAuth2Client>}
 */
export async function getAuthenticatedClient(userId) {
  const oauth2Client = getOAuth2Client();
  const tokens = await getTokensForUser(userId); // Fetch from database
  
  if (!tokens) {
    throw new Error('Calendar not connected');
  }
  
  oauth2Client.setCredentials(tokens);
  
  // Check if access token expires in <5 minutes
  const expiryDate = tokens.expiry_date;
  const now = Date.now();
  const fiveMinutes = 5 * 60 * 1000;
  
  if (expiryDate && (expiryDate - now) < fiveMinutes) {
    console.log('[calendar] Access token expiring soon, refreshing...');
    try {
      const { credentials } = await oauth2Client.refreshAccessToken();
      await updateTokensForUser(userId, credentials);
      oauth2Client.setCredentials(credentials);
    } catch (error) {
      console.error('[calendar] Token refresh failed:', error.message);
      throw new Error('Calendar reconnection required');
    }
  }
  
  return oauth2Client;
}

/**
 * Create a calendar event (uses auto-refresh).
 */
export async function createCalendarEvent(userId, { title, description, startTime, endTime, address }) {
  const oauth2Client = await getAuthenticatedClient(userId);
  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
  
  const event = {
    summary: `Tandem: ${title}`,
    description: description || '',
    start: {
      dateTime: new Date(startTime).toISOString(),
      timeZone: 'America/New_York', // TODO: Get user's timezone from profile
    },
    end: {
      dateTime: endTime
        ? new Date(endTime).toISOString()
        : new Date(new Date(startTime).getTime() + 60 * 60 * 1000).toISOString(),
      timeZone: 'America/New_York',
    },
    location: address || undefined,
  };
  
  const result = await calendar.events.insert({
    calendarId: 'primary',
    requestBody: event,
  });
  
  return result.data;
}
```

### Pattern 2: Secure Token Storage with Encryption
**What:** Store OAuth tokens in database with AES-256-GCM encryption, decrypt on retrieval
**When to use:** After OAuth callback receives tokens, before any calendar API call
**Example:**
```javascript
// backend/src/utils/encryption.js
import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

/**
 * Derive encryption key from secret using PBKDF2.
 * @param {string} secret - Master secret from env
 * @param {Buffer} salt
 * @returns {Buffer}
 */
function deriveKey(secret, salt) {
  return crypto.pbkdf2Sync(secret, salt, 100000, KEY_LENGTH, 'sha256');
}

/**
 * Encrypt a JSON object (e.g., OAuth tokens).
 * @param {object} data
 * @returns {string} Base64-encoded: salt + iv + tag + ciphertext
 */
export function encrypt(data) {
  const secret = process.env.CALENDAR_TOKEN_ENCRYPTION_KEY;
  if (!secret) {
    throw new Error('CALENDAR_TOKEN_ENCRYPTION_KEY not set');
  }
  
  const salt = crypto.randomBytes(SALT_LENGTH);
  const key = deriveKey(secret, salt);
  const iv = crypto.randomBytes(IV_LENGTH);
  
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const plaintext = JSON.stringify(data);
  
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  
  const tag = cipher.getAuthTag();
  
  // Combine: salt + iv + tag + ciphertext
  const encrypted = Buffer.concat([salt, iv, tag, ciphertext]);
  return encrypted.toString('base64');
}

/**
 * Decrypt a string back to JSON object.
 * @param {string} encryptedData - Base64-encoded encrypted data
 * @returns {object}
 */
export function decrypt(encryptedData) {
  const secret = process.env.CALENDAR_TOKEN_ENCRYPTION_KEY;
  if (!secret) {
    throw new Error('CALENDAR_TOKEN_ENCRYPTION_KEY not set');
  }
  
  const buffer = Buffer.from(encryptedData, 'base64');
  
  const salt = buffer.subarray(0, SALT_LENGTH);
  const iv = buffer.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
  const tag = buffer.subarray(SALT_LENGTH + IV_LENGTH, SALT_LENGTH + IV_LENGTH + TAG_LENGTH);
  const ciphertext = buffer.subarray(SALT_LENGTH + IV_LENGTH + TAG_LENGTH);
  
  const key = deriveKey(secret, salt);
  
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  
  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  
  return JSON.parse(plaintext.toString('utf8'));
}
```

```javascript
// backend/src/services/tokenService.js
import pool from '../config/database.js';
import { encrypt, decrypt } from '../utils/encryption.js';

/**
 * Store OAuth tokens for a user (encrypted).
 */
export async function saveTokensForUser(userId, tokens) {
  const encryptedTokens = encrypt({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expiry_date: tokens.expiry_date,
    scope: tokens.scope,
    token_type: tokens.token_type,
  });
  
  await pool.query(
    `INSERT INTO user_calendar_tokens (user_id, encrypted_tokens, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (user_id)
     DO UPDATE SET encrypted_tokens = $2, updated_at = NOW()`,
    [userId, encryptedTokens]
  );
}

/**
 * Retrieve and decrypt OAuth tokens for a user.
 */
export async function getTokensForUser(userId) {
  const result = await pool.query(
    'SELECT encrypted_tokens FROM user_calendar_tokens WHERE user_id = $1',
    [userId]
  );
  
  if (result.rows.length === 0) {
    return null;
  }
  
  return decrypt(result.rows[0].encrypted_tokens);
}

/**
 * Update tokens after refresh.
 */
export async function updateTokensForUser(userId, tokens) {
  return saveTokensForUser(userId, tokens);
}

/**
 * Delete tokens (disconnect calendar).
 */
export async function deleteTokensForUser(userId) {
  await pool.query('DELETE FROM user_calendar_tokens WHERE user_id = $1', [userId]);
}

/**
 * Check if user has connected calendar.
 */
export async function hasCalendarConnected(userId) {
  const result = await pool.query(
    'SELECT 1 FROM user_calendar_tokens WHERE user_id = $1',
    [userId]
  );
  return result.rows.length > 0;
}
```

### Pattern 3: OAuth2 Callback Flow with Redux State
**What:** Handle OAuth redirect callback, exchange code for tokens, store encrypted tokens, update Redux state
**When to use:** After user authorizes app on Google consent screen
**Example:**
```javascript
// backend/src/controllers/calendarController.js
import { getTokensFromCode } from '../services/calendarService.js';
import { saveTokensForUser } from '../services/tokenService.js';

/**
 * Handle Google OAuth callback.
 * Exchanges authorization code for tokens, stores encrypted tokens in database.
 */
export async function handleOAuthCallback(req, res, next) {
  const { code, state } = req.query;
  
  if (!code) {
    return res.status(400).json({ error: 'Authorization code missing' });
  }
  
  try {
    // Exchange code for tokens
    const tokens = await getTokensFromCode(code);
    
    // Extract userId from state parameter (JWT-signed in getAuthUrl)
    const userId = req.user.id; // From authenticateToken middleware
    
    // Save encrypted tokens to database
    await saveTokensForUser(userId, tokens);
    
    // Redirect to Settings page with success message
    res.redirect(`${process.env.FRONTEND_URL}/settings?calendar=connected`);
  } catch (error) {
    console.error('[calendar] OAuth callback failed:', error);
    res.redirect(`${process.env.FRONTEND_URL}/settings?calendar=error`);
  }
}

/**
 * Initiate OAuth flow - redirect to Google consent screen.
 */
export async function initiateOAuth(req, res) {
  const { getAuthUrl } = await import('../services/calendarService.js');
  const authUrl = getAuthUrl();
  res.json({ authUrl });
}

/**
 * Disconnect calendar (delete tokens).
 */
export async function disconnectCalendar(req, res, next) {
  try {
    const userId = req.user.id;
    await deleteTokensForUser(userId);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

/**
 * Check calendar connection status.
 */
export async function getConnectionStatus(req, res, next) {
  try {
    const userId = req.user.id;
    const connected = await hasCalendarConnected(userId);
    res.json({ connected });
  } catch (error) {
    next(error);
  }
}
```

```javascript
// frontend/src/store/slices/calendarSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const initiateCalendarConnect = createAsyncThunk(
  'calendar/connect',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get('/calendar/auth');
      window.location.href = res.data.authUrl; // Redirect to Google
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to initiate OAuth');
    }
  }
);

export const disconnectCalendar = createAsyncThunk(
  'calendar/disconnect',
  async (_, { rejectWithValue }) => {
    try {
      await api.post('/calendar/disconnect');
      return { connected: false };
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to disconnect');
    }
  }
);

export const checkConnectionStatus = createAsyncThunk(
  'calendar/status',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get('/calendar/status');
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to check status');
    }
  }
);

const initialState = {
  connected: false,
  loading: false,
  error: null,
};

const calendarSlice = createSlice({
  name: 'calendar',
  initialState,
  reducers: {
    clearCalendarError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Check status
    builder.addCase(checkConnectionStatus.pending, (state) => {
      state.loading = true;
    });
    builder.addCase(checkConnectionStatus.fulfilled, (state, action) => {
      state.loading = false;
      state.connected = action.payload.connected;
    });
    builder.addCase(checkConnectionStatus.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload;
    });
    
    // Disconnect
    builder.addCase(disconnectCalendar.fulfilled, (state) => {
      state.connected = false;
    });
    builder.addCase(disconnectCalendar.rejected, (state, action) => {
      state.error = action.payload;
    });
  },
});

export const { clearCalendarError } = calendarSlice.actions;
export default calendarSlice.reducer;
```

### Pattern 4: UTC Storage and Timezone Conversion
**What:** Store all timestamps as UTC in PostgreSQL `timestamptz`, convert to user timezone on frontend
**When to use:** Storing scheduled activity times, displaying activity times to user
**Example:**
```javascript
// backend/src/services/scheduleService.js
import pool from '../config/database.js';

/**
 * Create a scheduled activity (stores datetime as UTC).
 * @param {Date|string} datetime - ISO 8601 datetime from frontend
 */
export async function createSchedule(activityId, datetime, userId) {
  const result = await pool.query(
    `INSERT INTO scheduled_activities (activity_id, datetime, proposed_by_user_id)
     VALUES ($1, $2, $3)
     RETURNING id, datetime`,
    [activityId, datetime, userId] // PostgreSQL converts to timestamptz (UTC)
  );
  
  return result.rows[0];
}
```

```javascript
// frontend/src/components/Scheduling/ScheduleForm.jsx
import { format, parseISO, formatInTimeZone } from 'date-fns';
import { zonedTimeToUtc, utcToZonedTime } from 'date-fns-tz';

function ScheduleForm({ activityId }) {
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  
  const handleSubmit = () => {
    // Get user's timezone from browser
    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    // Combine date + time in user's timezone
    const localDatetime = `${selectedDate}T${selectedTime}`;
    
    // Convert to UTC for storage
    const utcDatetime = zonedTimeToUtc(localDatetime, userTimezone);
    
    // Send ISO 8601 string to backend
    dispatch(createSchedule({ activityId, datetime: utcDatetime.toISOString() }));
  };
  
  return (
    <form onSubmit={handleSubmit}>
      <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
      <input type="time" value={selectedTime} onChange={(e) => setSelectedTime(e.target.value)} />
      <button type="submit">Propose Schedule</button>
    </form>
  );
}
```

```javascript
// frontend/src/components/Activities/ActivityCard.jsx
import { format } from 'date-fns';
import { utcToZonedTime } from 'date-fns-tz';

function ActivityCard({ activity }) {
  const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  
  // Convert UTC datetime from database to user's timezone
  const localDatetime = utcToZonedTime(activity.datetime, userTimezone);
  const displayTime = format(localDatetime, 'PPpp'); // "Apr 4, 2025, 6:00:00 PM"
  
  return (
    <div>
      <h3>{activity.title}</h3>
      <p>Scheduled: {displayTime}</p>
    </div>
  );
}
```

### Anti-Patterns to Avoid
- **Storing tokens in localStorage/Redux:** Never store OAuth tokens on frontend — XSS attacks can steal tokens and access user's calendar indefinitely. Always store server-side with encryption.
- **Refreshing tokens on failure:** Don't wait for 401 error from Google Calendar API to refresh tokens. Proactively refresh before expiry to avoid failed operations.
- **Storing times as local strings:** Never store "2025-04-01 18:00" without timezone context. PostgreSQL `timestamptz` automatically normalizes to UTC.
- **Hardcoded timezones:** Don't assume "America/New_York" for all users. Detect browser timezone with `Intl.DateTimeFormat().resolvedOptions().timeZone`.
- **Using `new Date().toString()`:** This creates timezone-dependent strings. Always use `.toISOString()` for UTC or date-fns for explicit timezone handling.
- **Skipping encryption:** Even in self-hosted environments, encrypt OAuth tokens. Database backups, logs, and compromised servers can leak tokens.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Token encryption | Custom encryption with simple XOR or base64 | Node.js `crypto` with AES-256-GCM | AES-256-GCM is authenticated encryption (prevents tampering), PBKDF2 key derivation prevents brute-force. Custom crypto is always broken. |
| Date arithmetic | String manipulation (`date.split('-')`) | date-fns (`addDays`, `isBefore`, `formatInTimeZone`) | Leap years, DST transitions, month boundaries — date arithmetic has 100+ edge cases. date-fns handles all. |
| OAuth state management | Custom JWT in state parameter | googleapis built-in state parameter + server-side session | OAuth state prevents CSRF attacks. Rolling your own misses edge cases (replay attacks, timing). |
| Token refresh logic | Manual expiry checks with cron jobs | Proactive check before each operation | Cron jobs can miss edge cases (server restart, clock skew). Check-before-use is more reliable. |

**Key insight:** OAuth tokens are bearer credentials — anyone with the token can access the calendar. Treat like passwords: encrypt at rest, never log, rotate on compromise. Google's refresh tokens are long-lived (months/years) — losing a refresh token means attacker has permanent access until user revokes.

## Common Pitfalls

### Pitfall 1: Token Expiry Without Proactive Refresh
**What goes wrong:** Google Calendar API access tokens expire after 1 hour. Without proactive refresh, calendar sync silently fails after initial setup. Users schedule activities that never sync to their calendar, discover this days later, and lose trust in the system.

**Why it happens:** Initial OAuth setup works perfectly, creating false confidence. Developers test during development (tokens fresh), ship to production, and only discover the issue when users report "calendar stopped working." The `googleapis` library handles refresh internally when calling `oauth2Client.refreshAccessToken()`, but you must call it before tokens expire.

**How to avoid:**
- Check token expiry **before every calendar operation**, not after failure
- Refresh if access token expires in <5 minutes (safety buffer for slow operations)
- Use `tokens.expiry_date` from OAuth response to track expiry (milliseconds since epoch)
- Update stored tokens after successful refresh
- Handle refresh failures gracefully: log error, notify user "Calendar reconnection required", redirect to Settings

**Warning signs:**
- Calendar sync works for first hour after connection, then stops
- No error logs when calendar operations fail (fails silently)
- Only storing `access_token`, not `refresh_token` or `expiry_date`
- Testing shows success but production has failures after deployment

**Code smell detection:**
```javascript
// BAD: Wait for failure, then refresh
try {
  await calendar.events.insert(...);
} catch (error) {
  if (error.code === 401) {
    await oauth2Client.refreshAccessToken();
    await calendar.events.insert(...); // Retry
  }
}

// GOOD: Refresh proactively
const expiryDate = tokens.expiry_date;
if (expiryDate && (expiryDate - Date.now()) < 5 * 60 * 1000) {
  await oauth2Client.refreshAccessToken();
}
await calendar.events.insert(...);
```

### Pitfall 2: Timezone Hell in Database Storage
**What goes wrong:** Activity scheduled for "6 PM Friday" creates calendar event in wrong timezone. One partner travels or uses device with different timezone settings, and scheduled times become desynchronized. Activities appear at wrong times in calendar, or auto-completion fires hours early/late.

**Why it happens:** Multiple timezone layers: browser timezone, server timezone, database timezone, calendar API timezone. Developers store times as local time strings ("18:00") without timezone context, or assume server timezone matches user timezone. Self-hosted servers may use UTC or server's local timezone inconsistently.

**How to avoid:**
- **Always store times in UTC** in database (use PostgreSQL `timestamptz` type)
- When user proposes a time, capture browser timezone explicitly (`Intl.DateTimeFormat().resolvedOptions().timeZone`)
- Store the timezone with the scheduled activity for display purposes (optional column `display_timezone`)
- When creating calendar events, use ISO 8601 format with explicit timezone: `2025-03-21T18:00:00-07:00`
- When checking auto-completion, convert scheduled UTC time to current timezone for display
- Test with partners in different timezones (simulate with browser dev tools)
- Use date-fns functions: `zonedTimeToUtc()` (user input → UTC), `utcToZonedTime()` (database → display)

**Warning signs:**
- Storing times as `VARCHAR` or `TIMESTAMP` (without `TZ`)
- Using `new Date().toString()` or `.toLocaleString()` for storage
- Calendar events created with "floating" time instead of specific timezone
- Auto-completion logic uses `Date.now()` without timezone conversion
- No timezone field in activity scheduling data model

**Database schema:**
```sql
-- BAD
CREATE TABLE scheduled_activities (
  datetime VARCHAR(50) -- "2025-04-01 18:00" — no timezone info
);

-- GOOD
CREATE TABLE scheduled_activities (
  datetime TIMESTAMPTZ NOT NULL, -- Stored as UTC, converts automatically
  display_timezone VARCHAR(50)   -- Optional: "America/New_York" for UI
);
```

### Pitfall 3: Storing OAuth Tokens Unencrypted
**What goes wrong:** OAuth tokens stored in plaintext in database. Database backup is leaked, or server is compromised, and attacker gains permanent access to user's Google Calendar. Can read all events, create fake events, delete events, and persist access indefinitely (refresh token has no expiry).

**Why it happens:** Developers treat tokens like JWT (which are signed but not sensitive). OAuth tokens are bearer credentials — possession grants access. Self-hosted deployments assume "internal network is safe" and skip encryption. Database logs, backups, and error messages leak tokens.

**How to avoid:**
- **Always encrypt OAuth tokens at rest** using AES-256-GCM (authenticated encryption)
- Use Node.js `crypto` module with `createCipheriv('aes-256-gcm', key, iv)`
- Derive encryption key from environment variable with PBKDF2 (100,000 iterations)
- Store encrypted blob in `BYTEA` or `TEXT` (base64) column
- Never log tokens (redact in error messages)
- Rotate encryption key on suspected compromise (requires re-encrypting all tokens)
- Add `CALENDAR_TOKEN_ENCRYPTION_KEY` to `.env` (64+ character random string)

**Warning signs:**
- Tokens stored in `VARCHAR` column as plain JSON
- `SELECT * FROM user_calendar_tokens` shows readable tokens
- Error logs contain `access_token` or `refresh_token` values
- `.env.example` missing `CALENDAR_TOKEN_ENCRYPTION_KEY`
- No encryption utility in codebase

**Environment variable:**
```bash
# .env
# Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
CALENDAR_TOKEN_ENCRYPTION_KEY=a1b2c3d4e5f6...64-character-hex-string
```

### Pitfall 4: OAuth Redirect URL Mismatch
**What goes wrong:** User clicks "Connect Calendar", authorizes app on Google, redirect fails with "redirect_uri_mismatch" error. OAuth flow aborted, user stuck on Google error page, cannot return to app.

**Why it happens:** Google OAuth requires exact match between redirect URL in Google Cloud Console and `GOOGLE_CALENDAR_REDIRECT_URL` in `.env`. Self-hosted apps use different domains (localhost, LAN IP, domain name) in dev/production. Trailing slash, http vs https, port number — any mismatch breaks OAuth.

**How to avoid:**
- Set `GOOGLE_CALENDAR_REDIRECT_URL` in `.env` to **exact URL** registered in Google Cloud Console
- In Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client → Authorized redirect URIs, add:
  - `http://localhost:5000/auth/google/callback` (development)
  - `https://yourdomain.com/auth/google/callback` (production)
- Use HTTPS in production (Google enforces for non-localhost)
- Test OAuth flow in both dev and production environments before launch
- Log redirect URL in backend on OAuth initiation for debugging

**Warning signs:**
- "redirect_uri_mismatch" error on Google consent screen
- OAuth works in development but fails in production (or vice versa)
- Redirect URL has trailing slash in code but not in Google Console (or opposite)
- Using IP address for production (Google requires domain for HTTPS)

**Google Cloud Console setup:**
```
1. Go to: https://console.cloud.google.com/apis/credentials
2. Create OAuth 2.0 Client ID (Web application)
3. Authorized redirect URIs:
   - http://localhost:5000/auth/google/callback
   - https://tandem.yourdomain.com/auth/google/callback
4. Copy Client ID and Client Secret to .env
```

### Pitfall 5: Race Condition in Token Storage During OAuth Callback
**What goes wrong:** User connects calendar from two devices simultaneously (phone + laptop). Both complete OAuth flow at same time, both try to insert tokens into database. Second insert overwrites first, but both devices cache different tokens. Calendar operations fail intermittently depending on which device's token was stored.

**Why it happens:** PostgreSQL `INSERT` without conflict handling. No unique constraint on `user_id` in `user_calendar_tokens` table, or constraint exists but code doesn't use `ON CONFLICT`. Concurrent OAuth callbacks (race window ~500ms) both succeed, last write wins.

**How to avoid:**
- Add unique constraint on `user_id` in `user_calendar_tokens` table
- Use `ON CONFLICT (user_id) DO UPDATE` (upsert pattern) in token storage
- Handle OAuth callback idempotently — same code for new connection and reconnection
- Test concurrent OAuth flows (simulate with two browser windows)

**Warning signs:**
- Multiple rows in `user_calendar_tokens` for same user
- Calendar works on one device but not another
- Intermittent "Calendar reconnection required" errors
- No unique constraint on `user_id` column

**Database migration:**
```sql
-- 016_create_user_calendar_tokens.sql
CREATE TABLE IF NOT EXISTS user_calendar_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE, -- UNIQUE constraint critical
  encrypted_tokens TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_calendar_tokens_user_id ON user_calendar_tokens(user_id);
```

### Pitfall 6: Missing Error Handling for Revoked Access
**What goes wrong:** User revokes Tandem's access to Google Calendar from Google Account settings (Security → Third-party apps). Refresh token becomes invalid. Backend tries to refresh, fails silently, calendar sync stops. User doesn't know why calendar stopped working, no error message, no prompt to reconnect.

**Why it happens:** Developers test happy path (OAuth flow works) but not revocation path. `oauth2Client.refreshAccessToken()` throws error with `error.code === 'invalid_grant'` on revoked token. Error is caught but not surfaced to user.

**How to avoid:**
- Catch refresh token errors specifically: `error.response?.data?.error === 'invalid_grant'`
- When refresh fails due to revocation:
  1. Delete stored tokens from database
  2. Set `calendarConnected: false` in Redux state
  3. Show notification: "Calendar access was revoked. Reconnect from Settings."
- Log revocation events for monitoring
- Test revocation: connect calendar, revoke access in Google Account settings, trigger calendar operation

**Warning signs:**
- No error handling in `refreshAccessToken()` catch block
- Silent failures in calendar operations
- No user notification when token refresh fails
- Testing only covers happy path, not revocation

**Error handling pattern:**
```javascript
try {
  const { credentials } = await oauth2Client.refreshAccessToken();
  await updateTokensForUser(userId, credentials);
} catch (error) {
  if (error.response?.data?.error === 'invalid_grant') {
    // Token revoked by user
    await deleteTokensForUser(userId);
    throw new Error('Calendar reconnection required');
  }
  throw error; // Other errors
}
```

## Code Examples

Verified patterns from official sources and existing codebase:

### OAuth2 Client Setup (Existing Pattern)
```javascript
// backend/src/services/calendarService.js
import { google } from 'googleapis';
import { config } from '../config/env.js';

function getOAuth2Client() {
  return new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret,
    config.google.redirectUrl
  );
}

export function getAuthUrl() {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline', // CRITICAL: Requests refresh token
    scope: ['https://www.googleapis.com/auth/calendar'],
    prompt: 'consent', // Forces consent screen (ensures refresh token on reconnect)
  });
}

export async function getTokensFromCode(code) {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  return tokens; // { access_token, refresh_token, expiry_date, scope, token_type }
}
```
**Source:** Existing `backend/src/services/calendarService.js`

### Database Migration for Token Storage
```sql
-- backend/src/db/migrations/016_create_user_calendar_tokens.sql
CREATE TABLE IF NOT EXISTS user_calendar_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE,
  encrypted_tokens TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_calendar_tokens_user_id ON user_calendar_tokens(user_id);

COMMENT ON TABLE user_calendar_tokens IS 'Encrypted OAuth tokens for Google Calendar access';
COMMENT ON COLUMN user_calendar_tokens.encrypted_tokens IS 'AES-256-GCM encrypted JSON: { access_token, refresh_token, expiry_date, scope, token_type }';
```

### Frontend Calendar Connection Component
```javascript
// frontend/src/components/Settings/CalendarConnection.jsx
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { initiateCalendarConnect, disconnectCalendar, checkConnectionStatus } from '../../store/slices/calendarSlice';

export default function CalendarConnection() {
  const dispatch = useDispatch();
  const { connected, loading } = useSelector((state) => state.calendar);
  
  useEffect(() => {
    // Check connection status on mount
    dispatch(checkConnectionStatus());
    
    // Check URL for OAuth callback result
    const params = new URLSearchParams(window.location.search);
    if (params.get('calendar') === 'connected') {
      dispatch(checkConnectionStatus()); // Refresh status
      // Show success notification
    } else if (params.get('calendar') === 'error') {
      // Show error notification
    }
  }, [dispatch]);
  
  const handleConnect = () => {
    dispatch(initiateCalendarConnect());
  };
  
  const handleDisconnect = () => {
    if (window.confirm('Disconnect Google Calendar? This will stop syncing scheduled activities.')) {
      dispatch(disconnectCalendar());
    }
  };
  
  return (
    <div className="calendar-connection">
      <h3>Google Calendar</h3>
      {connected ? (
        <div>
          <span className="badge badge-success">Connected ✓</span>
          <button onClick={handleDisconnect} disabled={loading}>
            Disconnect Calendar
          </button>
        </div>
      ) : (
        <div>
          <span className="badge badge-warning">Not connected</span>
          <button onClick={handleConnect} disabled={loading}>
            Connect Calendar
          </button>
        </div>
      )}
    </div>
  );
}
```

### Backend Routes for Calendar OAuth
```javascript
// backend/src/routes/calendar.js
import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  initiateOAuth,
  handleOAuthCallback,
  getConnectionStatus,
  disconnectCalendar,
} from '../controllers/calendarController.js';

const router = express.Router();

// Initiate OAuth flow (returns authUrl for frontend redirect)
router.get('/auth', authenticateToken, initiateOAuth);

// OAuth callback from Google (exchanges code for tokens)
router.get('/auth/callback', handleOAuthCallback);

// Check connection status
router.get('/status', authenticateToken, getConnectionStatus);

// Disconnect calendar
router.post('/disconnect', authenticateToken, disconnectCalendar);

export default router;
```

### Integration with Express App
```javascript
// backend/src/app.js (add to existing routes)
import calendarRouter from './routes/calendar.js';

// ... existing code ...

app.use('/calendar', calendarRouter);
```

### Redux Store Integration
```javascript
// frontend/src/store/store.js (add to existing slices)
import calendarReducer from './slices/calendarSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    activities: activitiesReducer,
    calendar: calendarReducer, // NEW
    // ... other slices
  },
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Moment.js for date handling | date-fns or Day.js | 2020 (Moment deprecated) | date-fns is immutable, tree-shakeable, 10KB vs 67KB. Use for timezone conversions. |
| Passport.js for OAuth | Direct googleapis OAuth2 | 2023+ | googleapis has built-in OAuth2 — no need for abstraction layer. Simpler, fewer dependencies. |
| jsdom for testing | happy-dom for Vitest | 2024 | happy-dom is 4x faster, better ESM support. Recommended for Vitest in 2025. |
| Jest fake timers (legacy) | Jest 30+ modern fake timers | Q4 2024 (Jest 30 release) | `jest.useFakeTimers()` instead of `jest.useFakeTimers('legacy')`. Better async support. |

**Deprecated/outdated:**
- **Moment.js:** Officially deprecated 2020. 67KB minified, not tree-shakeable, mutable API. Replaced by date-fns (immutable, 10KB) or Luxon (heavyweight, 70KB).
- **crypto-js for server-side:** Node.js `crypto` module is built-in, zero-dependency, and faster. crypto-js is for browser environments without Web Crypto API.

## Open Questions

1. **Should we store user's preferred timezone for calendar events?**
   - What we know: Browser timezone detection (`Intl.DateTimeFormat().resolvedOptions().timeZone`) works but changes if user travels or switches devices.
   - What's unclear: Should we let user override detected timezone in Settings? Or always use detected timezone?
   - Recommendation: Start with automatic detection (D-10), defer manual override to v2. Most users don't travel frequently enough to need override.

2. **Should OAuth callback require authentication (JWT)?**
   - What we know: OAuth callback receives `code` from Google, exchanges for tokens. Currently `handleOAuthCallback` has no `authenticateToken` middleware.
   - What's unclear: Can unauthenticated user trigger callback? Need CSRF protection via `state` parameter?
   - Recommendation: Use `state` parameter to encode userId (signed JWT or HMAC). Verify state in callback to prevent CSRF. Don't require full JWT auth since user may have lost session during redirect.

3. **How to handle encryption key rotation?**
   - What we know: `CALENDAR_TOKEN_ENCRYPTION_KEY` used for AES-256-GCM encryption. If key compromised, need to rotate.
   - What's unclear: Rotation strategy — decrypt all tokens with old key, re-encrypt with new key? How to handle key version?
   - Recommendation: Defer key rotation to v2. For v1, document "if key compromised, users must reconnect calendar" (simpler than key versioning).

## Environment Availability

> Phase has no external dependencies beyond Node.js runtime and PostgreSQL database (both already available in existing stack).

**Skipped:** All tools required for Phase 1 (Node.js, npm, PostgreSQL, googleapis) are already installed and verified.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Jest 29.7.0 (backend) + Vitest 3.0.5 (frontend) |
| Config file | `backend/package.json` (inline) — see existing pattern |
| Quick run command | `npm test` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CAL-01 | User can connect Google Calendar via OAuth2 | integration | `npm test -- calendar.test.js` | ❌ Wave 0 |
| CAL-02 | OAuth tokens stored encrypted in database | unit | `npm test -- encryption.test.js` | ❌ Wave 0 |
| CAL-07 | Access tokens auto-refresh when expired | unit | `npm test -- tokenRefresh.test.js` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npm test -- [test file for changed module]` (e.g., `npm test -- encryption.test.js` after encryption.js changes)
- **Per wave merge:** `npm test` (full backend test suite)
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `backend/tests/calendar.test.js` — OAuth flow, token storage, connection status (covers CAL-01)
- [ ] `backend/tests/encryption.test.js` — AES-256-GCM encrypt/decrypt, key derivation (covers CAL-02)
- [ ] `backend/tests/tokenRefresh.test.js` — Proactive refresh logic, expiry detection (covers CAL-07)
- [ ] `backend/tests/setup.js` — Add cleanup for `user_calendar_tokens` table in `cleanDatabase()`

**Test infrastructure:** Existing Jest setup in `backend/tests/setup.js` provides `cleanDatabase()`, `createTestUser()`, and `pool` connection. Pattern matches existing test files (`activities.test.js`, `schedule.test.js`). No framework changes needed.

## Sources

### Primary (HIGH confidence)
- **googleapis@171.4.0** — npm registry, verified current 2025-03-31
- **Node.js crypto module** — https://nodejs.org/api/crypto.html (built-in, Node 22.x)
- **PostgreSQL timestamptz** — https://www.postgresql.org/docs/14/datatype-datetime.html (official docs)
- **date-fns@4.1.0** — npm registry, verified current 2025-03-31
- **Google OAuth2 documentation** — https://developers.google.com/identity/protocols/oauth2/web-server
- **Existing codebase:**
  - `backend/src/services/calendarService.js` — OAuth skeleton functions
  - `backend/src/store/slices/authSlice.js` — JWT auth pattern (localStorage + Redux)
  - `backend/tests/setup.js` — Test infrastructure pattern
  - `backend/src/config/env.js` — Google Calendar config

### Secondary (MEDIUM confidence)
- **STACK.md** — Verified googleapis 171.4.0 already installed, date-fns 4.1.0 recommended
- **PITFALLS.md** — Token expiry, timezone handling, encryption warnings
- **ARCHITECTURE.md** — Layered backend pattern (Routes → Controllers → Services → Database)

### Tertiary (LOW confidence)
- **AES-256-GCM best practices** — Based on cryptographic standards (NIST SP 800-38D), not project-specific
- **OAuth state parameter CSRF protection** — Based on OAuth 2.0 RFC 6749, general security practice

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - versions verified via npm, googleapis already installed, date-fns current
- Architecture: HIGH - follows existing codebase patterns (authSlice, service layer, JWT middleware)
- Pitfalls: HIGH - verified from PITFALLS.md (OAuth token expiry, timezone handling, encryption)
- Code examples: MEDIUM-HIGH - adapted from existing patterns but not tested in this specific context
- Timezone handling: MEDIUM - date-fns patterns are standard but browser timezone detection edge cases not fully explored

**Research date:** 2025-03-31
**Valid until:** ~60 days (OAuth standards stable, googleapis API stable, date-fns 4.x stable)

**Notes:**
- googleapis 171.4.0 is current and matches existing installation — no upgrade needed
- Existing `calendarService.js` provides foundation — extend, don't rewrite
- Token encryption is non-negotiable — use Node.js crypto, not external library
- Proactive token refresh (before expiry) is critical — reactive refresh (on failure) causes user-visible errors
- Follow existing patterns: authSlice for Redux, authenticateToken for middleware, service layer for business logic
