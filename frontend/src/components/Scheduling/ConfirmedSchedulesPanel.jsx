import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchSchedules, markScheduleDone } from '../../store/slices/scheduleSlice';
import { addNotification } from '../../store/slices/notificationsSlice';
import { parseApiTimestamp } from '../../utils/timezone';

function formatScheduleTime(schedule) {
  const value = schedule.scheduled_for || schedule.proposed_time || schedule.scheduled_at;
  if (!value) return 'Time not available';
  const date = parseApiTimestamp(value);
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isStarted(schedule) {
  const value = schedule.scheduled_for || schedule.proposed_time || schedule.scheduled_at;
  if (!value) return false;
  return parseApiTimestamp(value).getTime() <= Date.now();
}

export default function ConfirmedSchedulesPanel({ defaultExpanded = true }) {
  const dispatch = useDispatch();
  const schedules = useSelector((state) => state.schedule.items);
  const loading = useSelector((state) => state.schedule.loading);
  const scheduleError = useSelector((state) => state.schedule.error);
  const [activeDoneId, setActiveDoneId] = useState(null);
  const [inlineError, setInlineError] = useState(null);
  const fetchedRef = useRef(false);
  const [expanded, setExpanded] = useState(defaultExpanded);

  useEffect(() => {
    if (!fetchedRef.current && !loading && schedules.length === 0) {
      fetchedRef.current = true;
      dispatch(fetchSchedules());
    }
  }, [dispatch, loading, schedules.length]);

  const confirmed = useMemo(
    () =>
      schedules
        .filter((s) => String(s.status).toLowerCase() === 'confirmed')
        .sort((a, b) => {
          const aTs = parseApiTimestamp(a.scheduled_for || a.proposed_time || a.scheduled_at || 0).getTime();
          const bTs = parseApiTimestamp(b.scheduled_for || b.proposed_time || b.scheduled_at || 0).getTime();
          return aTs - bTs;
        }),
    [schedules]
  );

  const handleMarkDone = async (scheduleId) => {
    try {
      setInlineError(null);
      setActiveDoneId(scheduleId);
      await dispatch(markScheduleDone({ id: scheduleId })).unwrap();
      dispatch(addNotification({ type: 'success', message: 'Schedule marked done' }));
    } catch (err) {
      const message = err || 'Failed to mark schedule done';
      setInlineError(message);
      dispatch(addNotification({ type: 'error', message }));
    } finally {
      setActiveDoneId(null);
    }
  };

  const visibleSchedules = expanded ? confirmed : confirmed.slice(0, 2);
  const hiddenCount = Math.max(confirmed.length - visibleSchedules.length, 0);
  const nextSchedule = confirmed[0] || null;

  return (
    <section className="panel space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-white">Confirmed Schedules</h2>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold text-emerald-200">
            {confirmed.length}
          </span>
          {confirmed.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
               className="rounded-lg border border-white/10 px-2 py-0.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800/80"
             >
               {expanded ? 'Collapse' : 'Manage'}
            </button>
          )}
        </div>
      </div>

      {(inlineError || scheduleError) && (
        <p className="rounded-xl border border-red-500/30 bg-red-950/40 px-3 py-2 text-sm text-red-300">
          {inlineError || scheduleError}
        </p>
      )}

      {confirmed.length === 0 ? (
        <p className="rounded-xl border border-white/10 bg-slate-900/45 px-3 py-4 text-center text-sm text-slate-500">
          No confirmed schedules yet
        </p>
      ) : !expanded ? (
        <div className="rounded-xl border border-white/10 bg-slate-900/45 px-3 py-3">
          <p className="truncate text-sm font-medium text-white">
            {nextSchedule.activity_title || nextSchedule.title || 'Scheduled Activity'}
          </p>
          <p className="text-xs text-slate-400">
            Next: {formatScheduleTime(nextSchedule)}
          </p>
          {hiddenCount > 0 && (
            <p className="mt-1 text-xs text-slate-500">
              +{hiddenCount} more schedule{hiddenCount > 1 ? 's' : ''}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {visibleSchedules.map((schedule) => {
            const started = isStarted(schedule);
            const scheduleId = schedule.id;
            const inFlight = activeDoneId === scheduleId;
            return (
              <article key={scheduleId} className="space-y-2 rounded-xl border border-white/10 bg-slate-900/45 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">
                      {schedule.activity_title || schedule.title || 'Scheduled Activity'}
                    </p>
                    <p className="text-sm text-slate-400">{formatScheduleTime(schedule)}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                      started
                        ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                        : 'border border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                    }`}
                  >
                    {started ? 'Started' : 'Upcoming'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleMarkDone(scheduleId)}
                    disabled={inFlight}
                    className="btn-success"
                  >
                    {inFlight ? 'Marking...' : 'Mark Done'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
