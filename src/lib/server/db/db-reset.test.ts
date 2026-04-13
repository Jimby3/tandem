import { describe, expect, it } from 'vitest';
import { getDbResetSafetyError, quoteSqlIdentifier } from '../../../../scripts/db-reset.js';

describe('getDbResetSafetyError', () => {
	it('requires ALLOW_DB_RESET=true', () => {
		expect(
			getDbResetSafetyError(['node', 'scripts/db-reset.ts', '--confirm'], {
				NODE_ENV: 'development',
				ALLOW_DB_RESET: 'false'
			})
		).toBe('Refusing to reset the database without ALLOW_DB_RESET=true');
	});

	it('allows reset when the safety gate is enabled', () => {
		expect(
			getDbResetSafetyError(['node', 'scripts/db-reset.ts', '--confirm'], {
				NODE_ENV: 'development',
				ALLOW_DB_RESET: 'true'
			})
		).toBeNull();
	});

	it('keeps the production guard', () => {
		expect(
			getDbResetSafetyError(['node', 'scripts/db-reset.ts', '--confirm'], {
				NODE_ENV: 'production',
				ALLOW_DB_RESET: 'true'
			})
		).toBe('Refusing to reset the production database');
	});
});

describe('quoteSqlIdentifier', () => {
	it('escapes embedded double quotes for SQL identifiers', () => {
		expect(quoteSqlIdentifier('tandem"user')).toBe('"tandem""user"');
	});
});
