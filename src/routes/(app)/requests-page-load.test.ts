import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.hoisted(() => vi.fn());

const { load } = await import('./requests/+page.js');
type RequestsPageLoadResult = Awaited<ReturnType<typeof load>>;

function expectPageData(result: RequestsPageLoadResult) {
	expect(result).toBeDefined();
	if (result === undefined) {
		throw new Error('Expected requests load to return data');
	}
	return result;
}

describe('requests page load', () => {
	beforeEach(() => {
		fetchMock.mockReset();
	});

	it('returns scoring, schedule, and deletion request queues when requests succeed', async () => {
		const scoringPayload = [
			{
				id: 3,
				title: 'Board games',
				description: null,
				effort_level: 'low',
				location_type: 'home',
				status: 'scoring',
				created_by: 1,
				duration_minutes: null,
				photo_url: null,
				scheduled_for: null,
				completed_at: null,
				archived_at: null,
				created_at: '2025-12-31T12:00:00.000Z',
				updated_at: '2025-12-31T12:00:00.000Z',
				tags: [],
				avg_score: null,
				score_count: 0,
				my_score: null,
				partner_score: null
			}
		];

		const pendingPayload = [
			{
				id: 1,
				activity_id: 22,
				activity_title: 'Picnic',
				proposed_by: 9,
				proposed_time: '2026-01-01T12:00:00.000Z',
				status: 'pending',
				proposer_calendar_event_id: null,
				partner_calendar_event_id: null,
				created_at: '2025-12-31T12:00:00.000Z'
			}
		];

		const outgoingPayload = [
			{
				id: 2,
				activity_id: 23,
				activity_title: 'Movie night',
				proposed_by: 7,
				proposed_time: '2026-01-02T18:00:00.000Z',
				status: 'pending',
				proposer_calendar_event_id: null,
				partner_calendar_event_id: null,
				created_at: '2025-12-31T14:00:00.000Z'
			}
		];

		const deletionRequestsPayload = [
			{
				id: 5,
				activity_id: 22,
				activity_title: 'Picnic',
				requested_by: 9,
				status: 'pending',
				created_at: '2025-12-31T13:00:00.000Z'
			}
		];

		const myDeletionRequestsPayload = [
			{
				id: 6,
				activity_id: 23,
				activity_title: 'Movie night',
				requested_by: 7,
				status: 'pending',
				created_at: '2025-12-31T14:30:00.000Z'
			}
		];

		fetchMock
			.mockResolvedValueOnce({
				ok: true,
				json: vi.fn().mockResolvedValueOnce(scoringPayload)
			})
			.mockResolvedValueOnce({
				ok: true,
				json: vi.fn().mockResolvedValueOnce(pendingPayload)
			})
			.mockResolvedValueOnce({
				ok: true,
				json: vi.fn().mockResolvedValueOnce(outgoingPayload)
			})
			.mockResolvedValueOnce({
				ok: true,
				json: vi.fn().mockResolvedValueOnce(deletionRequestsPayload)
			})
			.mockResolvedValueOnce({
				ok: true,
				json: vi.fn().mockResolvedValueOnce(myDeletionRequestsPayload)
			});

		const result = expectPageData(await load({ fetch: fetchMock } as never));
		expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/activities/scoring');
		expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/schedules/pending');
		expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/schedules/outgoing');
		expect(fetchMock).toHaveBeenNthCalledWith(4, '/api/deletion-requests/pending');
		expect(fetchMock).toHaveBeenNthCalledWith(5, '/api/deletion-requests/mine');

		expect(result.scoringQueue).toHaveLength(1);
		expect(result.scoringQueue[0]).toMatchObject({ id: 3, title: 'Board games', status: 'scoring' });
		expect(result.scoringQueue[0]?.created_at).toBeInstanceOf(Date);
		expect(result.scoringQueue[0]?.updated_at).toBeInstanceOf(Date);

		expect(result.pendingSchedules).toHaveLength(1);
		expect(result.pendingSchedules[0]).toMatchObject({ id: 1, activity_title: 'Picnic' });
		expect(result.pendingSchedules[0]?.proposed_time).toBeInstanceOf(Date);
		expect(result.pendingSchedules[0]?.created_at).toBeInstanceOf(Date);

		expect(result.outgoingSchedules).toHaveLength(1);
		expect(result.outgoingSchedules[0]).toMatchObject({ id: 2, activity_title: 'Movie night' });
		expect(result.outgoingSchedules[0]?.proposed_time).toBeInstanceOf(Date);
		expect(result.outgoingSchedules[0]?.created_at).toBeInstanceOf(Date);

		expect(result.deletionRequests).toEqual(deletionRequestsPayload);
		expect(result.myDeletionRequests).toEqual(myDeletionRequestsPayload);
	});

	it('falls back to empty arrays when requests fail', async () => {
		fetchMock
			.mockResolvedValueOnce({
				ok: false
			})
			.mockRejectedValueOnce(new Error('network failed'));

		for (let index = 0; index < 3; index += 1) {
			fetchMock.mockResolvedValueOnce({ ok: false });
		}

		await expect(load({ fetch: fetchMock } as never)).resolves.toEqual({
			scoringQueue: [],
			pendingSchedules: [],
			outgoingSchedules: [],
			deletionRequests: [],
			myDeletionRequests: []
		});
		expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/activities/scoring');
		expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/schedules/pending');
		expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/schedules/outgoing');
		expect(fetchMock).toHaveBeenNthCalledWith(4, '/api/deletion-requests/pending');
		expect(fetchMock).toHaveBeenNthCalledWith(5, '/api/deletion-requests/mine');
	});
});
