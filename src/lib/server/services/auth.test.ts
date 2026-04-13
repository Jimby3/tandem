import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';

const { hashPin, signToken, verifyPin, verifyToken } = await import('./auth.js');

describe('auth service', () => {
	const secret = 'test-secret-test-secret-test-secret';
	const otherSecret = 'other-secret-other-secret-other';
	const shortSecret = 'short-secret';

	it('hashPin and verifyPin succeed for the same pin', async () => {
		const hash = await hashPin('1234');

		expect(hash).not.toBe('1234');
		await expect(verifyPin('1234', hash)).resolves.toBe(true);
	});

	it('verifyPin rejects a mismatched pin', async () => {
		const hash = await hashPin('1234');

		await expect(verifyPin('9999', hash)).resolves.toBe(false);
	});

	it('signToken and verifyToken succeed', async () => {
		const token = await signToken({ sub: 42, username: 'alice' }, secret);
		const payload = await verifyToken(token, secret);

		expect(payload).toMatchObject({ sub: 42, username: 'alice' });
	});

	it('verifyToken rejects a token signed with a different secret', async () => {
		const token = await signToken({ sub: 42, username: 'alice' }, secret);

		await expect(verifyToken(token, otherSecret)).rejects.toThrow();
	});

	it('signToken rejects a short secret', async () => {
		await expect(signToken({ sub: 42, username: 'alice' }, shortSecret)).rejects.toThrow(
			'JWT secret must be at least 32 bytes long'
		);
	});

	it('signToken rejects a non-positive sub', async () => {
		await expect(signToken({ sub: 0, username: 'alice' }, secret)).rejects.toThrow(
			'Token payload sub must be a safe integer greater than 0'
		);
	});

	it('signToken rejects an unsafe sub', async () => {
		await expect(signToken({ sub: Number.MAX_SAFE_INTEGER + 1, username: 'alice' }, secret)).rejects.toThrow(
			'Token payload sub must be a safe integer greater than 0'
		);
	});

	it('signToken rejects an empty username', async () => {
		await expect(signToken({ sub: 42, username: '   ' }, secret)).rejects.toThrow(
			'Token payload username must be a non-empty string'
		);
	});

	it('verifyToken rejects a short secret', async () => {
		const token = await signToken({ sub: 42, username: 'alice' }, secret);

		await expect(verifyToken(token, shortSecret)).rejects.toThrow(
			'JWT secret must be at least 32 bytes long'
		);
	});

	it('verifyToken rejects a tampered token', async () => {
		const token = await signToken({ sub: 42, username: 'alice' }, secret);
		const [header, payload, signature] = token.split('.');
		const tamperedPayload = `${payload.slice(0, -1)}x`;
		const tamperedToken = [header, tamperedPayload, signature].join('.');

		await expect(verifyToken(tamperedToken, secret)).rejects.toThrow();
	});

	it('verifyToken rejects invalid numeric sub payloads', async () => {
		const token = await new SignJWT({ username: 'alice' })
			.setProtectedHeader({ alg: 'HS256' })
			.setSubject('abc')
			.setIssuedAt()
			.setExpirationTime('30d')
			.sign(new TextEncoder().encode(secret));

		await expect(verifyToken(token, secret)).rejects.toThrow('Invalid token payload');
	});
});
