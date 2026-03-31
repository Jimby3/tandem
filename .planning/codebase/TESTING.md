# Testing Patterns

**Analysis Date:** 2024-12-19

## Test Framework

**Runner:**
- **Backend:** Jest 29.7.0
  - Config: `package.json` (no separate jest.config.js file)
  - Command: `NODE_OPTIONS='--experimental-vm-modules' jest --runInBand`
  - Reason for `--runInBand`: Ensures tests run serially to prevent database conflicts
- **Frontend:** Vitest 3.0.5
  - Config: `package.json` (no separate vitest.config.js file)
  - Command: `npm run test` → `vitest run`
  - Status: **No tests found in source** (only node_modules/)

**Assertion Library:**
- Jest's built-in matchers: `expect().toBe()`, `expect().toContain()`, `expect().toBeDefined()`
- No additional assertion libraries (Chai, Sinon, etc.) detected

**Run Commands:**
```bash
# Backend
npm run test              # Run all tests once
NODE_OPTIONS='--experimental-vm-modules' jest --runInBand

# Frontend
npm run test              # Run vitest in run mode
vitest                    # Watch mode (inferred)
```

## Test File Organization

**Location:**
- **Backend:** Separate directory `backend/tests/` (co-located by feature, not by source)
  - `backend/tests/activities.test.js`
  - `backend/tests/schedule.test.js`
  - `backend/tests/tinder.test.js`
  - `backend/tests/scores.test.js`
  - `backend/tests/setup.js` (shared test utilities)
- **Frontend:** No test files found in source (only dependency tests in node_modules/)

**Naming:**
- `*.test.js` suffix: `activities.test.js`, `schedule.test.js`

**Structure:**
```
backend/
├── tests/
│   ├── setup.js                 # Database utilities, fixtures
│   ├── activities.test.js       # Feature test file
│   ├── schedule.test.js
│   ├── tinder.test.js
│   └── scores.test.js
└── src/
    ├── services/                # Code under test
    ├── controllers/
    └── ...
```

## Test Structure

**Suite Organization:**

```javascript
// backend/tests/activities.test.js
import { cleanDatabase, createTestUser, pool, closePool } from './setup.js';
import { createActivity, getAllActivities } from '../src/services/activityService.js';

let user1, user2;

beforeAll(async () => {
  await cleanDatabase();
  user1 = await createTestUser('alice', '1111');
  user2 = await createTestUser('bob', '2222');
});

afterAll(async () => {
  await cleanDatabase();
  await closePool();
});

describe('createActivity', () => {
  it('creates an activity with required fields and sets status to ReadyForScoring', async () => {
    const activity = await createActivity(
      { title: 'Dinner', effort_level: 'Low' },
      user1.id
    );
    expect(activity.id).toBeDefined();
    expect(activity.title).toBe('Dinner');
    expect(activity.status).toBe('ReadyForScoring');
  });

  it('creates an activity with tags', async () => {
    const activity = await createActivity(
      { title: 'Hiking', effort_level: 'High', tags: ['Adventure', 'Exercise'] },
      user1.id
    );
    expect(activity.tags).toContain('Adventure');
  });
});

describe('getAllActivities', () => {
  it('returns shared activities to any user', async () => {
    const activities = await getAllActivities(user2.id);
    expect(activities.length).toBeGreaterThan(0);
  });
});
```

**Patterns:**

1. **Setup/Teardown:**
   - `beforeAll()`: Clean database, create test users once for all tests in suite
   - `afterAll()`: Clean database again, close database pool
   - Global test state: `let user1, user2;` (populated in beforeAll)

2. **Assertion Pattern:**
   - Multiple assertions per test (not BDD one-assertion style)
   - Use `expect().toBe()` for exact values, `.toContain()` for arrays, `.toBeDefined()` for existence
   - Use `expect().rejects.toThrow()` for error testing

3. **Async Testing:**
   - All test functions `async` (JavaScript async/await)
   - Naturally waits for promises: `const activity = await createActivity(...)`

## Mocking

**Framework:** No external mocking library detected (Jest's built-in mock capabilities available but unused)

**Patterns:**
- **No mocking strategy observed** in current test suite
- Tests use real database connections and transactions
- Real `createTestUser()` creates actual users in test database
- Tests clean database between suites rather than mocking data

**What to Mock:**
- Nothing currently; tests prefer real database state
- If external API integration needed in future, would likely use Jest `jest.mock()` and fixture data

**What NOT to Mock:**
- Database operations (use real PostgreSQL test DB)
- Service layer (test actual business logic)
- Database cleanup (use `beforeAll`/`afterAll` for state management)

## Fixtures and Factories

**Test Data:**

```javascript
// backend/tests/setup.js
export async function createTestUser(username = 'testuser', pin = '1234') {
  const bcrypt = await import('bcryptjs');
  const jwt = await import('jsonwebtoken');
  const { config } = await import('../src/config/env.js');

  const hashedPin = await bcrypt.default.hash(pin, 10);
  const result = await pool.query(
    'INSERT INTO users (username, pin_hash) VALUES ($1, $2) RETURNING id, username',
    [username, hashedPin]
  );
  const user = result.rows[0];
  const token = jwt.default.sign({ id: user.id, username: user.username }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
  return { id: user.id, username: user.username, token };
}

export async function cleanDatabase() {
  await pool.query(`
    DELETE FROM tinder_session_activities;
    DELETE FROM tinder_sessions;
    DELETE FROM completion_log;
    DELETE FROM scheduled_activities;
    DELETE FROM activity_scores;
    DELETE FROM activity_tags;
    DELETE FROM notifications;
    DELETE FROM suggestions;
    DELETE FROM remember_entries;
    DELETE FROM activities;
    DELETE FROM tags WHERE is_predefined = false;
    DELETE FROM users;
  `);
}
```

**Location:**
- Centralized in `backend/tests/setup.js`
- Imported as: `import { cleanDatabase, createTestUser, pool, closePool } from './setup.js'`
- Pattern: Test database shares credentials with dev database; cleanup ensures isolation

## Coverage

**Requirements:** No coverage requirements enforced (no `.nycrc`, istanbul config, or threshold in `package.json`)

**View Coverage:** Not configured; would require adding coverage reporter to Jest config

**Observed Coverage:**
- **Backend:** Some coverage (activities, schedule, tinder, scores modules have tests)
- **Frontend:** No tests; 0% coverage
- **Untested areas:** Controllers, middleware, most service layer edge cases

## Test Types

**Unit Tests:**
- Tests are primarily unit tests of service functions
- Example: `createActivity()` tested in isolation with direct function calls
- Database treated as external dependency (not mocked, but cleaned between tests)
- Scope: Service business logic, validation, state transitions

**Integration Tests:**
- Tests verify service layer integration with database
- Example: `proposeSchedule()` → `confirmSchedule()` → verify database state
- Cross-service tests: Create activity, then test in schedule context
- Scope: Database transactions, multi-step workflows

**E2E Tests:**
- **Not used**
- No Cypress, Playwright, Nightwatch, or similar

**Backend Tests by File:**

1. **`activities.test.js`:** Tests `createActivity()`, `getAllActivities()`, `updateActivity()`, `deleteActivity()`, `archiveActivity()`
2. **`schedule.test.js`:** Tests `proposeSchedule()`, `confirmSchedule()`, `cancelSchedule()`, `getScheduledActivities()`, `getNextUpcoming()`
3. **`tinder.test.js`:** Tests `createSession()`, `joinSession()`, `castVote()`, `getSession()`, `completeSession()`, `getActiveSession()`
4. **`scores.test.js`:** Tests activity scoring and ranking logic

## Common Patterns

**Async Testing:**

```javascript
it('creates an activity with required fields and sets status to ReadyForScoring', async () => {
  const activity = await createActivity(
    { title: 'Dinner', effort_level: 'Low' },
    user1.id
  );
  expect(activity.id).toBeDefined();
  expect(activity.title).toBe('Dinner');
});
```

- Use `async`/`await` for sequential database operations
- Service calls naturally return promises resolved before assertions

**Error Testing:**

```javascript
it('rejects joining a non-Waiting session', async () => {
  const session = await createSession(user1.id, {});
  await joinSession(session.id, user2.id); // now Active
  await expect(joinSession(session.id, user2.id)).rejects.toThrow('no longer available');
});

it('prevents self-confirmation', async () => {
  const activity = await createActivity({ title: 'SelfConfirm', effort_level: 'Low' }, user1.id);
  const futureTime = new Date(Date.now() + 86400000).toISOString();
  const schedule = await proposeSchedule(activity.id, futureTime, user1.id);
  
  await expect(confirmSchedule(schedule.id, user1.id)).rejects.toThrow('cannot confirm your own');
});
```

- Use `.rejects.toThrow()` to test error conditions
- Errors thrown from service functions caught by this matcher
- Verify error message content with string argument

**Database Isolation:**

```javascript
beforeAll(async () => {
  await cleanDatabase();
  user1 = await createTestUser('alice', '1111');
  user2 = await createTestUser('bob', '2222');
});

afterAll(async () => {
  await cleanDatabase();
  await closePool();
});
```

- Per-suite cleanup (not per-test) to reduce overhead
- `cleanDatabase()` runs DELETE for all tables in dependency order
- Database state reset between test suites prevents cross-contamination
- Same test database for all tests; cleanup is isolation mechanism

**Test Discovery:**
- Jest configured in `package.json`: `"testMatch": ["**/tests/**/*.test.js"]`
- Pattern: Tests in separate `tests/` directory at project root
- No watch mode configuration; tests run once via `--runInBand`

---

*Testing analysis: 2024-12-19*
