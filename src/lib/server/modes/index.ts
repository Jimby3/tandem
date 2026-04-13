import type { DecisionModeServer } from '$lib/types';
import { activitiesMode } from './activitiesMode.js';
import { watchMode } from './watchMode.js';

export const modeRegistry: Record<string, DecisionModeServer> = {
	activities: activitiesMode,
	watch: watchMode
};

export function getMode(type: string): DecisionModeServer {
	const mode = modeRegistry[type];
	if (!mode) {
		throw new Error(`Unknown decision mode: ${type}`);
	}
	return mode;
}

export function listModes(): DecisionModeServer[] {
	return Object.values(modeRegistry);
}
