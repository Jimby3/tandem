import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchReadyToScore, fetchSentPendingScores, submitScore, fetchMyScore } from '../store/slices/scoresSlice';
import { fetchActivities } from '../store/slices/activitiesSlice';
import {
  fetchPendingSchedules,
  fetchSentPendingSchedules,
  respondToSchedule,
  cancelSentSchedule,
  editSentSchedule,
} from '../store/slices/scheduleSlice';
import {
  fetchPendingDeletionRequests,
  fetchSentPendingDeletionRequests,
  approveDeletionRequest,
  rejectDeletionRequest,
  cancelDeletionRequest,
} from '../store/slices/deletionRequestsSlice';
import { addNotification } from '../store/slices/notificationsSlice';
import ScoreForm from '../components/Scoring/ScoreForm';
import Modal from '../components/Common/Modal';
import { formatLocalTime } from '../utils/timezone';

export default function RequestsPage() {
  const dispatch = useDispatch();
  const readyToScore = useSelector((state) => state.scores.readyToScore);
  const sentPendingScores = useSelector((state) => state.scores.sentPending);
  const myScores = useSelector((state) => state.scores.myScores);
  const pendingSchedules = useSelector((state) => state.schedule.pending);
  const sentPendingSchedules = useSelector((state) => state.schedule.sentPending);
  const deletionRequests = useSelector((state) => state.deletionRequests.items);
  const sentDeletionRequests = useSelector((state) => state.deletionRequests.sentItems);

  const [scoringActivity, setScoringActivity] = useState(null);
  const [showScoreModal, setShowScoreModal] = useState(false);
  const [activeInboxTab, setActiveInboxTab] = useState('all');
  const [editingSentSchedule, setEditingSentSchedule] = useState(null);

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
    dispatch(fetchMyScore(activity.id));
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

  const handleCancelSentSchedule = async (id) => {
    try {
      await dispatch(cancelSentSchedule(id)).unwrap();
      dispatch(addNotification({ type: 'success', message: 'Pending schedule cancelled' }));
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to cancel pending schedule' }));
    }
  };

  const handleCancelSentDeletionRequest = async (requestId) => {
    try {
      await dispatch(cancelDeletionRequest(requestId)).unwrap();
      dispatch(addNotification({ type: 'success', message: 'Deletion request cancelled' }));
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to cancel deletion request' }));
    }
  };

  const handleEditSentSchedule = async ({ scheduledAt }) => {
    if (!editingSentSchedule?.id) return;
    try {
      await dispatch(editSentSchedule({ id: editingSentSchedule.id, proposed_time: scheduledAt })).unwrap();
      dispatch(addNotification({ type: 'success', message: 'Pending schedule updated' }));
      setEditingSentSchedule(null);
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to edit pending schedule' }));
    }
  };

  const sentRequestsCount = sentPendingScores.length + sentPendingSchedules.length + sentDeletionRequests.length;
  const totalCount = readyToScore.length + pendingSchedules.length + deletionRequests.length;
  const hasIncomingRequests = totalCount > 0;
  const hasSentRequests = sentRequestsCount > 0;
  const hasAnyRequests = hasIncomingRequests || hasSentRequests;
  const hasPushFailureFallback = pendingSchedules.some((schedule) => schedule.push_status === 'failed');
  const inboxTabs = [
    { key: 'all', label: 'All', count: totalCount },
    { key: 'score', label: 'Score', count: readyToScore.length },
    { key: 'schedule', label: 'Schedule', count: pendingSchedules.length },
    { key: 'delete', label: 'Delete', count: deletionRequests.length },
  ];
  const showScoreSection = activeInboxTab === 'all' || activeInboxTab === 'score';
  const showScheduleSection = activeInboxTab === 'all' || activeInboxTab === 'schedule';
  const showDeleteSection = activeInboxTab === 'all' || activeInboxTab === 'delete';

  return (
    <div>
      <div className="page-shell space-y-6">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-white">Needs Your Response</h2>
          {totalCount > 0 && (
            <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full border border-emerald-400/60 bg-emerald-500/20 px-1.5 text-xs font-bold text-emerald-200">
              {totalCount}
            </span>
          )}
        </div>

        {!hasAnyRequests && (
          <section className="panel border border-white/10 bg-slate-900/45 py-12 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/25 bg-emerald-500/10 text-emerald-300">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-base font-semibold text-slate-200">You’re all caught up</p>
            <p className="mt-2 text-sm text-slate-500">
              New scores, schedules, and deletion requests will appear here.
            </p>
          </section>
        )}

        {hasIncomingRequests && (
        <>
        <div className="segmented grid-cols-4">
          {inboxTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveInboxTab(tab.key)}
              className={`segmented-item ${activeInboxTab === tab.key ? 'segmented-item-active' : ''}`}
            >
              {tab.label} {tab.count > 0 ? `(${tab.count})` : ''}
            </button>
          ))}
        </div>

        {showScoreSection && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-base font-semibold text-white">Needs Scoring</h2>
            {readyToScore.length > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/20 px-1.5 text-xs font-bold text-emerald-200">
                {readyToScore.length}
              </span>
            )}
          </div>

          {readyToScore.length === 0 ? (
            <div className="rounded-xl p-6 text-center text-slate-500">
              <p>Nothing to score right now</p>
            </div>
          ) : (
            <div className="space-y-2">
              {readyToScore.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-center justify-between gap-3 rounded-xl p-4"
                >
                  <div className="flex-1 min-w-0">
                    <h3 className="truncate font-medium text-white">{activity.title}</h3>
                    {activity.description && (
                      <p className="mt-0.5 line-clamp-1 text-sm text-slate-300/80">{activity.description}</p>
                    )}
                  </div>
                  <button
                    onClick={() => handleScoreClick(activity)}
                    className="btn-primary shrink-0"
                  >
                    Score It
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
        )}

        {showScheduleSection && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-base font-semibold text-white">Proposed Schedules</h2>
            {pendingSchedules.length > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/20 px-1.5 text-xs font-bold text-emerald-200">
                {pendingSchedules.length}
              </span>
            )}
          </div>

          {pendingSchedules.length === 0 ? (
            <div className="rounded-xl p-6 text-center text-slate-500">
              <p className="font-medium text-slate-300">No pending notifications</p>
              <p className="mt-2 text-sm text-slate-500">
                You’re all caught up. New schedule updates and requests will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {pendingSchedules.map((schedule) => (
                <div
                  key={schedule.id}
                  className="space-y-3 rounded-xl p-4"
                >
                  <div>
                    <h3 className="font-medium text-white">{schedule.activity_title}</h3>
                    {(schedule.scheduled_for || schedule.proposed_time) && (
                      <p className="mt-0.5 text-sm text-slate-300/80">
                        {formatLocalTime(schedule.scheduled_for || schedule.proposed_time, {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    )}
                    {schedule.proposed_by_username && (
                      <p className="mt-0.5 text-xs text-slate-500">Proposed by {schedule.proposed_by_username}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleConfirmSchedule(schedule.id)}
                      className="btn-success flex-1"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => handleCancelSchedule(schedule.id)}
                      className="btn-secondary flex-1"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {hasPushFailureFallback && (
            <p className="text-xs text-red-300">
              Push delivery failed. Open Requests to respond in-app and continue.
            </p>
          )}
        </section>
        )}

        {showDeleteSection && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-base font-semibold text-white">Deletion Requests</h2>
            {deletionRequests.length > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full border border-red-400/50 bg-red-500/20 px-1.5 text-xs font-bold text-red-200">
                {deletionRequests.length}
              </span>
            )}
          </div>

          {deletionRequests.length === 0 ? (
            <div className="rounded-xl p-6 text-center text-slate-500">
              <p>No deletion requests</p>
            </div>
          ) : (
            <div className="space-y-2">
              {deletionRequests.map((req) => (
                <div
                  key={req.id}
                  className="space-y-3 rounded-xl p-4"
                >
                  <div>
                    <h3 className="font-medium text-white">{req.activity_title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Requested by {req.requested_by_username}
                    </p>
                    {req.reason && (
                      <p className="mt-1 text-sm italic text-slate-300/80">"{req.reason}"</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleApproveDeletion(req.id)}
                      className="btn-danger flex-1"
                    >
                      Delete It
                    </button>
                    <button
                      onClick={() => handleRejectDeletion(req.id)}
                      className="btn-secondary flex-1"
                    >
                      Keep It
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        )}
        </>
        )}

        {hasSentRequests && (
        <section className="pb-2">
          <details className="panel" open={sentRequestsCount > 0}>
            <summary className="cursor-pointer list-none">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-white">Sent Requests</h2>
                {sentRequestsCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/20 px-1.5 text-xs font-bold text-emerald-200">
                    {sentRequestsCount}
                  </span>
                )}
              </div>
            </summary>

            {sentRequestsCount === 0 ? (
              <div className="mt-3 rounded-xl p-4 text-center text-slate-500">
                <p>No outgoing pending requests</p>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                {sentPendingScores.map((activity) => (
                  <div key={`sent-score-${activity.id}`} className="flex items-center justify-between gap-3 rounded-xl p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-white">{activity.title}</p>
                      <p className="mt-1 text-xs text-emerald-300">Scoring request pending</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleScoreClick(activity)}
                      className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                    >
                      Edit Score
                    </button>
                  </div>
                ))}

                {sentPendingSchedules.map((schedule) => (
                  <div key={`sent-schedule-${schedule.id}`} className="rounded-xl p-3">
                    <p className="font-medium text-white">{schedule.activity_title}</p>
                    {(schedule.scheduled_for || schedule.proposed_time) && (
                      <p className="text-sm text-slate-300/80">
                        Proposed for{' '}
                         {formatLocalTime(schedule.scheduled_for || schedule.proposed_time, {
                           weekday: 'short',
                           month: 'short',
                           day: 'numeric',
                           hour: '2-digit',
                           minute: '2-digit',
                         })}
                       </p>
                     )}
                     <p className="mt-1 text-xs text-emerald-300">Schedule request pending</p>
                     <button
                       type="button"
                       onClick={() => handleCancelSentSchedule(schedule.id)}
                       className="btn-secondary mt-2 px-3 py-1.5 text-xs"
                     >
                       Cancel Request
                     </button>
                     <button
                       type="button"
                       onClick={() => setEditingSentSchedule(schedule)}
                       className="btn-secondary mt-2 ml-2 px-3 py-1.5 text-xs"
                     >
                       Edit Request
                     </button>
                   </div>
                 ))}

                {sentDeletionRequests.map((req) => (
                   <div key={`sent-delete-${req.id}`} className="rounded-xl p-3">
                     <p className="font-medium text-white">{req.activity_title}</p>
                     {req.reason && <p className="mt-0.5 text-sm italic text-slate-300/80">"{req.reason}"</p>}
                     <p className="mt-1 text-xs text-emerald-300">Deletion request pending</p>
                     <button
                       type="button"
                       onClick={() => handleCancelSentDeletionRequest(req.id)}
                       className="btn-secondary mt-2 px-3 py-1.5 text-xs"
                     >
                       Cancel Request
                     </button>
                   </div>
                 ))}
              </div>
            )}
          </details>
        </section>
        )}
      </div>

      {/* Score form modal */}
      <Modal open={showScoreModal} onClose={() => setShowScoreModal(false)} title="Rate This Activity">
        {scoringActivity && (
          <ScoreForm
            activity={scoringActivity}
            initialScore={myScores[scoringActivity.id] ?? 50}
            submitLabel={myScores[scoringActivity.id] != null ? 'Update Score' : 'Submit Score'}
            onSubmit={handleScoreSubmit}
            onClose={() => setShowScoreModal(false)}
          />
        )}
      </Modal>
      <Modal
        open={!!editingSentSchedule}
        onClose={() => setEditingSentSchedule(null)}
        title="Edit Pending Schedule"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-300">{editingSentSchedule?.activity_title}</p>
          <ScheduleEditInline onSubmit={handleEditSentSchedule} onClose={() => setEditingSentSchedule(null)} />
        </div>
      </Modal>
    </div>
  );
}

function ScheduleEditInline({ onSubmit, onClose }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!date || !time) return;
    onSubmit({ scheduledAt: new Date(`${date}T${time}`).toISOString() });
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <input type="date" className="field-input" value={date} onChange={(e) => setDate(e.target.value)} required />
      <input type="time" className="field-input text-base" value={time} onChange={(e) => setTime(e.target.value)} required />
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
        <button type="submit" className="btn-primary flex-1">Save</button>
      </div>
    </form>
  );
}
