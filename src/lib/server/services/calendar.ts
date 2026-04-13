import { env } from '$env/dynamic/private';
import { google } from 'googleapis';
import type { Credentials, OAuth2Client } from 'google-auth-library';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

import { query } from '$lib/server/db/pool.js';

type CalendarEventInput = {
	summary: string;
	description?: string;
	start: Date;
	end: Date;
};

type CalendarTokenRow = {
	google_calendar_token: unknown;
};

type EncryptedTokenEnvelope = {
	v: 1;
	iv: string;
	tag: string;
	ciphertext: string;
};

type LoggableError = {
	message: string;
	code?: string;
	status?: number;
};

function isCalendarToken(value: unknown): value is Credentials {
	return !!value && typeof value === 'object';
}

function isEncryptedTokenEnvelope(value: unknown): value is EncryptedTokenEnvelope {
	if (!value || typeof value !== 'object') {
		return false;
	}

	const envelope = value as Partial<EncryptedTokenEnvelope>;
	return (
		envelope.v === 1 &&
		typeof envelope.iv === 'string' &&
		typeof envelope.tag === 'string' &&
		typeof envelope.ciphertext === 'string'
	);
}

function getRequiredGoogleEnv(name: 'GOOGLE_CLIENT_ID' | 'GOOGLE_CLIENT_SECRET' | 'GOOGLE_REDIRECT_URI'): string {
	const value = env[name]?.trim();
	if (!value) {
		throw new Error(`${name} is required for Google Calendar OAuth`);
	}
	return value;
}

function getTokenEncryptionKey(): Buffer {
	const jwtSecret = env.JWT_SECRET?.trim();
	if (!jwtSecret) {
		throw new Error('JWT_SECRET is required for token encryption');
	}

	return createHash('sha256').update(jwtSecret).digest();
}

function encryptToken(token: Credentials): EncryptedTokenEnvelope {
	const key = getTokenEncryptionKey();
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', key, iv);
	const plaintext = Buffer.from(JSON.stringify(token), 'utf8');
	const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
	const tag = cipher.getAuthTag();

	return {
		v: 1,
		iv: iv.toString('base64'),
		tag: tag.toString('base64'),
		ciphertext: ciphertext.toString('base64')
	};
}

function decryptToken(envelope: EncryptedTokenEnvelope): Credentials {
	const key = getTokenEncryptionKey();
	const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64'));
	decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
	const plaintext = Buffer.concat([
		decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
		decipher.final()
	]).toString('utf8');
	const parsed = JSON.parse(plaintext);
	if (!isCalendarToken(parsed)) {
		throw new Error('Stored Google token has invalid shape');
	}

	return parsed;
}

function toLoggableError(error: unknown): LoggableError {
	if (error instanceof Error) {
		const maybeCode = (error as Error & { code?: unknown }).code;
		const maybeStatus = (error as Error & { status?: unknown }).status;
		return {
			message: error.message,
			code: typeof maybeCode === 'string' ? maybeCode : undefined,
			status: typeof maybeStatus === 'number' ? maybeStatus : undefined
		};
	}

	return { message: 'Unknown error' };
}

function getOAuth2Client(): OAuth2Client {
	return new google.auth.OAuth2(
		getRequiredGoogleEnv('GOOGLE_CLIENT_ID'),
		getRequiredGoogleEnv('GOOGLE_CLIENT_SECRET'),
		getRequiredGoogleEnv('GOOGLE_REDIRECT_URI')
	);
}

export function getAuthUrl(state: string): string {
	const oauth2 = getOAuth2Client();
	return oauth2.generateAuthUrl({
		access_type: 'offline',
		prompt: 'consent',
		scope: ['https://www.googleapis.com/auth/calendar.events'],
		state
	});
}

export async function exchangeCodeForToken(code: string): Promise<Credentials> {
	const oauth2 = getOAuth2Client();
	const { tokens } = await oauth2.getToken(code);
	return tokens;
}

export async function storeToken(userId: number, token: Credentials): Promise<void> {
	const encryptedToken = encryptToken(token);
	await query('UPDATE users SET google_calendar_token = $1 WHERE id = $2', [JSON.stringify(encryptedToken), userId]);
}

export async function getTokenForUser(userId: number): Promise<Credentials | null> {
	const result = await query<CalendarTokenRow>('SELECT google_calendar_token FROM users WHERE id = $1', [userId]);
	const token = result.rows[0]?.google_calendar_token;
	if (!token) {
		return null;
	}

	if (isEncryptedTokenEnvelope(token)) {
		return decryptToken(token);
	}

	return isCalendarToken(token) ? token : null;
}

async function getAuthedClient(userId: number): Promise<OAuth2Client | null> {
	const token = await getTokenForUser(userId);
	if (!token) {
		return null;
	}

	const oauth2 = getOAuth2Client();
	oauth2.setCredentials(token);

	const expiry = typeof token.expiry_date === 'number' ? token.expiry_date : 0;
	if (expiry > 0 && expiry < Date.now() + 5 * 60 * 1000) {
		const { credentials } = await oauth2.refreshAccessToken();
		const mergedCredentials: Credentials = {
			...token,
			...credentials,
			refresh_token: credentials.refresh_token ?? token.refresh_token
		};
		await storeToken(userId, mergedCredentials);
		oauth2.setCredentials(mergedCredentials);
	}

	return oauth2;
}

export async function createCalendarEvent(userId: number, event: CalendarEventInput): Promise<string | null> {
	const auth = await getAuthedClient(userId);
	if (!auth) {
		return null;
	}

	const calendar = google.calendar({ version: 'v3', auth });
	const response = await calendar.events.insert({
		calendarId: 'primary',
		requestBody: {
			summary: event.summary,
			description: event.description,
			start: { dateTime: event.start.toISOString(), timeZone: 'UTC' },
			end: { dateTime: event.end.toISOString(), timeZone: 'UTC' }
		}
	});

	return response.data.id ?? null;
}

export async function deleteCalendarEvent(userId: number, eventId: string): Promise<void> {
	try {
		const auth = await getAuthedClient(userId);
		if (!auth) {
			return;
		}

		const calendar = google.calendar({ version: 'v3', auth });
		await calendar.events.delete({ calendarId: 'primary', eventId });
	} catch (error) {
		console.error('Failed to delete Google Calendar event:', toLoggableError(error));
	}
}

export async function disconnectCalendar(userId: number): Promise<void> {
	await query('UPDATE users SET google_calendar_token = NULL WHERE id = $1', [userId]);
}
