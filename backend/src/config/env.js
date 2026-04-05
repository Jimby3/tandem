import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from project root
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: process.env.PORT || 5000,
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '30d',
  },
  google: {
    clientId: process.env.GOOGLE_CALENDAR_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CALENDAR_CLIENT_SECRET || '',
    redirectUrl: process.env.GOOGLE_CALENDAR_REDIRECT_URL || 'http://localhost:5000/api/calendar/callback',
    tokenEncryptionKey: process.env.GOOGLE_TOKEN_ENCRYPTION_KEY || '',
  },
  schedule: {
    graceMinutes: Number.parseInt(process.env.SCHEDULE_GRACE_MINUTES || '15', 10),
  },
  push: {
    vapidPublicKey: (process.env.PUSH_VAPID_PUBLIC_KEY || '').trim(),
    vapidPrivateKey: (process.env.PUSH_VAPID_PRIVATE_KEY || '').trim(),
    vapidContact: (process.env.PUSH_VAPID_CONTACT || 'mailto:admin@example.com').trim(),
  },
  notifications: {
    digestHour: Number.parseInt(process.env.NOTIFICATION_DIGEST_LOCAL_HOUR || '8', 10),
  },
  autoBackup: {
    enabled: (process.env.AUTO_BACKUP_ENABLED || 'true').toLowerCase() !== 'false',
    intervalMinutes: Number.parseInt(process.env.AUTO_BACKUP_INTERVAL_MINUTES || '60', 10),
    retentionFiles: Number.parseInt(process.env.AUTO_BACKUP_RETENTION_FILES || '168', 10),
    dockerContainer: (process.env.AUTO_BACKUP_DOCKER_CONTAINER || 'tandem_db').trim(),
  },
  plex: {
    url: (process.env.PLEX_URL || '').trim(),
    token: (process.env.PLEX_TOKEN || '').trim(),
  },
};
