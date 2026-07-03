export interface User {
	id: number;
	username: string;
	created_at: Date;
}

export interface JWTPayload {
	sub: number;
	username: string;
	iat: number;
	exp: number;
}

export type ActivityStatus = 'scoring' | 'ready' | 'scheduled' | 'done' | 'archived';
export type EffortLevel = 'low' | 'medium' | 'high';
export type LocationType = 'home' | 'out';

export interface Activity {
	id: number;
	title: string;
	description: string | null;
	effort_level: EffortLevel;
	location_type: LocationType;
	is_repeatable?: boolean;
	status: ActivityStatus;
	created_by: number;
	duration_minutes: number | null;
	photo_url: string | null;
	scheduled_for: Date | null;
	completed_at: Date | null;
	archived_at: Date | null;
	created_at: Date;
	updated_at: Date;
	tags: string[];
	avg_score: number | null;
	score_count: number;
	my_score: number | null;
	partner_score: number | null;
}

export interface CreateActivityInput {
	title: string;
	description?: string | null;
	effort_level: EffortLevel;
	location_type: LocationType;
	is_repeatable?: boolean;
	status?: ActivityStatus;
	created_by: number;
	duration_minutes?: number | null;
	photo_url?: string | null;
	scheduled_for?: Date | string | null;
	tags?: string[];
}

export interface UpdateActivityInput {
	title?: string;
	description?: string | null;
	effort_level?: EffortLevel;
	location_type?: LocationType;
	is_repeatable?: boolean;
	status?: ActivityStatus;
	duration_minutes?: number | null;
	photo_url?: string | null;
	scheduled_for?: Date | string | null;
	completed_at?: Date | string | null;
	archived_at?: Date | string | null;
	tags?: string[];
}

export interface ActivityFilters {
	effort_level?: EffortLevel;
	location_type?: LocationType;
	status?: ActivityStatus;
	tags?: string[];
}

export type ScheduleStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'completed';

export interface Schedule {
	id: number;
	activity_id: number;
	activity_title?: string;
	proposed_by: number;
	proposed_time: Date;
	status: ScheduleStatus;
	proposer_calendar_event_id: string | null;
	partner_calendar_event_id: string | null;
	created_at: Date;
}

export interface DecisionItem {
	id: number;
	session_id: number;
	mode: string;
	item_id: number | null;
	item_data: Record<string, unknown>;
	round: number;
	votes: number;
	eliminated: boolean;
}

export interface DecisionSession {
	id: number;
	mode: string;
	filters: Record<string, unknown>;
	status: 'active' | 'complete';
	winner_data: Record<string, unknown> | null;
	created_at: Date;
	items: DecisionItem[];
}

export interface DecisionModeServer {
	type: string;
	label: string;
	fetchItems(filters: Record<string, unknown>): Promise<Omit<DecisionItem, 'id' | 'session_id'>[]>;
	onWinner(winner: DecisionItem): Promise<void>;
}
