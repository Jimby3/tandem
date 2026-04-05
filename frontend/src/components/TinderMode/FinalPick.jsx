// frontend/src/components/TinderMode/FinalPick.jsx
import { useDispatch } from 'react-redux';
import { completeTinderSession, resetTinder } from '../../store/slices/tinderSlice';

export default function FinalPick({ session }) {
  const dispatch = useDispatch();

  if (!session) return null;

  const advancedActivities = (session.activities || []).filter(
    (a) => a.user1_vote === 'yes' || a.user2_vote === 'yes'
  );

  const isComplete = session.status === 'Complete';
  const winner = session.winner;

  const handleComplete = () => {
    dispatch(completeTinderSession(session.id));
  };

  const handleNewSession = () => {
    dispatch(resetTinder());
  };

  if (isComplete && winner) {
    return (
      <div className="flex flex-col items-center gap-6 py-8">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900/75 p-6 text-center shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-500/15">
            <svg className="h-8 w-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-white">{winner.title}</h3>
          <p className="mt-2 text-sm text-green-400">You both picked this one!</p>
          <button
            onClick={handleNewSession}
            className="btn-secondary mt-6 w-full py-3"
          >
            Start New Session
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900/75 p-6 shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
        <h3 className="mb-1 text-center text-lg font-semibold text-white">Swiping Done!</h3>
        <p className="mb-4 text-center text-sm text-slate-400">
          {advancedActivities.length} activities made the cut
        </p>

        <div className="mb-5 space-y-2">
          {advancedActivities.map((activity) => (
            <div key={activity.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-950/55 p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-900/50 text-green-400">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <span className="truncate text-sm font-medium text-slate-200">{activity.title}</span>
            </div>
          ))}
        </div>

        {advancedActivities.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-sm text-slate-500">No activities were liked. Try again with different filters?</p>
            <button
              onClick={handleNewSession}
              className="btn-primary mt-4 w-full py-3"
            >
              Start Over
            </button>
          </div>
        ) : (
          <button
            onClick={handleComplete}
            className="btn-primary w-full py-3"
          >
            Pick the Winner
          </button>
        )}
      </div>
    </div>
  );
}
