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
        <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 text-center w-full max-w-sm">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-950 border border-green-800">
            <svg className="h-8 w-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-gray-100">{winner.title}</h3>
          <p className="mt-2 text-sm text-green-400">You both picked this one!</p>
          <button
            onClick={handleNewSession}
            className="mt-6 w-full rounded-xl border border-gray-700 py-3 text-sm font-medium text-gray-300 hover:bg-gray-800"
          >
            Start New Session
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 w-full max-w-sm">
        <h3 className="text-lg font-semibold text-gray-100 text-center mb-1">Swiping Done!</h3>
        <p className="text-sm text-gray-400 text-center mb-4">
          {advancedActivities.length} activities made the cut
        </p>

        <div className="space-y-2 mb-5">
          {advancedActivities.map((activity) => (
            <div key={activity.id} className="flex items-center gap-3 rounded-xl bg-gray-800 p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-900/50 text-green-400">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <span className="text-sm font-medium text-gray-200 truncate">{activity.title}</span>
            </div>
          ))}
        </div>

        {advancedActivities.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-sm text-gray-500">No activities were liked. Try again with different filters?</p>
            <button
              onClick={handleNewSession}
              className="mt-4 w-full rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white hover:bg-indigo-500"
            >
              Start Over
            </button>
          </div>
        ) : (
          <button
            onClick={handleComplete}
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Pick the Winner
          </button>
        )}
      </div>
    </div>
  );
}
