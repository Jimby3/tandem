import type { PageLoad } from './$types';

type UserSettingsProfile = {
	id: number;
	username: string;
	notifications_enabled: boolean;
	has_calendar: boolean;
	partner_username: string | null;
};

export const load: PageLoad = async ({ fetch, url }) => {
	const calendarError = url.searchParams.get('error');
	const calendarSuccess = url.searchParams.get('calendar') === 'connected';

	let response: Response;
	try {
		response = await fetch('/api/me');
	} catch {
		return { user: null, calendarConnected: false, calendarError, calendarSuccess };
	}

	if (!response.ok) {
		return { user: null, calendarConnected: false, calendarError, calendarSuccess };
	}

	const user = (await response.json()) as UserSettingsProfile;
	return {
		user,
		calendarConnected: user.has_calendar,
		calendarError,
		calendarSuccess
	};
};
