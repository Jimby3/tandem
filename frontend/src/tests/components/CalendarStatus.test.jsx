import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import CalendarStatus from '../../components/Calendar/CalendarStatus';
import * as calendarApi from '../../api/calendar';

vi.mock('../../../src/api/calendar');

describe('CalendarStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('shows not connected state when disconnected', async () => {
    calendarApi.getCalendarStatus.mockResolvedValue({ connected: false });
    render(<CalendarStatus refreshTrigger={0} />);

    await waitFor(() => {
      expect(screen.queryByText('Not Connected')).not.toBeNull();
    });
  });

  test('shows connected state and timezone when connected', async () => {
    calendarApi.getCalendarStatus.mockResolvedValue({
      connected: true,
      connectedAt: '2026-04-01T00:00:00Z',
      timezone: 'Asia/Tokyo',
    });

    render(<CalendarStatus refreshTrigger={0} />);

    await waitFor(() => {
      expect(screen.queryByText('Connected')).not.toBeNull();
      expect(screen.queryByText(/Asia\/Tokyo/i)).not.toBeNull();
    });
  });

  test('shows error state on API failure', async () => {
    calendarApi.getCalendarStatus.mockRejectedValue(new Error('boom'));
    render(<CalendarStatus refreshTrigger={0} />);

    await waitFor(() => {
      expect(screen.queryByText('Unable to fetch calendar status')).not.toBeNull();
    });
  });

  test('refreshes when refreshTrigger changes', async () => {
    calendarApi.getCalendarStatus.mockResolvedValue({ connected: false });
    const { rerender } = render(<CalendarStatus refreshTrigger={0} />);

    await waitFor(() => expect(calendarApi.getCalendarStatus).toHaveBeenCalledTimes(1));
    rerender(<CalendarStatus refreshTrigger={1} />);
    await waitFor(() => expect(calendarApi.getCalendarStatus).toHaveBeenCalledTimes(2));
  });
});
