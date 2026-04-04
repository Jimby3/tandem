import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const pool = new Pool({
  host: process.env.DB_HOST || process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || process.env.POSTGRES_PORT || '5432', 10),
  database: process.env.DB_NAME || process.env.POSTGRES_DB || 'tandem_db',
  user: process.env.DB_USER || process.env.POSTGRES_USER || 'tandem',
  password: String(process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD || ''),
});

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

async function ensureMigrationsTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) UNIQUE NOT NULL,
      run_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function getRunMigrations(client) {
  const result = await client.query('SELECT filename FROM migrations ORDER BY filename');
  return new Set(result.rows.map((r) => r.filename));
}

async function runMigrations() {
  const client = await pool.connect();
  try {
    await ensureMigrationsTable(client);
    const alreadyRun = await getRunMigrations(client);

    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    let ranCount = 0;
    for (const filename of files) {
      if (alreadyRun.has(filename)) {
        console.log(`  — skipping ${filename} (already run)`);
        continue;
      }

      const filepath = path.join(MIGRATIONS_DIR, filename);
      const sql = fs.readFileSync(filepath, 'utf8');

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO migrations (filename) VALUES ($1)', [filename]);
        await client.query('COMMIT');
        console.log(`  ✓ ${filename}`);
        ranCount++;
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`  ✗ ${filename} — FAILED: ${err.message}`);
        throw err;
      }
    }

    if (ranCount === 0) {
      console.log('  All migrations already up to date.');
    } else {
      console.log(`\nMigrations complete. ${ranCount} migration(s) applied.`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

console.log('Running database migrations...\n');
runMigrations().catch((err) => {
  console.error('Migration runner failed:', err.message);
  process.exit(1);
});
