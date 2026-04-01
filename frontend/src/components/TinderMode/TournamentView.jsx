// frontend/src/components/TinderMode/TournamentView.jsx
import { useDispatch, useSelector } from 'react-redux';
import { castTournamentVote } from '../../store/slices/tinderSlice';

const effortColors = {
  Low: 'bg-green-900 text-green-300',
  Medium: 'bg-yellow-900 text-yellow-300',
  High: 'bg-red-900 text-red-300',
};

function ActivityCard({ activity, onVote, voted, disabled }) {
  return (
    <button
      onClick={() => !disabled && onVote(activity.id)}
      disabled={disabled}
      className={`w-full rounded-2xl border-2 p-5 text-left transition-all ${
        voted
          ? 'border-indigo-500 bg-indigo-950/40'
          : disabled
          ? 'border-gray-800 bg-gray-900 opacity-60'
          : 'border-gray-800 bg-gray-900 hover:border-indigo-700 hover:bg-gray-800 active:scale-[0.98]'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="font-semibold text-gray-100 text-base leading-snug">{activity.title}</h3>
        {activity.effort_level && (
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${effortColors[activity.effort_level] || 'bg-gray-800 text-gray-400'}`}>
            {activity.effort_level}
          </span>
        )}
      </div>
      {activity.description && (
        <p className="text-sm text-gray-400 line-clamp-2">{activity.description}</p>
      )}
      {activity.location_type && (
        <p className="mt-2 text-xs text-gray-500">{activity.location_type}</p>
      )}
      {voted && (
        <div className="mt-3 flex items-center gap-1.5 text-indigo-400">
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

  const { current, queue, user1_vote, user2_vote, winner_id } = session.tournament_state;
  const isCreator = String(session.created_by_user_id) === String(userId);
  const myVote = isCreator ? user1_vote : user2_vote;
  const partnerVote = isCreator ? user2_vote : user1_vote;
  const iHaveVoted = myVote !== null;
  const partnerHasVoted = partnerVote !== null;
  const roundsLeft = queue.length;

  const currentActivities = (session.activities || []).filter((a) => current.includes(a.id));
  const [actA, actB] = currentActivities;

  const handleVote = (activityId) => {
    if (iHaveVoted || loading) return;
    dispatch(castTournamentVote({ sessionId: session.id, activityId }));
  };

  return (
    <div className="w-full max-w-sm mx-auto py-6 space-y-4">
      <div className="text-center">
        <h3 className="text-lg font-semibold text-gray-100">Head to Head</h3>
        <p className="mt-1 text-sm text-gray-400">
          {iHaveVoted && !partnerHasVoted
            ? 'Waiting for your partner...'
            : iHaveVoted && partnerHasVoted
            ? 'Both voted! Deciding...'
            : 'Pick your favorite'}
        </p>
        {roundsLeft > 0 && (
          <p className="mt-1 text-xs text-gray-600">{roundsLeft} more after this</p>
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
            <div className="flex-1 h-px bg-gray-800" />
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-widest">vs</span>
            <div className="flex-1 h-px bg-gray-800" />
          </div>

          <ActivityCard
            activity={actB}
            onVote={handleVote}
            voted={myVote === actB.id}
            disabled={iHaveVoted}
          />
        </>
      ) : (
        <div className="text-center text-gray-500 py-8">Loading matchup...</div>
      )}

      {iHaveVoted && (
        <div className={`rounded-xl p-3 text-center text-sm ${
          partnerHasVoted ? 'bg-indigo-950/40 text-indigo-300' : 'bg-gray-900 text-gray-400'
        }`}>
          {partnerHasVoted
            ? 'Both voted — resolving...'
            : 'Waiting for your partner to vote'}
        </div>
      )}
    </div>
  );
}
