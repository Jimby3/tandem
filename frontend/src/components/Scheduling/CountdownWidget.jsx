import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { parseApiTimestamp } from '../../utils/timezone';

function getCountdown(targetDate) {
  const now = new Date();
  const target = parseApiTimestamp(targetDate);
  const diff = target - now;

  if (diff <= 0) return null;

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);

  return { days, hours, minutes, seconds };
}

export default function CountdownWidget() {
  const nextSchedule = useSelector((state) => state.schedule.next);
  const confirmedSchedules = useSelector((state) => state.schedule.items);
  const lastAutoCompletedScheduleId = useSelector((state) => state.schedule.lastAutoCompletedScheduleId);
  const [upcoming, setUpcoming] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/schedule/next')
      .then((res) => setUpcoming(res.data))
      .catch(() => setUpcoming(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (nextSchedule) {
      setUpcoming(nextSchedule);
      return;
    }
    if (!nextSchedule && confirmedSchedules.length === 0) {
      setUpcoming(null);
    }
  }, [nextSchedule, confirmedSchedules.length]);

  useEffect(() => {
    if (lastAutoCompletedScheduleId && upcoming?.id === lastAutoCompletedScheduleId) {
      setUpcoming(null);
    }
  }, [lastAutoCompletedScheduleId, upcoming]);

  useEffect(() => {
    const targetTime = upcoming?.proposed_time ?? upcoming?.scheduled_at;
    if (!targetTime) return;

    const update = () => {
      const cd = getCountdown(targetTime);
      setCountdown(cd);
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [upcoming]);

  if (loading) return null;

  if (!upcoming || !countdown) {
    return (
      <div className="panel-soft text-sm text-slate-400">
        No scheduled activities yet. Propose one to start your countdown.
      </div>
    );
  }

  return (
    <div className="panel-soft px-4 py-3">
      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-700">
          <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300/90">Up Next</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-white">
            {upcoming.activity_title || upcoming.title || 'Scheduled Activity'}
          </p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2 text-center">
        {[
          { value: countdown.days, label: 'd' },
          { value: countdown.hours, label: 'h' },
          { value: countdown.minutes, label: 'm' },
          { value: countdown.seconds, label: 's' },
        ].map(({ value, label }) => (
          <div key={label} className="rounded-xl border border-white/10 bg-slate-900/45 py-2">
            <div className="text-xl font-bold tabular-nums text-emerald-100">
              {String(value).padStart(2, '0')}
            </div>
            <div className="text-xs text-slate-400">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
