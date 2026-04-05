// frontend/src/components/TinderMode/FinalistsList.jsx
import { useDispatch, useSelector } from 'react-redux';
import { startTournament } from '../../store/slices/tinderSlice';

export default function FinalistsList({ session }) {
  const dispatch = useDispatch();
  const { loading } = useSelector((state) => state.tinder);

  if (!session) return null;

  const finalists = (session.activities || []).filter(
    (a) => a.user1_vote === 'yes' || a.user2_vote === 'yes'
  );

  if (finalists.length === 0) {
    return (
      <div className="flex flex-col items-center gap-6 py-8">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900/75 p-6 text-center shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
          <h3 className="text-lg font-semibold text-white">No Matches</h3>
          <p className="mt-2 text-sm text-slate-300/80">
            Neither of you liked anything. Try again with different filters.
          </p>
          <button
            onClick={() => dispatch(startTournament(session.id))}
            disabled={loading}
            className="btn-secondary mt-5 w-full"
          >
            End Session
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900/75 p-6 shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
        <h3 className="mb-1 text-center text-lg font-semibold text-white">Finalists</h3>
        <p className="mb-4 text-center text-sm text-slate-300/80">
          {finalists.length} {finalists.length === 1 ? 'activity made' : 'activities made'} the cut
        </p>

        <div className="space-y-2 mb-5">
          {finalists.map((activity) => (
            <div key={activity.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-950/55 p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <span className="truncate text-sm font-medium text-slate-100">{activity.title}</span>
            </div>
          ))}
        </div>

        <button
          onClick={() => dispatch(startTournament(session.id))}
          disabled={loading}
          className="btn-primary w-full"
        >
          {loading ? 'Starting...' : 'Start Tournament'}
        </button>
      </div>
    </div>
  );
}
