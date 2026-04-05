import crypto from 'crypto';
import { config } from '../config/env.js';

const ENVELOPE_PREFIX = 'enc:v1:';
const IV_LENGTH = 12;

function getKey() {
  const source = config.google.tokenEncryptionKey || config.jwt.secret || '';
  return crypto.createHash('sha256').update(String(source)).digest();
}

export function encryptToken(value) {
  if (!value) return value;

  const iv = crypto.randomBytes(IV_LENGTH);
  const key = getKey();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${ENVELOPE_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptToken(value) {
  if (!value || typeof value !== 'string') return value;
  if (!value.startsWith(ENVELOPE_PREFIX)) {
    // Backward compatibility for legacy plaintext rows.
    return value;
  }

  const payload = value.slice(ENVELOPE_PREFIX.length);
  const [ivB64, tagB64, encryptedB64] = payload.split(':');
  const key = getKey();
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivB64, 'base64')
  );
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedB64, 'base64')),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}
