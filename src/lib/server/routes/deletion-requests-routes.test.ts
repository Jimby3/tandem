import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
getPendingDeletionRequests: vi.fn(),
getDeletionRequestsForApproval: vi.fn(),
getMyDeletionRequests: vi.fn(),
createDeletionRequest: vi.fn(),
resolveDeletionRequest: vi.fn(),
emit: vi.fn()
}));

vi.mock('$lib/server/services/deletionRequests.js', () => ({
getPendingDeletionRequests: mocks.getPendingDeletionRequests,
getDeletionRequestsForApproval: mocks.getDeletionRequestsForApproval,
getMyDeletionRequests: mocks.getMyDeletionRequests,
createDeletionRequest: mocks.createDeletionRequest,
resolveDeletionRequest: mocks.resolveDeletionRequest
}));

vi.mock('$lib/server/socket.js', () => ({
emit: mocks.emit
}));

const { GET, POST } = await import('../../../routes/api/deletion-requests/+server.js');
const { PATCH } = await import('../../../routes/api/deletion-requests/[id]/+server.js');
const { GET: getPendingForApprovalRoute } = await import(
	'../../../routes/api/deletion-requests/pending/+server.js'
);
const { GET: getMineRoute } = await import('../../../routes/api/deletion-requests/mine/+server.js');

beforeEach(() => {
mocks.getPendingDeletionRequests.mockReset();
mocks.getDeletionRequestsForApproval.mockReset();
mocks.getMyDeletionRequests.mockReset();
mocks.createDeletionRequest.mockReset();
mocks.resolveDeletionRequest.mockReset();
mocks.emit.mockReset();
});

describe('deletion requests routes', () => {
it('GET returns unauthorized when user is missing', async () => {
const response = await GET({ locals: { user: null } } as never);

expect(response.status).toBe(401);
await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
});

it('GET returns pending deletion requests', async () => {
mocks.getPendingDeletionRequests.mockResolvedValue([{ id: 1, status: 'pending' }]);

const response = await GET({
locals: { user: { id: 2, username: 'alice' } }
} as never);

expect(response.status).toBe(200);
await expect(response.json()).resolves.toEqual({ requests: [{ id: 1, status: 'pending' }] });
});

	it('GET /api/deletion-requests/pending returns unauthorized when user is missing', async () => {
		const response = await getPendingForApprovalRoute({
			locals: { user: null }
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('GET /api/deletion-requests/pending returns approval queue for user', async () => {
		mocks.getDeletionRequestsForApproval.mockResolvedValue([{ id: 10, status: 'pending' }]);

		const response = await getPendingForApprovalRoute({
			locals: { user: { id: 2, username: 'alice' } }
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.getDeletionRequestsForApproval).toHaveBeenCalledWith(2);
		await expect(response.json()).resolves.toEqual([{ id: 10, status: 'pending' }]);
	});

	it('GET /api/deletion-requests/mine returns unauthorized when user is missing', async () => {
		const response = await getMineRoute({
			locals: { user: null }
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('GET /api/deletion-requests/mine returns my pending deletion requests', async () => {
		mocks.getMyDeletionRequests.mockResolvedValue([{ id: 11, status: 'pending' }]);

		const response = await getMineRoute({
			locals: { user: { id: 2, username: 'alice' } }
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.getMyDeletionRequests).toHaveBeenCalledWith(2);
		await expect(response.json()).resolves.toEqual([{ id: 11, status: 'pending' }]);
	});

it('POST returns 400 for invalid body', async () => {
const response = await POST({
locals: { user: { id: 2, username: 'alice' } },
request: new Request('http://localhost/api/deletion-requests', {
method: 'POST',
body: JSON.stringify({})
})
} as never);

expect(response.status).toBe(400);
await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
});

it('POST creates deletion request and emits event', async () => {
mocks.createDeletionRequest.mockResolvedValue({ id: 9, activity_id: 12, status: 'pending' });

const response = await POST({
locals: { user: { id: 2, username: 'alice' } },
request: new Request('http://localhost/api/deletion-requests', {
method: 'POST',
body: JSON.stringify({ activityId: 12 })
})
} as never);

expect(response.status).toBe(201);
expect(mocks.createDeletionRequest).toHaveBeenCalledWith({ activityId: 12, requestedBy: 2 });
expect(mocks.emit).toHaveBeenCalledWith('deletionRequestCreated', {
request: { id: 9, activity_id: 12, status: 'pending' }
});
await expect(response.json()).resolves.toEqual({ request: { id: 9, activity_id: 12, status: 'pending' } });
});

	it('POST returns 404 when activity does not exist', async () => {
		const fkError = Object.assign(
			new Error('insert or update on table "deletion_requests" violates foreign key constraint'),
			{
				code: '23503',
				constraint: 'deletion_requests_activity_id_fkey'
			}
		);
		mocks.createDeletionRequest.mockRejectedValue(fkError);

		const response = await POST({
			locals: { user: { id: 2, username: 'alice' } },
			request: new Request('http://localhost/api/deletion-requests', {
				method: 'POST',
				body: JSON.stringify({ activityId: 999 })
			})
		} as never);

		expect(response.status).toBe(404);
		await expect(response.json()).resolves.toEqual({ error: 'Activity not found' });
	});

	it('POST does not mislabel non-activity FK errors', async () => {
		const fkError = Object.assign(new Error('requester foreign key violation'), {
			code: '23503',
			constraint: 'deletion_requests_requested_by_user_id_fkey'
		});
		mocks.createDeletionRequest.mockRejectedValue(fkError);

		await expect(
			POST({
				locals: { user: { id: 2, username: 'alice' } },
				request: new Request('http://localhost/api/deletion-requests', {
					method: 'POST',
					body: JSON.stringify({ activityId: 999 })
				})
			} as never)
		).rejects.toBe(fkError);
	});

it('PATCH /api/deletion-requests/[id] returns 400 for invalid path id', async () => {
const response = await PATCH({
locals: { user: { id: 2, username: 'alice' } },
params: { id: 'abc' },
request: new Request('http://localhost/api/deletion-requests/abc', {
method: 'PATCH',
body: JSON.stringify({ status: 'approved' })
})
} as never);

expect(response.status).toBe(400);
await expect(response.json()).resolves.toEqual({ error: 'Invalid deletion request id' });
});

it('PATCH resolves deletion request and emits event', async () => {
mocks.resolveDeletionRequest.mockResolvedValue({ id: 9, status: 'approved' });

const response = await PATCH({
locals: { user: { id: 2, username: 'alice' } },
params: { id: '9' },
request: new Request('http://localhost/api/deletion-requests/9', {
method: 'PATCH',
body: JSON.stringify({ status: 'approved' })
})
} as never);

expect(response.status).toBe(200);
expect(mocks.resolveDeletionRequest).toHaveBeenCalledWith({
	requestId: 9,
	status: 'approved',
	resolvedBy: 2
});
expect(mocks.emit).toHaveBeenCalledWith('deletionRequestResolved', {
request: { id: 9, status: 'approved' }
});
await expect(response.json()).resolves.toEqual({ request: { id: 9, status: 'approved' } });
});

	it('PATCH returns 403 when user tries to resolve their own deletion request', async () => {
		mocks.resolveDeletionRequest.mockRejectedValue(new Error('Cannot resolve your own deletion request'));

		const response = await PATCH({
			locals: { user: { id: 2, username: 'alice' } },
			params: { id: '9' },
			request: new Request('http://localhost/api/deletion-requests/9', {
				method: 'PATCH',
				body: JSON.stringify({ status: 'approved' })
			})
		} as never);

		expect(response.status).toBe(403);
		await expect(response.json()).resolves.toEqual({ error: 'Cannot resolve your own deletion request' });
	});
});
