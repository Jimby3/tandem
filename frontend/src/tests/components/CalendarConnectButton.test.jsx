import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import CalendarConnectButton from '../../components/Calendar/CalendarConnectButton';
import * as calendarApi from '../../api/calendar';

vi.mock('../../api/calendar');

describe('CalendarConnectButton', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    calendarApi.connectCalendar.mockResolvedValue({
      authUrl: 'https://accounts.google.com/o/oauth2/auth?state=abc',
    });
  });

  test('renders connect button with default text', () => {
    render(<CalendarConnectButton />);
    expect(screen.queryByText('Connect Google Calendar')).not.toBeNull();
  });

  test('calls connectCalendar API on click', async () => {
    render(<CalendarConnectButton />);
    fireEvent.click(screen.getByText('Connect Google Calendar'));

    await waitFor(() => {
      expect(calendarApi.connectCalendar).toHaveBeenCalledTimes(1);
    });
  });

  test('displays error message on API failure', async () => {
    calendarApi.connectCalendar.mockRejectedValue({
      response: { data: { message: 'Failed to connect calendar' } },
    });
    render(<CalendarConnectButton />);
    fireEvent.click(screen.getByText('Connect Google Calendar'));

    await waitFor(() => {
      expect(screen.queryByText('Failed to connect calendar')).not.toBeNull();
    });
  });

  test('is disabled when disabled prop is true', () => {
    render(<CalendarConnectButton disabled={true} />);
    expect(screen.getByText('Connect Google Calendar')).toHaveProperty('disabled', true);
  });

  test('calls onConnect callback before redirect', async () => {
    const onConnect = vi.fn();

    render(<CalendarConnectButton onConnect={onConnect} />);
    fireEvent.click(screen.getByText('Connect Google Calendar'));

    await waitFor(() => {
      expect(onConnect).toHaveBeenCalledTimes(1);
      expect(calendarApi.connectCalendar).toHaveBeenCalledTimes(1);
    });
  });
});
