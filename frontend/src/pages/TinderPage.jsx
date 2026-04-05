// frontend/src/pages/TinderPage.jsx
import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import SessionLobby from '../components/TinderMode/SessionLobby';
import SwipeCard from '../components/TinderMode/SwipeCard';
import WaitingPartner from '../components/TinderMode/WaitingPartner';
import FinalistsList from '../components/TinderMode/FinalistsList';
import TournamentView from '../components/TinderMode/TournamentView';
import TournamentWinner from '../components/TinderMode/TournamentWinner';
import { castTinderVote, nextCard, resetTinder, cancelTinderSession, doneSwiping } from '../store/slices/tinderSlice';

export default function TinderPage() {
  const dispatch = useDispatch();
  const { session, phase, currentIndex } = useSelector((state) => state.tinder);
  const doneDispatched = useRef(false);

  const activities = session?.activities || [];
  const currentActivity = activities[currentIndex];
  const isDoneSwiping = phase === 'swiping' && currentIndex >= activities.length && activities.length > 0;

  // When the user finishes swiping, auto-mark done on the server
  useEffect(() => {
    if (isDoneSwiping && session?.id && !doneDispatched.current) {
      doneDispatched.current = true;
      dispatch(doneSwiping(session.id));
    }
  }, [isDoneSwiping, session?.id, dispatch]);

  // Reset the done-dispatched guard when phase changes back to swiping
  useEffect(() => {
    if (phase !== 'swiping' && phase !== 'waiting_partner') {
      doneDispatched.current = false;
    }
  }, [phase]);

  const handleVote = (vote) => {
    if (!session || !currentActivity) return;
    dispatch(castTinderVote({ sessionId: session.id, activityId: currentActivity.id, vote }));
    dispatch(nextCard());
  };

  return (
    <div className="page-shell space-y-4">
      <div className="flex items-center justify-end">
        {phase !== 'idle' && (
          <button
            onClick={() => {
              if (session?.id) {
                dispatch(cancelTinderSession(session.id));
              } else {
                dispatch(resetTinder());
              }
            }}
            className="btn-secondary"
          >
            Reset
          </button>
        )}
      </div>

      <div className="flex flex-col items-center justify-center pb-8">
        {(phase === 'idle' || phase === 'lobby') && <SessionLobby />}

        {phase === 'swiping' && !isDoneSwiping && currentActivity && (
          <div className="flex flex-col items-center gap-4">
            <div className="text-sm text-slate-500">
              {currentIndex + 1} / {activities.length}
            </div>
            <SwipeCard activity={currentActivity} onVote={handleVote} />
          </div>
        )}

        {(phase === 'swiping' && isDoneSwiping) || phase === 'waiting_partner' ? (
          <WaitingPartner />
        ) : null}

        {phase === 'finalists' && <FinalistsList session={session} />}

        {phase === 'tournament' && <TournamentView session={session} />}

        {phase === 'results' && <TournamentWinner session={session} />}
      </div>
    </div>
  );
}
