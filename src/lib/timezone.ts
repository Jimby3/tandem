type TimeZoneLabelOptions = {
	locale?: string;
	timeZone?: string;
};

function resolveTimeZone(timeZone: string | undefined) {
	if (timeZone) {
		return timeZone;
	}

	return Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
}

export function formatTimeZoneLabel(
	date: Date = new Date(),
	{ locale = 'en-US', timeZone }: TimeZoneLabelOptions = {}
) {
	const resolvedTimeZone = resolveTimeZone(timeZone);
	const timeZonePart = new Intl.DateTimeFormat(locale, {
		timeZone: resolvedTimeZone,
		timeZoneName: 'short'
	})
		.formatToParts(date)
		.find((part) => part.type === 'timeZoneName')?.value;

	if (!timeZonePart || timeZonePart === resolvedTimeZone) {
		return resolvedTimeZone;
	}

	return `${timeZonePart} · ${resolvedTimeZone}`;
}
