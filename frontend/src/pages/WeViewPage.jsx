import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { fetchActivities, deleteActivity } from '../store/slices/activitiesSlice';
import { requestDeletion } from '../store/slices/deletionRequestsSlice';
import { addNotification } from '../store/slices/notificationsSlice';
import FilterBar from '../components/WeView/FilterBar';
import ActivityList from '../components/WeView/ActivityList';
import ActivityForm from '../components/WeView/ActivityForm';
import ActivityDetail from '../components/WeView/ActivityDetail';
import CountdownWidget from '../components/Scheduling/CountdownWidget';

export default function WeViewPage() {
  const dispatch = useDispatch();

  const [showActivityForm, setShowActivityForm] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [editActivity, setEditActivity] = useState(null);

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

  return (
    <div className="min-h-screen bg-gray-950 pb-24">
      <div className="mx-auto max-w-2xl px-4 pt-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-100">Activities</h1>
        </div>

        {/* Countdown widget */}
        <CountdownWidget />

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
      />

      {/* Activity edit form modal */}
      <ActivityForm
        key={editActivity?.id}
        open={!!editActivity}
        onClose={() => setEditActivity(null)}
        activity={editActivity}
      />
    </div>
  );
}
