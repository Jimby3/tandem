import { describe, test, expect, beforeEach, jest } from '@jest/globals';
import crypto from 'crypto';

const mockGetAuthUrl = jest.fn();
const mockHandleOAuthCallback = jest.fn();
const mockDisconnectCalendar = jest.fn();
const mockCalendarToken = {
  findOne: jest.fn(),
};
const mockDb = {
  query: jest.fn(),
};

jest.unstable_mockModule('../../../services/calendarService.js', () => ({
  getAuthUrl: mockGetAuthUrl,
  handleOAuthCallback: mockHandleOAuthCallback,
  disconnectCalendar: mockDisconnectCalendar,
}));

jest.unstable_mockModule('../../../models/CalendarToken.js', () => ({
  default: mockCalendarToken,
}));

jest.unstable_mockModule('../../../config/database.js', () => ({
  default: mockDb,
}));

const oauthModule = await import('../../../api/calendar/oauth.js');
const router = oauthModule.default;
const callbackLayer = router.stack.find(
  (layer) => layer.route?.path === '/callback' && layer.route.methods.get
);
const connectLayer = router.stack.find(
  (layer) => layer.route?.path === '/connect' && layer.route.methods.post
);

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    html: '',
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    send(payload) {
      this.html = payload;
      return this;
    },
  };
}

describe('Calendar OAuth API', () => {
  const fixedNow = 1735689600000;
  const stateSecret = 'test-oauth-secret';

  function createStateToken(userId, timezone = null, issuedAt = fixedNow) {
    const nonce = 'abcd1234abcd1234abcd1234abcd1234';
    const tz = typeof timezone === 'string' ? timezone : '';
    const payload = `${userId}:${nonce}:${issuedAt}:${tz}`;
    const signature = crypto
      .createHmac('sha256', stateSecret)
      .update(payload)
      .digest('hex');
    return `${nonce}.${issuedAt}.${signature}`;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAuthUrl.mockReturnValue('https://accounts.google.com/o/oauth2/auth?state=...');
    mockHandleOAuthCallback.mockResolvedValue({ id: 1 });
    mockDisconnectCalendar.mockResolvedValue(true);
    process.env.OAUTH_STATE_SECRET = stateSecret;
    jest.spyOn(Date, 'now').mockReturnValue(fixedNow);
  });

  test('connect passes timezone through to service auth URL builder', async () => {
    const req = {
      user: { id: 123 },
      body: { timezone: 'Europe/London' },
      session: {},
    };
    const res = createMockRes();

    const connectHandler = connectLayer.route.stack[1].handle;
    await connectHandler(req, res);

    expect(res.statusCode).toBe(200);
    expect(mockGetAuthUrl).toHaveBeenCalledTimes(1);
    expect(mockGetAuthUrl.mock.calls[0][0]).toBe(123);
    expect(mockGetAuthUrl.mock.calls[0][1]).toMatch(/^[a-f0-9]{32}\.[0-9]+\.[a-f0-9]{64}$/);
    expect(mockGetAuthUrl.mock.calls[0][2]).toBe('Europe/London');
  });

  test('callback rejects malformed state', async () => {
    const req = {
      query: { code: 'abc', state: 'not-json' },
      session: { oauthCsrf: 'csrf', oauthUserId: 1 },
    };
    const res = createMockRes();

    await callbackLayer.route.stack[0].handle(req, res);

    expect(res.statusCode).toBe(400);
    expect(res.html).toContain('Invalid State');
    expect(mockHandleOAuthCallback).not.toHaveBeenCalled();
  });

  test('callback rejects invalid/expired state token', async () => {
    const req = {
      query: {
        code: 'abc',
        state: JSON.stringify({ userId: 42, csrf: 'invalid-token', timezone: 'Asia/Tokyo' }),
      },
    };
    const res = createMockRes();

    await callbackLayer.route.stack[0].handle(req, res);

    expect(res.statusCode).toBe(403);
    expect(res.html).toContain('OAuth validation failed or expired');
    expect(mockHandleOAuthCallback).not.toHaveBeenCalled();
  });

  test('callback rejects malformed signed token', async () => {
    const req = {
      query: {
        code: 'abc',
        state: JSON.stringify({ userId: 7, csrf: 'bad.token', timezone: 'Asia/Tokyo' }),
      },
    };
    const res = createMockRes();

    await callbackLayer.route.stack[0].handle(req, res);

    expect(res.statusCode).toBe(403);
    expect(res.html).toContain('Security Validation Failed');
    expect(mockHandleOAuthCallback).not.toHaveBeenCalled();
  });

  test('callback accepts valid csrf and forwards timezone', async () => {
    const signedState = createStateToken(42, 'Asia/Tokyo');
    const req = {
      query: {
        code: 'abc',
        state: JSON.stringify({ userId: 42, csrf: signedState, timezone: 'Asia/Tokyo' }),
      },
      get: () => null,
    };
    const res = createMockRes();

    await callbackLayer.route.stack[0].handle(req, res);

    expect(res.statusCode).toBe(200);
    expect(mockHandleOAuthCallback).toHaveBeenCalledWith('abc', 42, 'Asia/Tokyo');
  });
});
