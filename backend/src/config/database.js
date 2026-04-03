import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from project root (three levels up from src/config/)
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const { Pool } = pg;

// Always use individual parameters to ensure password is treated as string
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'tandem_db',
  user: process.env.DB_USER || 'tandem',
  password: String(process.env.DB_PASSWORD || ''),
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client', err);
  process.exit(-1);
});

export default pool;
