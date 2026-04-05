import { useState, useEffect } from 'react';
import api from '../../services/api';

export default function ScheduleProposal({ activity, onSubmit, onClose }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [conflicts, setConflicts] = useState([]);
  const [checkingConflicts, setCheckingConflicts] = useState(false);
  const [conflictError, setConflictError] = useState('');

  // Check for conflicts when date/time changes
  useEffect(() => {
    const checkConflicts = async () => {
      if (!date || !time) return;
      
      setCheckingConflicts(true);
      try {
        const startTime = new Date(`${date}T${time}`);
        const durationMinutes = activity?.duration_minutes ?? 60;
        const endTime = new Date(startTime.getTime() + durationMinutes * 60 * 1000);
        
        const res = await api.get('/api/calendar/conflicts', {
          params: {
            startTime: startTime.toISOString(),
            endTime: endTime.toISOString(),
          },
        });
        
        setConflicts(res.data || []);
        setConflictError('');
      } catch (error) {
        setConflicts([]);
        setConflictError(error?.response?.data?.message || 'Could not check calendar conflicts right now.');
      } finally {
        setCheckingConflicts(false);
      }
    };

    const debounce = setTimeout(checkConflicts, 500);
    return () => clearTimeout(debounce);
  }, [date, time, activity?.duration_minutes]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!date || !time) return;
    const scheduledAt = new Date(`${date}T${time}`).toISOString();
    onSubmit({ scheduledAt, conflicts });
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-full space-y-4 overflow-x-hidden sm:space-y-5">
      <div>
        <h3 className="break-words text-base font-semibold text-white">{activity?.title}</h3>
        <p className="mt-1 text-sm text-slate-400">Propose a date and time for this activity</p>
      </div>

      <div>
        <label htmlFor="schedule-proposal-date" className="field-label">Date</label>
        <input
          id="schedule-proposal-date"
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="field-input min-w-0 w-full max-w-full"
          style={{ minHeight: '44px' }}
        />
      </div>

      <div>
        <label htmlFor="schedule-proposal-time" className="field-label">Time</label>
        <input
          id="schedule-proposal-time"
          type="time"
          required
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="field-input min-w-0 w-full max-w-full text-base"
          style={{ minHeight: '44px' }}
        />
      </div>

      {checkingConflicts && (
        <div className="text-center text-sm text-slate-400">
          Checking calendar...
        </div>
      )}

      {!checkingConflicts && conflictError && (
        <p className="text-xs text-amber-200">{conflictError}</p>
      )}

      {!checkingConflicts && conflicts.length > 0 && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3">
          <div className="flex items-start gap-2">
            <svg className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <div className="flex-1">
              <p className="text-sm font-medium text-yellow-200">Calendar Conflicts</p>
              <p className="mt-1 text-xs text-amber-200/90">
                You have {conflicts.length} event{conflicts.length > 1 ? 's' : ''} at this time. You can still propose this schedule.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:gap-3">
        <button
          type="button"
          onClick={onClose}
          className="btn-secondary w-full sm:flex-1"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="btn-primary w-full sm:flex-1"
        >
          Propose
        </button>
      </div>
    </form>
  );
}
