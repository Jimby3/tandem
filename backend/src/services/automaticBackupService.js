import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import { config } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKUP_DIR = path.resolve(__dirname, '../../../backups/pgdump');

let backupIntervalHandle = null;
let backupInProgress = false;

function buildBackupFilename() {
  const iso = new Date().toISOString().replaceAll(':', '-');
  return `backup-${iso}.dump`;
}

function runDumpToFile(command, args, filePath, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const outStream = fs.createWriteStream(filePath, { flags: 'w' });
    const child = spawn(command, args, {
      env: { ...process.env, ...extraEnv },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => {
      outStream.destroy();
      reject(err);
    });

    child.stdout.pipe(outStream);

    child.on('close', (code) => {
      outStream.end();
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(stderr.trim() || `${command} exited with code ${code}`));
      }
    });
  });
}

async function pruneOldBackups() {
  const keepCount = Math.max(config.autoBackup.retentionFiles || 0, 1);
  const files = (await fsp.readdir(BACKUP_DIR))
    .filter((name) => name.endsWith('.dump'))
    .sort();

  if (files.length <= keepCount) return;

  const toDelete = files.slice(0, files.length - keepCount);
  await Promise.all(toDelete.map((filename) => fsp.unlink(path.join(BACKUP_DIR, filename))));
}

async function runDockerPgDump(filePath) {
  const dbUser = process.env.DB_USER || process.env.POSTGRES_USER || 'tandem';
  const dbName = process.env.DB_NAME || process.env.POSTGRES_DB || 'tandem_db';
  const dbPassword = String(process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD || '');
  const containerName = config.autoBackup.dockerContainer;

  const args = [
    'exec',
    '-e',
    `PGPASSWORD=${dbPassword}`,
    containerName,
    'pg_dump',
    '-U',
    dbUser,
    '-d',
    dbName,
    '-Fc',
  ];

  await runDumpToFile('docker', args, filePath);
}

async function runLocalPgDump(filePath) {
  const dbHost = process.env.DB_HOST || process.env.POSTGRES_HOST || 'localhost';
  const dbPort = String(process.env.DB_PORT || process.env.POSTGRES_PORT || '5432');
  const dbUser = process.env.DB_USER || process.env.POSTGRES_USER || 'tandem';
  const dbName = process.env.DB_NAME || process.env.POSTGRES_DB || 'tandem_db';
  const dbPassword = String(process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD || '');

  const args = [
    '-h',
    dbHost,
    '-p',
    dbPort,
    '-U',
    dbUser,
    '-d',
    dbName,
    '-Fc',
  ];

  await runDumpToFile('pg_dump', args, filePath, { PGPASSWORD: dbPassword });
}

export async function runAutomaticBackup() {
  await fsp.mkdir(BACKUP_DIR, { recursive: true });
  const filePath = path.join(BACKUP_DIR, buildBackupFilename());

  try {
    await runDockerPgDump(filePath);
  } catch (dockerErr) {
    try {
      await runLocalPgDump(filePath);
    } catch (localErr) {
      await fsp.unlink(filePath).catch(() => {});
      throw new Error(
        `pg_dump backup failed (docker: ${dockerErr.message}; local: ${localErr.message})`
      );
    }
  }

  await pruneOldBackups();
  return filePath;
}

export function startAutomaticBackupScheduler() {
  if (!config.autoBackup.enabled || config.nodeEnv === 'test' || backupIntervalHandle) {
    return;
  }

  const intervalMs = Math.max(config.autoBackup.intervalMinutes || 60, 1) * 60 * 1000;

  const runSafely = async (label) => {
    if (backupInProgress) {
      console.warn(`[backup] ${label} skipped: previous backup still running`);
      return;
    }

    backupInProgress = true;
    try {
      const filePath = await runAutomaticBackup();
      console.log(`[backup] ${label} pg_dump written to ${filePath}`);
    } catch (err) {
      console.error(`[backup] ${label} failed:`, err.message);
    } finally {
      backupInProgress = false;
    }
  };

  runSafely('initial');
  backupIntervalHandle = setInterval(() => runSafely('scheduled'), intervalMs);
}
