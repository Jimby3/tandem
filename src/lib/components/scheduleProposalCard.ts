import { formatScheduleDate } from './countdown.js';
import { formatTimeZoneLabel } from '$lib/timezone.js';

type ProposedDateFormatOptions = {
locale?: string;
timeZone?: string;
};

export function getProposalDirectionLabel(isIncoming: boolean) {
return isIncoming ? 'Incoming from partner' : 'Outgoing from you';
}

export function getPendingStatusLabel() {
return 'Pending';
}

export function formatProposedDate(
proposedTime: Date,
{ locale = 'en-US', timeZone }: ProposedDateFormatOptions = {}
) {
const formattedDate = formatScheduleDate(proposedTime, { locale, timeZone });
const timeZoneLabel = formatTimeZoneLabel(proposedTime, { locale, timeZone });
return `${formattedDate} (${timeZoneLabel})`;
}

type ProposedTimeInputOptions = {
	timeZone?: string;
};

export function formatProposedTimeForInput(
	proposedTime: Date,
	{ timeZone }: ProposedTimeInputOptions = {}
): string {
	const opts: Intl.DateTimeFormatOptions = {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
		...(timeZone !== undefined ? { timeZone } : {})
	};
	// Use 'en-US' locale to ensure zero-padded ASCII digits in the parts.
	// Other locales (e.g. ar-EG) could produce non-ASCII numerals like ٠٦.
	// Since we use formatToParts with named types, locale order doesn't matter;
	// the pin is solely to guarantee ASCII digit output.
	const parts = new Intl.DateTimeFormat('en-US', opts).formatToParts(proposedTime);
	const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
	// V8/ICU bug: midnight in `hour12: false` mode can return '24' instead of '00' on some platforms.
	// Minor edge case: if ICU rounds 23:59:59.999 up to 24:00, the day part would still show
	// the original day — but this won't occur in practice for whole-minute schedule times.
	const hour = get('hour') === '24' ? '00' : get('hour');
	return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
}
