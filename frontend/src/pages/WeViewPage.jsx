import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchActivities, deleteActivity } from '../store/slices/activitiesSlice';
import { proposeSchedule } from '../store/slices/scheduleSlice';
import { fetchMyScore, submitScore } from '../store/slices/scoresSlice';
import { requestDeletion } from '../store/slices/deletionRequestsSlice';
import { addNotification } from '../store/slices/notificationsSlice';
import FilterBar from '../components/WeView/FilterBar';
import ActivityList from '../components/WeView/ActivityList';
import ActivityForm from '../components/WeView/ActivityForm';
import ActivityDetail from '../components/WeView/ActivityDetail';
import ScheduleProposal from '../components/Scheduling/ScheduleProposal';
import ScoreForm from '../components/Scoring/ScoreForm';
import Modal from '../components/Common/Modal';
import { Link } from 'react-router-dom';
import { filterActivitiesForWeView } from '../utils/activityFilters';

export default function WeViewPage() {
  const dispatch = useDispatch();
  const items = useSelector((state) => state.activities.items);
  const filters = useSelector((state) => state.activities.filters);
  const myScores = useSelector((state) => state.scores.myScores);

  const [showActivityForm, setShowActivityForm] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [editActivity, setEditActivity] = useState(null);
  const [scheduleActivity, setScheduleActivity] = useState(null);
  const [scoreActivity, setScoreActivity] = useState(null);
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  useEffect(() => {
    dispatch(fetchActivities());
  }, [dispatch]);

  const schedulableSelection = useMemo(() => {
    if (!selectedActivity) return null;
    if (selectedActivity.status === 'ReadyForScoring' || selectedActivity.status === 'Archived') return null;
    return selectedActivity;
  }, [selectedActivity]);

  const filteredCount = useMemo(
    () => filterActivitiesForWeView(items, filters).length,
    [items, filters]
  );

  const scoreEditableSelection = useMemo(() => {
    if (!selectedActivity) return null;
    if (selectedActivity.avg_score == null) return null;
    return selectedActivity;
  }, [selectedActivity]);

  const handleDelete = async (id) => {
    try {
      await dispatch(deleteActivity(id)).unwrap();
      dispatch(addNotification({ type: 'success', message: 'Activity deleted' }));
      setSelectedActivity(null);
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to delete activity' }));
    }
  };

  const handleRequestDeletion = async (activity) => {
    try {
      await dispatch(requestDeletion({ activityId: activity.id })).unwrap();
      dispatch(addNotification({ type: 'success', message: 'Deletion request sent' }));
      setSelectedActivity(null);
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to send deletion request' }));
    }
  };

  const handleScheduleSubmit = async ({ scheduledAt, conflicts }) => {
    if (!scheduleActivity) return;
    try {
      const result = await dispatch(
        proposeSchedule({
          activityId: scheduleActivity.id,
          proposed_time: scheduledAt,
        })
      ).unwrap();

      if (result.conflicts?.length > 0 || conflicts?.length > 0) {
        const count = result.conflicts?.length ?? conflicts.length;
        dispatch(
          addNotification({
            type: 'warning',
            message: `Schedule proposed (${count} calendar conflict${count > 1 ? 's' : ''})`,
          })
        );
      } else {
        dispatch(addNotification({ type: 'success', message: 'Schedule proposed!' }));
      }
      setScheduleActivity(null);
      setSelectedActivity(null);
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to propose schedule' }));
    }
  };

  const handleEditScore = async (activity) => {
    try {
      await dispatch(fetchMyScore(activity.id)).unwrap();
      setSelectedActivity(null);
      setScoreActivity(activity);
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Could not load your current score' }));
    }
  };

  const handleScoreSubmit = async (score) => {
    if (!scoreActivity) return;
    try {
      await dispatch(submitScore({ activityId: scoreActivity.id, score })).unwrap();
      dispatch(addNotification({ type: 'success', message: 'Score updated!' }));
      dispatch(fetchActivities());
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to update score' }));
    }
    setScoreActivity(null);
  };

  return (
    <div>
      <div className="page-shell space-y-4">
        <section className="panel space-y-4">
          <div className="space-y-3 rounded-2xl border border-white/10 bg-slate-900/40 p-3 sm:p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-white">Activity Library</h2>
                <p className="text-sm text-slate-400">Open an activity to edit it, remove it, or schedule it.</p>
              </div>
              <div className="shrink-0 rounded-xl border border-emerald-300/60 bg-emerald-500/20 px-3 py-2 text-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-100">Activities</p>
                <p className="text-xl font-black leading-5 text-emerald-50">{filteredCount}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link to="/schedule" className="btn-primary px-3 py-2 text-xs sm:text-sm">
                View Scheduled Events
              </Link>
              <button
                type="button"
                onClick={() => setFiltersExpanded((v) => !v)}
                className="btn-secondary px-3 py-2 text-xs sm:text-sm"
              >
                {filtersExpanded ? 'Hide Filters' : 'Show Filters'}
              </button>
            </div>
          </div>

          {filtersExpanded && <FilterBar />}

          <ActivityList onSelect={setSelectedActivity} />
        </section>
      </div>

      <button
        onClick={() => setShowActivityForm(true)}
        className="floating-action"
        aria-label="Add activity"
      >
        <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      </button>

      <ActivityForm open={showActivityForm} onClose={() => setShowActivityForm(false)} />

      <ActivityDetail
        activity={selectedActivity}
        open={!!selectedActivity}
        onClose={() => setSelectedActivity(null)}
        onEdit={(act) => {
          setSelectedActivity(null);
          setEditActivity(act);
        }}
        onDelete={handleDelete}
        onRequestDeletion={handleRequestDeletion}
        onSchedule={(activity) => {
          setSelectedActivity(null);
          setScheduleActivity(activity);
        }}
        canSchedule={!!schedulableSelection}
        canEditScore={!!scoreEditableSelection}
        onEditScore={handleEditScore}
      />

      <ActivityForm
        key={editActivity?.id}
        open={!!editActivity}
        onClose={() => setEditActivity(null)}
        activity={editActivity}
      />
      <Modal
        open={!!scheduleActivity}
        onClose={() => setScheduleActivity(null)}
        title="Schedule Activity"
      >
        <ScheduleProposal
          activity={scheduleActivity}
          onSubmit={handleScheduleSubmit}
          onClose={() => setScheduleActivity(null)}
        />
      </Modal>
      <Modal
        open={!!scoreActivity}
        onClose={() => setScoreActivity(null)}
        title="Edit Score"
      >
        {scoreActivity && (
          <ScoreForm
            activity={scoreActivity}
            initialScore={myScores[scoreActivity.id] ?? 50}
            submitLabel={myScores[scoreActivity.id] != null ? 'Update Score' : 'Submit Score'}
            onSubmit={handleScoreSubmit}
            onClose={() => setScoreActivity(null)}
          />
        )}
      </Modal>
    </div>
  );
}
