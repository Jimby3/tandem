const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const defaultDateFormatter = new Intl.DateTimeFormat('en-US', {
	weekday: 'short',
	month: 'short',
	day: 'numeric',
	hour: 'numeric',
	minute: '2-digit'
});

type ScheduleDateFormatOptions = {
	locale?: string;
	timeZone?: string;
};

export function formatScheduleDate(
	proposedTime: Date,
	{ locale = 'en-US', timeZone }: ScheduleDateFormatOptions = {}
) {
	if (locale === 'en-US' && !timeZone) {
		return defaultDateFormatter.format(proposedTime);
	}

	return new Intl.DateTimeFormat(locale, {
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
		timeZone
	}).format(proposedTime);
}

export function formatCountdown(proposedTime: Date, now = new Date()) {
	const remainingMs = proposedTime.getTime() - now.getTime();
	if (remainingMs <= 0) {
		return 'Now!';
	}

	if (remainingMs >= DAY_MS) {
		const days = Math.floor(remainingMs / DAY_MS);
		const hours = Math.floor((remainingMs % DAY_MS) / HOUR_MS);
		return `${days}d ${hours}h`;
	}

	if (remainingMs >= HOUR_MS) {
		const hours = Math.floor(remainingMs / HOUR_MS);
		const minutes = Math.floor((remainingMs % HOUR_MS) / MINUTE_MS);
		return `${hours}h ${minutes}m`;
	}

	const minutes = Math.max(1, Math.ceil(remainingMs / MINUTE_MS));
	return `${minutes}m`;
}
