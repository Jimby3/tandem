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
        <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 text-center w-full max-w-sm">
          <h3 className="text-lg font-semibold text-gray-100">No Matches</h3>
          <p className="mt-2 text-sm text-gray-400">
            Neither of you liked anything. Try again with different filters.
          </p>
          <button
            onClick={() => dispatch(startTournament(session.id))}
            disabled={loading}
            className="mt-5 w-full rounded-xl border border-gray-700 py-3 text-sm font-medium text-gray-300 hover:bg-gray-800 disabled:opacity-50"
          >
            End Session
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 w-full max-w-sm">
        <h3 className="text-lg font-semibold text-gray-100 text-center mb-1">Finalists</h3>
        <p className="text-sm text-gray-400 text-center mb-4">
          {finalists.length} {finalists.length === 1 ? 'activity made' : 'activities made'} the cut
        </p>

        <div className="space-y-2 mb-5">
          {finalists.map((activity) => (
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

        <button
          onClick={() => dispatch(startTournament(session.id))}
          disabled={loading}
          className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {loading ? 'Starting...' : 'Start Tournament'}
        </button>
      </div>
    </div>
  );
}
