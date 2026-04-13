import { formatScheduleDate } from './countdown.js';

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
return formatScheduleDate(proposedTime, { locale, timeZone });
}
