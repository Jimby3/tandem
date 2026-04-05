import { jest } from '@jest/globals';

const mockOAuth2Client = {
  setCredentials: jest.fn(),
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
  isExpired: jest.fn(),
  update: jest.fn(),
};

jest.unstable_mockModule('googleapis', () => ({ google: mockGoogle }));
jest.unstable_mockModule('../src/config/database.js', () => ({ default: mockDb }));
jest.unstable_mockModule('../src/models/CalendarToken.js', () => ({ default: mockCalendarToken }));

const { createCalendarEvent } = await import('../src/services/calendarService.js');

describe('calendarService createCalendarEvent contract', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCalendarToken.findOne.mockResolvedValue({
      access_token: 'token',
      refresh_token: 'refresh',
      expiry: new Date(Date.now() + 60 * 60 * 1000),
    });
    mockCalendarToken.isExpired.mockReturnValue(false);
    mockDb.query.mockResolvedValue({ rows: [{ timezone: 'America/New_York' }] });
    mockCalendar.events.insert.mockResolvedValue({ data: { id: 'created-event' } });
  });

  test('uses plain activity title, description, explicit timezone and location when present', async () => {
    await createCalendarEvent(1, {
      title: 'Board Game Night',
      description: 'Bring snacks',
      startTime: '2026-04-20T19:00:00.000Z',
      endTime: '2026-04-20T21:00:00.000Z',
      address: '456 Fun St',
    });

    const payload = mockCalendar.events.insert.mock.calls[0][0].requestBody;
    expect(payload.summary).toBe('Board Game Night');
    expect(payload.description).toBe('Bring snacks');
    expect(payload.location).toBe('456 Fun St');
    expect(payload.start.timeZone).toBe('America/New_York');
    expect(payload.end.timeZone).toBe('America/New_York');
  });

  test('defaults end time to +1 hour when missing', async () => {
    await createCalendarEvent(2, {
      title: 'Coffee Break',
      description: '',
      startTime: '2026-05-01T10:30:00.000Z',
    });

    const payload = mockCalendar.events.insert.mock.calls[0][0].requestBody;
    expect(new Date(payload.end.dateTime).toISOString()).toBe('2026-05-01T11:30:00.000Z');
  });

  test('omits location when address is empty', async () => {
    await createCalendarEvent(3, {
      title: 'Walk',
      description: 'Neighborhood loop',
      startTime: '2026-05-10T08:00:00.000Z',
      endTime: '2026-05-10T09:00:00.000Z',
      address: '',
    });

    const payload = mockCalendar.events.insert.mock.calls[0][0].requestBody;
    expect(Object.prototype.hasOwnProperty.call(payload, 'location')).toBe(false);
  });
});
