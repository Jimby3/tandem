// frontend/src/components/TinderMode/TournamentView.jsx
import { useDispatch, useSelector } from 'react-redux';
import { castTournamentVote } from '../../store/slices/tinderSlice';

const effortColors = {
  Low: 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  Medium: 'border border-amber-400/40 bg-amber-500/15 text-amber-200',
  High: 'border border-red-400/40 bg-red-500/15 text-red-200',
};

function ActivityCard({ activity, onVote, voted, disabled }) {
  return (
    <button
      onClick={() => !disabled && onVote(activity.id)}
      disabled={disabled}
      className={`w-full rounded-2xl border-2 p-5 text-left transition-all ${
        voted
          ? 'border-emerald-400/60 bg-emerald-500/20'
          : disabled
          ? 'border-slate-700 bg-slate-900/70 opacity-60'
          : 'border-white/10 bg-slate-900/75 hover:border-emerald-400/40 hover:bg-slate-800/80 active:scale-[0.98]'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="text-base font-semibold leading-snug text-white">{activity.title}</h3>
        {activity.effort_level && (
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${effortColors[activity.effort_level] || 'bg-slate-800 text-slate-400'}`}>
            {activity.effort_level}
          </span>
        )}
      </div>
      {activity.description && (
        <p className="line-clamp-2 text-sm text-slate-300/80">{activity.description}</p>
      )}
      {activity.location_type && (
        <p className="mt-2 text-xs text-slate-500">{activity.location_type}</p>
      )}
      {voted && (
        <div className="mt-3 flex items-center gap-1.5 text-emerald-300">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span className="text-xs font-medium">Your pick</span>
        </div>
      )}
    </button>
  );
}

export default function TournamentView({ session }) {
  const dispatch = useDispatch();
  const { loading } = useSelector((state) => state.tinder);
  const userId = useSelector((state) => state.auth.userId);

  if (!session?.tournament_state) return null;

  const { current, queue, next_round, user1_vote, user2_vote } = session.tournament_state;
  const isCreator = String(session.created_by_user_id) === String(userId);
  const myVote = isCreator ? user1_vote : user2_vote;
  const partnerVote = isCreator ? user2_vote : user1_vote;
  const iHaveVoted = myVote !== null;
  const partnerHasVoted = partnerVote !== null;
  const roundsLeft = (queue?.length || 0) + (next_round?.length || 0);

  const currentActivities = (session.activities || []).filter((a) => current.includes(a.id));
  const [actA, actB] = currentActivities;

  const handleVote = (activityId) => {
    if (iHaveVoted || loading) return;
    dispatch(castTournamentVote({ sessionId: session.id, activityId }));
  };

  return (
    <div className="panel w-full max-w-sm space-y-4 border border-white/10 bg-slate-900/75 p-6 shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
      <div className="text-center">
        <h3 className="text-lg font-semibold text-white">Head to Head</h3>
        <p className="mt-1 text-sm text-slate-300/80">
          {iHaveVoted && !partnerHasVoted
            ? 'Waiting for your partner...'
            : iHaveVoted && partnerHasVoted
            ? 'Both voted! Deciding...'
            : 'Pick your favorite'}
        </p>
        <p className="mt-1 text-xs text-slate-500">If you disagree, both picks stay alive for the next round.</p>
        {roundsLeft > 0 && (
          <p className="mt-1 text-xs text-slate-500">{roundsLeft} more after this</p>
        )}
      </div>

      {actA && actB ? (
        <>
          <ActivityCard
            activity={actA}
            onVote={handleVote}
            voted={myVote === actA.id}
            disabled={iHaveVoted}
          />

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-xs font-semibold uppercase tracking-widest text-slate-500">vs</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <ActivityCard
            activity={actB}
            onVote={handleVote}
            voted={myVote === actB.id}
            disabled={iHaveVoted}
          />
        </>
      ) : (
        <div className="py-8 text-center text-slate-500">Loading matchup...</div>
      )}

      {iHaveVoted && (
        <div className={`rounded-xl p-3 text-center text-sm ${
          partnerHasVoted ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200' : 'border border-white/10 bg-slate-900/75 text-slate-400'
        }`}>
          {partnerHasVoted
            ? 'Both voted — resolving...'
            : 'Waiting for your partner to vote'}
        </div>
      )}
    </div>
  );
}
