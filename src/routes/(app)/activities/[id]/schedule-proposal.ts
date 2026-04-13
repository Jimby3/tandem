export type ScheduleProposalPayload = {
	activity_id: number;
	proposed_time: string;
};

export function buildScheduleProposalPayload(
	activityId: number,
	proposedTime: string
): ScheduleProposalPayload | null {
	const trimmedProposedTime = proposedTime.trim();
	if (trimmedProposedTime.length === 0) {
		return null;
	}

	const parsedProposedTime = new Date(trimmedProposedTime);
	if (Number.isNaN(parsedProposedTime.getTime())) {
		return null;
	}

	return {
		activity_id: activityId,
		proposed_time: parsedProposedTime.toISOString()
	};
}
