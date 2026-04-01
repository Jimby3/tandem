// frontend/src/components/TinderMode/TournamentWinner.jsx
import { useDispatch } from 'react-redux';
import { resetTinder } from '../../store/slices/tinderSlice';

export default function TournamentWinner({ session }) {
  const dispatch = useDispatch();

  if (!session) return null;

  const winnerId = session.tournament_state?.winner_id;
  const winner = winnerId
    ? (session.activities || []).find((a) => a.id === winnerId)
    : null;

  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 text-center w-full max-w-sm">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-950 border border-green-800">
          <svg className="h-8 w-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        {winner ? (
          <>
            <h3 className="text-xl font-bold text-gray-100">{winner.title}</h3>
            {winner.description && (
              <p className="mt-2 text-sm text-gray-400 line-clamp-3">{winner.description}</p>
            )}
            <p className="mt-3 text-sm text-green-400 font-medium">You both agree — do this!</p>
          </>
        ) : (
          <>
            <h3 className="text-xl font-bold text-gray-100">Session Complete</h3>
            <p className="mt-2 text-sm text-gray-400">No activities survived the tournament.</p>
          </>
        )}
        <button
          onClick={() => dispatch(resetTinder())}
          className="mt-6 w-full rounded-xl border border-gray-700 py-3 text-sm font-medium text-gray-300 hover:bg-gray-800"
        >
          Start Over
        </button>
      </div>
    </div>
  );
}
