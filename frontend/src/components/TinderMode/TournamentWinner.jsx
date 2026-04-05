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
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900/75 p-6 text-center shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/15">
          <svg className="h-8 w-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        {winner ? (
          <>
            <h3 className="text-xl font-bold text-white">{winner.title}</h3>
            {winner.description && (
              <p className="mt-2 line-clamp-3 text-sm text-slate-300/80">{winner.description}</p>
            )}
            <p className="mt-3 text-sm font-medium text-emerald-300">Top surviving pick — do this!</p>
          </>
        ) : (
          <>
            <h3 className="text-xl font-bold text-white">Session Complete</h3>
            <p className="mt-2 text-sm text-slate-300/80">No activities survived the tournament.</p>
          </>
        )}
        <button
          onClick={() => dispatch(resetTinder())}
          className="btn-secondary mt-6 w-full"
        >
          Start Over
        </button>
      </div>
    </div>
  );
}
