import { jest } from '@jest/globals';

const mockSetVapidDetails = jest.fn();
const mockSendNotification = jest.fn();

jest.unstable_mockModule('web-push', () => ({
  default: {
    setVapidDetails: mockSetVapidDetails,
    sendNotification: mockSendNotification,
  },
}));

jest.unstable_mockModule('../../src/config/env.js', () => ({
  config: {
    push: {
      vapidPublicKey: 'test-public-key',
      vapidPrivateKey: 'test-private-key',
      vapidContact: 'mailto:test@example.com',
    },
  },
}));

describe('pushService non-blocking behavior', () => {
  test('does not throw on push failure', async () => {
    const pushService = await import('../../src/services/pushService.js');
    mockSendNotification.mockRejectedValueOnce(new Error('push failed'));

    await expect(pushService.sendPushNotification({
      endpoint: 'https://example.invalid/subscription',
      keys: { p256dh: 'x', auth: 'y' },
    }, { title: 'hi' })).resolves.toEqual(
      expect.objectContaining({
        sent: false,
      })
    );
  });

  test('classifies transport failures without throwing through caller boundary', async () => {
    const pushService = await import('../../src/services/pushService.js');
    const err = new Error('Gone');
    err.statusCode = 410;
    mockSendNotification.mockRejectedValueOnce(err);

    const result = await pushService.sendPushNotification({
      endpoint: 'https://example.invalid/subscription',
      keys: { p256dh: 'x', auth: 'y' },
    }, { title: 'bye' });

    expect(result).toEqual(expect.objectContaining({
      sent: false,
      classification: expect.stringMatching(/invalid|expired|gone/i),
    }));
  });
});
