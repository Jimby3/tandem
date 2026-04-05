import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import ScheduleProposal from '../../../components/Scheduling/ScheduleProposal';
import api from '../../../services/api';

vi.mock('../../../services/api', () => ({
  default: {
    get: vi.fn(),
  },
}));

describe('ScheduleProposal conflict warning flow', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('calls /api/calendar/conflicts and renders soft warning text', async () => {
    api.get.mockResolvedValue({ data: [{ id: 'ev-1' }, { id: 'ev-2' }] });
    const onSubmit = vi.fn();

    render(
      <ScheduleProposal
        activity={{ id: 1, title: 'Dinner', duration_minutes: null }}
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-05-12' } });
    fireEvent.change(screen.getByLabelText('Time'), { target: { value: '18:30' } });

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledTimes(1);
    });
    expect(api.get).toHaveBeenCalledWith(
      '/api/calendar/conflicts',
      expect.objectContaining({
        params: expect.objectContaining({
          startTime: expect.any(String),
          endTime: expect.any(String),
        }),
      })
    );

    expect(
      screen.getByText('You have 2 events at this time. You can still propose this schedule.')
    ).toBeTruthy();
  });

  test('still submits proposal when conflicts exist', async () => {
    api.get.mockResolvedValue({ data: [{ id: 'ev-1' }] });
    const onSubmit = vi.fn();

    render(
      <ScheduleProposal
        activity={{ id: 1, title: 'Brunch', duration_minutes: 30 }}
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-06-01' } });
    fireEvent.change(screen.getByLabelText('Time'), { target: { value: '10:00' } });

    await waitFor(() => expect(api.get).toHaveBeenCalled());

    fireEvent.click(screen.getByText('Propose'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        scheduledAt: expect.any(String),
        conflicts: [{ id: 'ev-1' }],
      })
    );
  });

  test('renders inline warning when conflict lookup fails', async () => {
    api.get.mockRejectedValue(new Error('network down'));
    const onSubmit = vi.fn();

    render(
      <ScheduleProposal
        activity={{ id: 1, title: 'Lunch', duration_minutes: 30 }}
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-06-01' } });
    fireEvent.change(screen.getByLabelText('Time'), { target: { value: '11:00' } });

    await waitFor(() => {
      expect(screen.getByText(/Could not check calendar conflicts right now/i)).toBeTruthy();
    });
  });
});
