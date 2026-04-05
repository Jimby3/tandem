// frontend/src/tests/pages/CalendarSettings.test.jsx
import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import CalendarSettings from '../../pages/settings/CalendarSettings';
import * as calendarApi from '../../api/calendar';

// Mock the calendar API
vi.mock('../../api/calendar');

// Mock child components
vi.mock('../../components/Calendar/CalendarConnectButton', () => ({
  default: ({ onConnect }) => (
    <button onClick={onConnect}>Connect Google Calendar</button>
  ),
}));

vi.mock('../../components/Calendar/CalendarStatus', () => ({
  default: ({ refreshTrigger }) => (
    <div data-testid="calendar-status">Status (refresh: {refreshTrigger})</div>
  ),
}));

beforeEach(() => {
  cleanup();
  if (typeof window !== 'undefined' && typeof window.confirm !== 'function') {
    window.confirm = () => true;
  }
});

describe('CalendarSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    calendarApi.getCalendarStatus.mockResolvedValue({ connected: false });
  });

  test('should render page title and description', () => {
    render(<CalendarSettings />);
    
    expect(screen.queryByText('Calendar Settings')).not.toBeNull();
    expect(screen.queryByText(/Connect your Google Calendar/i)).not.toBeNull();
  });

  test('should render CalendarStatus component', () => {
    render(<CalendarSettings />);
    
    expect(screen.queryByTestId('calendar-status')).not.toBeNull();
  });

  test('should render CalendarConnectButton component', () => {
    render(<CalendarSettings />);
    
    expect(screen.queryByText('Connect Google Calendar')).not.toBeNull();
  });

  test('should load and display timezone selector', async () => {
    calendarApi.getCalendarStatus.mockResolvedValue({
      connected: true,
      timezone: 'America/New_York',
    });

    render(<CalendarSettings />);

    await waitFor(() => {
      const select = screen.getByLabelText(/Calendar Timezone/i);
      expect(select).not.toBeNull();
    });
  });

  test('should show confirmation dialog on disconnect', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);

    render(<CalendarSettings />);
    
    const disconnectButton = screen.getByText(/Disconnect Google Calendar/i);
    fireEvent.click(disconnectButton);

    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining('Are you sure')
    );

    confirmSpy.mockRestore();
  });

  test('should call disconnectCalendar API on confirm', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    calendarApi.disconnectCalendar.mockResolvedValue({ success: true });

    render(<CalendarSettings />);
    
    const disconnectButton = screen.getByText(/Disconnect Google Calendar/i);
    fireEvent.click(disconnectButton);

    await waitFor(() => {
      expect(calendarApi.disconnectCalendar).toHaveBeenCalled();
    });
  });

  test('should not call API if user cancels confirmation', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    calendarApi.disconnectCalendar.mockResolvedValue({ success: true });

    render(<CalendarSettings />);
    
    const disconnectButton = screen.getByText(/Disconnect Google Calendar/i);
    fireEvent.click(disconnectButton);

    expect(calendarApi.disconnectCalendar).not.toHaveBeenCalled();
  });

  test('should display success message after disconnect', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    calendarApi.disconnectCalendar.mockResolvedValue({ success: true });

    render(<CalendarSettings />);
    
    const disconnectButton = screen.getByText(/Disconnect Google Calendar/i);
    fireEvent.click(disconnectButton);

    await waitFor(() => {
      expect(screen.queryByText(/Calendar disconnected successfully/i)).not.toBeNull();
    });
  });

  test('should display error message on disconnect failure', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    calendarApi.disconnectCalendar.mockRejectedValue({
      response: { data: { message: 'Failed to disconnect' } },
    });

    render(<CalendarSettings />);
    
    const disconnectButton = screen.getByText(/Disconnect Google Calendar/i);
    fireEvent.click(disconnectButton);

    await waitFor(() => {
      expect(screen.queryByText(/Failed to disconnect/i)).not.toBeNull();
    });
  });

  test('should refresh status after disconnect', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    calendarApi.disconnectCalendar.mockResolvedValue({ success: true });

    render(<CalendarSettings />);
    
    // Initial status shows refresh: 0
    expect(screen.queryByText(/refresh: 0/i)).not.toBeNull();

    const disconnectButton = screen.getByText(/Disconnect Google Calendar/i);
    fireEvent.click(disconnectButton);

    // After disconnect, refresh trigger should increment
    await waitFor(() => {
      expect(screen.queryByText(/refresh: 1/i)).not.toBeNull();
    });
  });

  test('should update timezone when button clicked', async () => {
    calendarApi.getCalendarStatus.mockResolvedValue({
      connected: true,
      timezone: 'America/New_York',
    });
    calendarApi.updateTimezone.mockResolvedValue({ success: true, timezone: 'Asia/Tokyo' });

    render(<CalendarSettings />);

    await waitFor(() => {
      const select = screen.getByLabelText(/Calendar Timezone/i);
      expect(select).not.toBeNull();
    });

    const select = screen.getByLabelText(/Calendar Timezone/i);
    fireEvent.change(select, { target: { value: 'Asia/Tokyo' } });

    const updateButton = screen.getByText(/Update Timezone/i);
    fireEvent.click(updateButton);

    await waitFor(() => {
      expect(calendarApi.updateTimezone).toHaveBeenCalledWith('Asia/Tokyo');
      expect(screen.queryByText(/Timezone updated successfully/i)).not.toBeNull();
    });
  });

  test('should render informational section', () => {
    render(<CalendarSettings />);
    
    expect(screen.queryByText(/What happens when you connect?/i)).not.toBeNull();
    expect(screen.queryByText(/Tandem can create calendar events/i)).not.toBeNull();
  });
});
