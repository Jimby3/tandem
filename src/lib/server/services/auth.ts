import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify, type JWTPayload as JoseJWTPayload } from 'jose';
import type { JWTPayload } from '$lib/types';

export const SALT_ROUNDS = 12;
export const TOKEN_EXPIRY = '30d';
const MIN_JWT_SECRET_BYTES = 32;

function getJwtSecret(secret: string) {
	const jwtSecret = new TextEncoder().encode(secret);

	if (jwtSecret.length < MIN_JWT_SECRET_BYTES) {
		throw new Error(`JWT secret must be at least ${MIN_JWT_SECRET_BYTES} bytes long`);
	}

	return jwtSecret;
}

function validateTokenPayload(payload: { sub: number; username: string }) {
	if (!Number.isSafeInteger(payload.sub) || payload.sub <= 0) {
		throw new Error('Token payload sub must be a safe integer greater than 0');
	}

	if (typeof payload.username !== 'string' || payload.username.trim().length === 0) {
		throw new Error('Token payload username must be a non-empty string');
	}
}

export async function hashPin(pin: string) {
	return bcrypt.hash(pin, SALT_ROUNDS);
}

export async function verifyPin(pin: string, hash: string) {
	return bcrypt.compare(pin, hash);
}

export async function signToken(payload: { sub: number; username: string }, secret: string) {
	validateTokenPayload(payload);
	const jwtSecret = getJwtSecret(secret);

	return new SignJWT({ username: payload.username })
		.setProtectedHeader({ alg: 'HS256' })
		.setSubject(String(payload.sub))
		.setIssuedAt()
		.setExpirationTime(TOKEN_EXPIRY)
		.sign(jwtSecret);
}

export async function verifyToken(token: string, secret: string): Promise<JWTPayload> {
	const jwtSecret = getJwtSecret(secret);
	const { payload } = await jwtVerify<JoseJWTPayload & { username?: unknown }>(token, jwtSecret, {
		algorithms: ['HS256']
	});

	if (
		typeof payload.sub !== 'string' ||
		typeof payload.username !== 'string' ||
		typeof payload.iat !== 'number' ||
		typeof payload.exp !== 'number'
	) {
		throw new Error('Invalid token payload');
	}

	const sub = Number(payload.sub);

	if (!Number.isSafeInteger(sub) || sub <= 0) {
		throw new Error('Invalid token payload');
	}

	return {
		sub,
		username: payload.username,
		iat: payload.iat,
		exp: payload.exp
	};
}
