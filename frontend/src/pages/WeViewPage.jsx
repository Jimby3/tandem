import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { fetchActivities, deleteActivity } from '../store/slices/activitiesSlice';
import { proposeSchedule } from '../store/slices/scheduleSlice';
import { requestDeletion } from '../store/slices/deletionRequestsSlice';
import { addNotification } from '../store/slices/notificationsSlice';
import FilterBar from '../components/WeView/FilterBar';
import ActivityList from '../components/WeView/ActivityList';
import ActivityForm from '../components/WeView/ActivityForm';
import ActivityDetail from '../components/WeView/ActivityDetail';
import CountdownWidget from '../components/Scheduling/CountdownWidget';
import ConfirmedSchedulesPanel from '../components/Scheduling/ConfirmedSchedulesPanel';
import ScheduleProposal from '../components/Scheduling/ScheduleProposal';
import Modal from '../components/Common/Modal';

export default function WeViewPage() {
  const dispatch = useDispatch();

  const [showActivityForm, setShowActivityForm] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [editActivity, setEditActivity] = useState(null);
  const [scheduleActivity, setScheduleActivity] = useState(null);

  useEffect(() => {
    dispatch(fetchActivities());
  }, [dispatch]);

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

  const handleSchedule = (activity) => {
    setScheduleActivity(activity);
    setSelectedActivity(null);
  };

  const handleScheduleSubmit = async ({ scheduledAt }) => {
    if (!scheduleActivity) return;
    try {
      const result = await dispatch(proposeSchedule({ 
        activityId: scheduleActivity.id, 
        proposed_time: scheduledAt 
      })).unwrap();
      
      // Check if there are conflicts in the response
      if (result.conflicts && result.conflicts.length > 0) {
        dispatch(addNotification({ 
          type: 'warning', 
          message: `Schedule proposed (${result.conflicts.length} calendar conflict${result.conflicts.length > 1 ? 's' : ''})` 
        }));
      } else {
        dispatch(addNotification({ type: 'success', message: 'Schedule proposed!' }));
      }
      
      setScheduleActivity(null);
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to propose schedule' }));
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 pb-24">
      <div className="mx-auto max-w-2xl px-4 pt-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-100">Activities</h1>
        </div>

        {/* Countdown widget */}
        <CountdownWidget />

        {/* Confirmed schedules management */}
        <ConfirmedSchedulesPanel />

        {/* Filter bar */}
        <FilterBar />

        {/* Activity list */}
        <ActivityList onSelect={setSelectedActivity} />
      </div>

      {/* Floating "+" button */}
      <button
        onClick={() => setShowActivityForm(true)}
        className="fixed bottom-24 right-4 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-500 active:scale-95 transition-transform"
        aria-label="Add activity"
      >
        <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      </button>

      {/* Activity form modal */}
      <ActivityForm open={showActivityForm} onClose={() => setShowActivityForm(false)} />

      {/* Activity detail modal */}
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
        onSchedule={handleSchedule}
      />

      {/* Activity edit form modal */}
      <ActivityForm
        key={editActivity?.id}
        open={!!editActivity}
        onClose={() => setEditActivity(null)}
        activity={editActivity}
      />

      {/* Schedule proposal modal */}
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
    </div>
  );
}
