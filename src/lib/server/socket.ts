export type SocketEvent =
	| 'activityCreated'
	| 'activityUpdated'
	| 'activityDeleted'
	| 'scoreCast'
	| 'deletionRequestCreated'
	| 'deletionRequestResolved'
	| 'scheduleProposed'
	| 'scheduleConfirmed'
	| 'scheduleCancelled'
	| 'scheduleAutoCompleted'
	| 'decisionSessionUpdated'
	| 'decisionVoteCast'
	| 'decisionSessionComplete';

export function emit(event: SocketEvent, data: unknown): void {
	globalThis._tandemIO?.emit(event, data);
}
