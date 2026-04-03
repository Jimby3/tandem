import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchReadyToScore, fetchSentPendingScores, submitScore } from '../store/slices/scoresSlice';
import { fetchActivities } from '../store/slices/activitiesSlice';
import { fetchPendingSchedules, fetchSentPendingSchedules, respondToSchedule } from '../store/slices/scheduleSlice';
import {
  fetchPendingDeletionRequests,
  fetchSentPendingDeletionRequests,
  approveDeletionRequest,
  rejectDeletionRequest,
} from '../store/slices/deletionRequestsSlice';
import { addNotification } from '../store/slices/notificationsSlice';
import ScoreForm from '../components/Scoring/ScoreForm';
import ConfirmedSchedulesPanel from '../components/Scheduling/ConfirmedSchedulesPanel';
import Modal from '../components/Common/Modal';

export default function RequestsPage() {
  const dispatch = useDispatch();
  const readyToScore = useSelector((state) => state.scores.readyToScore);
  const sentPendingScores = useSelector((state) => state.scores.sentPending);
  const pendingSchedules = useSelector((state) => state.schedule.pending);
  const sentPendingSchedules = useSelector((state) => state.schedule.sentPending);
  const deletionRequests = useSelector((state) => state.deletionRequests.items);
  const sentDeletionRequests = useSelector((state) => state.deletionRequests.sentItems);

  const [scoringActivity, setScoringActivity] = useState(null);
  const [showScoreModal, setShowScoreModal] = useState(false);

  useEffect(() => {
    dispatch(fetchReadyToScore());
    dispatch(fetchSentPendingScores());
    dispatch(fetchPendingSchedules());
    dispatch(fetchSentPendingSchedules());
    dispatch(fetchPendingDeletionRequests());
    dispatch(fetchSentPendingDeletionRequests());
  }, [dispatch]);

  // ── Score handlers ──────────────────────────────────────────────────────────

  const handleScoreClick = (activity) => {
    setScoringActivity(activity);
    setShowScoreModal(true);
  };

  const handleScoreSubmit = async (score) => {
    if (!scoringActivity) return;
    try {
      await dispatch(submitScore({ activityId: scoringActivity.id, score })).unwrap();
      dispatch(addNotification({ type: 'success', message: 'Score submitted!' }));
      dispatch(fetchActivities());
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to submit score' }));
    }
    setShowScoreModal(false);
    setScoringActivity(null);
  };

  // ── Schedule handlers ───────────────────────────────────────────────────────

  const handleConfirmSchedule = async (id) => {
    try {
      await dispatch(respondToSchedule({ id, status: 'confirmed' })).unwrap();
      dispatch(addNotification({ type: 'success', message: 'Schedule confirmed!' }));
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to confirm schedule' }));
    }
  };

  const handleCancelSchedule = async (id) => {
    try {
      await dispatch(respondToSchedule({ id, status: 'cancelled' })).unwrap();
      dispatch(addNotification({ type: 'info', message: 'Schedule declined' }));
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to decline schedule' }));
    }
  };

  // ── Deletion request handlers ───────────────────────────────────────────────

  const handleApproveDeletion = async (requestId) => {
    try {
      await dispatch(approveDeletionRequest(requestId)).unwrap();
      dispatch(addNotification({ type: 'success', message: 'Activity deleted' }));
      dispatch(fetchActivities());
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to approve deletion' }));
    }
  };

  const handleRejectDeletion = async (requestId) => {
    try {
      await dispatch(rejectDeletionRequest(requestId)).unwrap();
      dispatch(addNotification({ type: 'info', message: 'Deletion request rejected' }));
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to reject deletion' }));
    }
  };

  const sentRequestsCount = sentPendingScores.length + sentPendingSchedules.length + sentDeletionRequests.length;
  const totalCount = readyToScore.length + pendingSchedules.length + deletionRequests.length;

  return (
    <div className="min-h-screen bg-gray-950 pb-24">
      <div className="mx-auto max-w-2xl px-4 pt-6 space-y-6">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-100">Requests</h1>
          {totalCount > 0 && (
            <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full bg-indigo-600 px-1.5 text-xs font-bold text-white">
              {totalCount}
            </span>
          )}
        </div>

        {/* ── Needs Scoring ─────────────────────────────────────────────────── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-base font-semibold text-gray-200">Needs Scoring</h2>
            {readyToScore.length > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-indigo-600 px-1.5 text-xs font-bold text-white">
                {readyToScore.length}
              </span>
            )}
          </div>

          {readyToScore.length === 0 ? (
            <div className="rounded-xl bg-gray-900 p-6 text-center text-gray-500">
              <p>Nothing to score right now</p>
            </div>
          ) : (
            <div className="space-y-2">
              {readyToScore.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-gray-900 p-4"
                >
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-gray-100 truncate">{activity.title}</h3>
                    {activity.description && (
                      <p className="mt-0.5 text-sm text-gray-400 line-clamp-1">{activity.description}</p>
                    )}
                  </div>
                  <button
                    onClick={() => handleScoreClick(activity)}
                    className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 active:scale-95 transition-transform"
                  >
                    Score It
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── Proposed Schedules ────────────────────────────────────────────── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-base font-semibold text-gray-200">Proposed Schedules</h2>
            {pendingSchedules.length > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-violet-600 px-1.5 text-xs font-bold text-white">
                {pendingSchedules.length}
              </span>
            )}
          </div>

          {pendingSchedules.length === 0 ? (
            <div className="rounded-xl bg-gray-900 p-6 text-center text-gray-500">
              <p>No proposed schedules</p>
            </div>
          ) : (
            <div className="space-y-2">
              {pendingSchedules.map((schedule) => (
                <div
                  key={schedule.id}
                  className="rounded-xl bg-gray-900 p-4 space-y-3"
                >
                  <div>
                    <h3 className="font-medium text-gray-100">{schedule.activity_title}</h3>
                    {(schedule.scheduled_for || schedule.proposed_time) && (
                      <p className="mt-0.5 text-sm text-gray-400">
                        {new Date(schedule.scheduled_for || schedule.proposed_time).toLocaleDateString(undefined, {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    )}
                    {schedule.proposed_by_username && (
                      <p className="mt-0.5 text-xs text-gray-500">Proposed by {schedule.proposed_by_username}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleConfirmSchedule(schedule.id)}
                      className="flex-1 rounded-lg bg-green-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-600 active:scale-95 transition-transform"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => handleCancelSchedule(schedule.id)}
                      className="flex-1 rounded-lg border border-gray-700 px-3 py-1.5 text-sm font-medium text-gray-400 hover:bg-gray-800 active:scale-95 transition-transform"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── Confirmed Schedules ───────────────────────────────────────────── */}
        <ConfirmedSchedulesPanel />

        {/* ── Deletion Requests ─────────────────────────────────────────────── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-base font-semibold text-gray-200">Deletion Requests</h2>
            {deletionRequests.length > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-700 px-1.5 text-xs font-bold text-white">
                {deletionRequests.length}
              </span>
            )}
          </div>

          {deletionRequests.length === 0 ? (
            <div className="rounded-xl bg-gray-900 p-6 text-center text-gray-500">
              <p>No deletion requests</p>
            </div>
          ) : (
            <div className="space-y-2">
              {deletionRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl bg-gray-900 p-4 space-y-3"
                >
                  <div>
                    <h3 className="font-medium text-gray-100">{req.activity_title}</h3>
                    <p className="mt-0.5 text-xs text-gray-500">
                      Requested by {req.requested_by_username}
                    </p>
                    {req.reason && (
                      <p className="mt-1 text-sm text-gray-400 italic">"{req.reason}"</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleApproveDeletion(req.id)}
                      className="flex-1 rounded-lg bg-red-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-600 active:scale-95 transition-transform"
                    >
                      Delete It
                    </button>
                    <button
                      onClick={() => handleRejectDeletion(req.id)}
                      className="flex-1 rounded-lg border border-gray-700 px-3 py-1.5 text-sm font-medium text-gray-400 hover:bg-gray-800 active:scale-95 transition-transform"
                    >
                      Keep It
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── Sent Requests ─────────────────────────────────────────────────── */}
        <section>
          <details className="rounded-xl bg-gray-900 p-4" open={sentRequestsCount > 0}>
            <summary className="cursor-pointer list-none">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-gray-200">Sent Requests</h2>
                {sentRequestsCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-sky-700 px-1.5 text-xs font-bold text-white">
                    {sentRequestsCount}
                  </span>
                )}
              </div>
            </summary>

            {sentRequestsCount === 0 ? (
              <div className="mt-3 rounded-lg bg-gray-950 p-4 text-center text-gray-500">
                <p>No outgoing pending requests</p>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                {sentPendingScores.map((activity) => (
                  <div key={`sent-score-${activity.id}`} className="rounded-lg bg-gray-950 p-3">
                    <p className="font-medium text-gray-100">{activity.title}</p>
                    <p className="mt-1 text-xs text-sky-400">Scoring request pending</p>
                  </div>
                ))}

                {sentPendingSchedules.map((schedule) => (
                  <div key={`sent-schedule-${schedule.id}`} className="rounded-lg bg-gray-950 p-3">
                    <p className="font-medium text-gray-100">{schedule.activity_title}</p>
                    {(schedule.scheduled_for || schedule.proposed_time) && (
                      <p className="text-sm text-gray-400">
                        Proposed for{' '}
                        {new Date(schedule.scheduled_for || schedule.proposed_time).toLocaleDateString(undefined, {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-sky-400">Schedule request pending</p>
                  </div>
                ))}

                {sentDeletionRequests.map((req) => (
                  <div key={`sent-delete-${req.id}`} className="rounded-lg bg-gray-950 p-3">
                    <p className="font-medium text-gray-100">{req.activity_title}</p>
                    {req.reason && <p className="mt-0.5 text-sm text-gray-400 italic">"{req.reason}"</p>}
                    <p className="mt-1 text-xs text-sky-400">Deletion request pending</p>
                  </div>
                ))}
              </div>
            )}
          </details>
        </section>
      </div>

      {/* Score form modal */}
      <Modal open={showScoreModal} onClose={() => setShowScoreModal(false)} title="Rate This Activity">
        {scoringActivity && (
          <ScoreForm
            activity={scoringActivity}
            onSubmit={handleScoreSubmit}
            onClose={() => setShowScoreModal(false)}
          />
        )}
      </Modal>
    </div>
  );
}
