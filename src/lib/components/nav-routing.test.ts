import { describe, expect, it } from 'vitest';
import { getTabAriaCurrent, isTabActive } from './nav-routing.js';

describe('NavBar routing helpers', () => {
	it('marks home tab active only on root pathname', () => {
		expect(isTabActive('/', '/')).toBe(true);
		expect(isTabActive('/activities', '/')).toBe(false);
	});

	it('marks non-root tabs active for exact and nested routes only', () => {
		expect(isTabActive('/activities', '/activities')).toBe(true);
		expect(isTabActive('/activities/upcoming', '/activities')).toBe(true);
		expect(isTabActive('/activities-archive', '/activities')).toBe(false);
	});

	it('returns aria-current page only for the active tab', () => {
		expect(getTabAriaCurrent('/requests', '/requests')).toBe('page');
		expect(getTabAriaCurrent('/requests/123', '/requests')).toBe('page');
		expect(getTabAriaCurrent('/activities', '/requests')).toBeUndefined();
	});
});
