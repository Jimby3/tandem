import { jest } from '@jest/globals';

const mockQuery = jest.fn();
const mockCreateNotification = jest.fn();
const mockSendImmediatePushToUser = jest.fn();

jest.unstable_mockModule('../../src/config/database.js', () => ({
  default: {
    query: mockQuery,
  },
}));

jest.unstable_mockModule('../../src/services/notificationService.js', () => ({
  createNotification: mockCreateNotification,
  sendImmediatePushToUser: mockSendImmediatePushToUser,
}));

const digestService = await import('../../src/services/digestService.js');

describe('digestService daily digest behavior', () => {
  beforeEach(() => {
    digestService.__resetDigestStateForTests();
    mockQuery.mockReset();
    mockCreateNotification.mockReset();
    mockSendImmediatePushToUser.mockReset();
    mockCreateNotification.mockResolvedValue({ id: 1 });
    mockSendImmediatePushToUser.mockResolvedValue({ sent: true });
  });

  test('NOTIF-03/NOTIF-04: sends one daily digest per user-local morning combining scoring + new-idea events', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          { id: 1, timezone: 'America/New_York' },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          { id: 11, title: 'Bowling Night' },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          { id: 21, title: 'Stargazing' },
        ],
      });

    await digestService.runDailyDigest(new Date('2026-06-12T12:15:00.000Z'));

    expect(mockCreateNotification).toHaveBeenCalledTimes(1);
    expect(mockCreateNotification).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        type: 'daily_digest',
        message: expect.stringContaining('Bowling Night'),
      })
    );
    expect(mockCreateNotification).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        message: expect.stringContaining('Stargazing'),
      })
    );
  });

  test('NOTIF-08: repeated digest runs for same local window do not create duplicate active unread rows', async () => {
    mockQuery
      .mockResolvedValue({ rows: [{ id: 1, timezone: 'UTC' }] });

    await digestService.runDailyDigest(new Date('2026-06-12T08:00:00.000Z'));
    await digestService.runDailyDigest(new Date('2026-06-12T08:30:00.000Z'));

    const digestWrites = mockCreateNotification.mock.calls.filter(
      (call) => call?.[1]?.type === 'daily_digest'
    );
    expect(digestWrites).toHaveLength(1);
  });
});
