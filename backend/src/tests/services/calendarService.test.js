// backend/src/tests/services/calendarService.test.js
import { jest } from '@jest/globals';

// Mock dependencies before importing service
const mockOAuth2Client = {
  generateAuthUrl: jest.fn(),
  getToken: jest.fn(),
  setCredentials: jest.fn(),
  refreshAccessToken: jest.fn(),
};

const mockCalendar = {
  events: {
    insert: jest.fn(),
  },
};

const mockGoogle = {
  auth: {
    OAuth2: jest.fn(() => mockOAuth2Client),
  },
  calendar: jest.fn(() => mockCalendar),
};

const mockDb = {
  query: jest.fn(),
};

const mockCalendarToken = {
  findOne: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  destroy: jest.fn(),
  isExpired: jest.fn(),
};

jest.unstable_mockModule('googleapis', () => ({ google: mockGoogle }));
jest.unstable_mockModule('../../config/database.js', () => ({ default: mockDb }));
jest.unstable_mockModule('../../models/CalendarToken.js', () => ({ default: mockCalendarToken }));

const { getAuthUrl, handleOAuthCallback, createCalendarEvent, refreshAccessToken } = await import('../../services/calendarService.js');

describe('calendarService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getAuthUrl', () => {
    test('should return OAuth URL with userId and CSRF in state parameter', () => {
      const userId = 123;
      const csrfToken = 'test-csrf-token';
      mockOAuth2Client.generateAuthUrl.mockReturnValue('https://accounts.google.com/o/oauth2/auth?state=...');

      const url = getAuthUrl(userId, csrfToken);

      const generateAuthArgs = mockOAuth2Client.generateAuthUrl.mock.calls[0][0];
      const parsedState = JSON.parse(generateAuthArgs.state);

      expect(mockOAuth2Client.generateAuthUrl).toHaveBeenCalledWith({
        access_type: 'offline',
        scope: ['https://www.googleapis.com/auth/calendar'],
        state: expect.any(String),
        prompt: 'consent',
      });
      expect(parsedState).toEqual({ userId, csrf: csrfToken, timezone: null });
      expect(url).toBe('https://accounts.google.com/o/oauth2/auth?state=...');
    });

    test('should include offline access and calendar scope', () => {
      const userId = 456;
      const csrfToken = 'another-csrf';
      mockOAuth2Client.generateAuthUrl.mockReturnValue('https://mock-url.com');

      getAuthUrl(userId, csrfToken);

      const callArgs = mockOAuth2Client.generateAuthUrl.mock.calls[0][0];
      expect(callArgs.access_type).toBe('offline');
      expect(callArgs.scope).toContain('https://www.googleapis.com/auth/calendar');
      expect(callArgs.prompt).toBe('consent');
    });
  });

  describe('handleOAuthCallback', () => {
    test('should exchange authorization code for tokens and store in DB', async () => {
      const code = 'auth-code-123';
      const userId = 789;
      const timezone = 'America/Los_Angeles';
      const mockTokens = {
        access_token: 'access-123',
        refresh_token: 'refresh-456',
        expiry_date: Date.now() + 3600000, // 1 hour from now
      };

      mockOAuth2Client.getToken.mockResolvedValue({ tokens: mockTokens });
      mockCalendarToken.create.mockResolvedValue({ id: 1, userId });
      mockDb.query.mockResolvedValue({ rows: [] });

      const result = await handleOAuthCallback(code, userId, timezone);

      expect(mockOAuth2Client.getToken).toHaveBeenCalledWith(code);
      expect(mockCalendarToken.create).toHaveBeenCalledWith({
        userId,
        provider: 'google',
        accessToken: mockTokens.access_token,
        refreshToken: mockTokens.refresh_token,
        expiry: expect.any(Date),
      });
      expect(mockDb.query).toHaveBeenCalledWith(
        'UPDATE users SET timezone = $1 WHERE id = $2 AND timezone IS NULL',
        [timezone, userId]
      );
    });

    test('should use expiry_date directly without adding to Date.now()', async () => {
      const code = 'auth-code-456';
      const userId = 999;
      const expiryTimestamp = Date.now() + 7200000; // 2 hours from now
      const mockTokens = {
        access_token: 'access-xyz',
        refresh_token: 'refresh-xyz',
        expiry_date: expiryTimestamp,
      };

      mockOAuth2Client.getToken.mockResolvedValue({ tokens: mockTokens });
      mockCalendarToken.create.mockResolvedValue({ id: 2, userId });
      mockDb.query.mockResolvedValue({ rows: [] });

      await handleOAuthCallback(code, userId);

      const createCall = mockCalendarToken.create.mock.calls[0][0];
      const expiryDate = createCall.expiry;
      
      // Expiry should be the timestamp directly, not Date.now() + timestamp
      expect(expiryDate.getTime()).toBe(expiryTimestamp);
    });

    test('should handle timezone storage only if provided', async () => {
      const code = 'auth-code-789';
      const userId = 111;
      const mockTokens = {
        access_token: 'access-abc',
        refresh_token: 'refresh-abc',
        expiry_date: Date.now() + 3600000,
      };

      mockOAuth2Client.getToken.mockResolvedValue({ tokens: mockTokens });
      mockCalendarToken.create.mockResolvedValue({ id: 3, userId });

      await handleOAuthCallback(code, userId, null);

      expect(mockDb.query).not.toHaveBeenCalled();
    });
  });

  describe('createCalendarEvent', () => {
    test('should use user timezone from database', async () => {
      const userId = 222;
      const eventData = {
        title: 'Test Event',
        description: 'Test Description',
        startTime: new Date('2026-04-15T14:00:00Z'),
        endTime: new Date('2026-04-15T15:00:00Z'),
        address: '123 Test St',
      };

      mockCalendarToken.findOne.mockResolvedValue({
        access_token: 'valid-token',
        refresh_token: 'refresh-token',
        expiry: new Date(Date.now() + 7200000), // 2 hours from now
      });
      mockCalendarToken.isExpired.mockReturnValue(false); // Token not expired
      mockDb.query.mockResolvedValue({ rows: [{ timezone: 'Asia/Tokyo' }] });
      mockCalendar.events.insert.mockResolvedValue({ data: { id: 'event-123' } });

      await createCalendarEvent(userId, eventData);

      expect(mockDb.query).toHaveBeenCalledWith(
        'SELECT timezone FROM users WHERE id = $1',
        [userId]
      );

      const eventInsertCall = mockCalendar.events.insert.mock.calls[0][0];
      expect(eventInsertCall.requestBody.start.timeZone).toBe('Asia/Tokyo');
      expect(eventInsertCall.requestBody.end.timeZone).toBe('Asia/Tokyo');
    });

    test('should default to UTC if no timezone set', async () => {
      const userId = 333;
      const eventData = {
        title: 'Test Event 2',
        startTime: new Date('2026-04-20T10:00:00Z'),
      };

      mockCalendarToken.findOne.mockResolvedValue({
        access_token: 'valid-token',
        refresh_token: 'refresh-token',
        expiry: new Date(Date.now() + 7200000),
      });
      mockCalendarToken.isExpired.mockReturnValue(false); // Token not expired
      mockDb.query.mockResolvedValue({ rows: [{ timezone: null }] });
      mockCalendar.events.insert.mockResolvedValue({ data: { id: 'event-456' } });

      await createCalendarEvent(userId, eventData);

      const eventInsertCall = mockCalendar.events.insert.mock.calls[0][0];
      expect(eventInsertCall.requestBody.start.timeZone).toBe('UTC');
      expect(eventInsertCall.requestBody.end.timeZone).toBe('UTC');
    });
  });

  describe('refreshAccessToken', () => {
    test('refreshes expired token and updates persisted credentials', async () => {
      const userId = 444;
      const oldToken = {
        access_token: 'old-access',
        refresh_token: 'old-refresh',
        expiry: new Date(Date.now() - 60 * 1000),
      };
      const refreshedCredentials = {
        access_token: 'new-access',
        refresh_token: 'new-refresh',
        expiry_date: Date.now() + 3600 * 1000,
      };

      mockCalendarToken.findOne.mockResolvedValue(oldToken);
      mockCalendarToken.isExpired.mockReturnValue(true);
      mockOAuth2Client.refreshAccessToken.mockResolvedValue({ credentials: refreshedCredentials });
      mockCalendarToken.update.mockResolvedValue({
        user_id: userId,
        access_token: 'new-access',
        refresh_token: 'new-refresh',
        expiry: new Date(refreshedCredentials.expiry_date),
      });

      const result = await refreshAccessToken(userId);

      expect(mockOAuth2Client.setCredentials).toHaveBeenCalledWith({
        refresh_token: 'old-refresh',
      });
      expect(mockCalendarToken.update).toHaveBeenCalledWith(userId, {
        accessToken: 'new-access',
        refreshToken: 'new-refresh',
        expiry: expect.any(Date),
      });
      expect(result.access_token).toBe('new-access');
    });
  });
});
