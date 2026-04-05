// backend/tests/setup.js
import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const { Pool } = pg;

function getTargetDatabaseName() {
  if (process.env.DATABASE_URL) {
    try {
      return new URL(process.env.DATABASE_URL).pathname.replace(/^\//, '');
    } catch {
      return '';
    }
  }
  return process.env.DB_NAME || process.env.POSTGRES_DB || '';
}

const targetDatabase = getTargetDatabaseName();
const mustUseTestDatabase = process.env.TANDEM_TEST_DB_REQUIRED !== '0';

if (mustUseTestDatabase && !targetDatabase.toLowerCase().includes('test')) {
  throw new Error(
    `[tests/setup] Refusing to run destructive test cleanup against non-test database "${targetDatabase || '(unknown)'}". ` +
      'Set DATABASE_URL/DB_NAME to a dedicated test database.'
  );
}

// Use a test database (same credentials, different DB name or same DB with cleanup)
const pool = new Pool(
  process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432', 10),
        database: process.env.DB_NAME || 'tandem_db',
        user: process.env.DB_USER || 'tandem',
        password: String(process.env.DB_PASSWORD || ''),
      }
);

/**
 * Clean all test data from tables (preserves schema).
 * Run between tests to ensure isolation.
 */
export async function cleanDatabase() {
  await pool.query(`
    DELETE FROM tinder_session_activities;
    DELETE FROM tinder_sessions;
    DELETE FROM completion_log;
    DELETE FROM scheduled_activities;
    DELETE FROM activity_scores;
    DELETE FROM activity_tags;
    DELETE FROM deletion_requests;
    DELETE FROM notifications;
    DELETE FROM suggestions;
    DELETE FROM remember_entries;
    DELETE FROM activities;
    DELETE FROM tags WHERE is_predefined = false;
    DELETE FROM watch_items;
    DELETE FROM users;
  `);
}

/**
 * Create a test user and return { id, username, token }.
 */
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

export { pool };

export async function closePool() {
  await pool.end();
}
