import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchActivities } from '../store/slices/activitiesSlice';
import { addNotification } from '../store/slices/notificationsSlice';
import { fetchReadyToScore, submitScore } from '../store/slices/scoresSlice';
import FilterBar from '../components/WeView/FilterBar';
import ActivityList from '../components/WeView/ActivityList';
import ActivityForm from '../components/WeView/ActivityForm';
import ActivityDetail from '../components/WeView/ActivityDetail';
import CountdownWidget from '../components/Scheduling/CountdownWidget';
import ReadyToScoreBanner from '../components/Scoring/ReadyToScoreBanner';
import ScoreForm from '../components/Scoring/ScoreForm';
import Modal from '../components/Common/Modal';

export default function WeViewPage() {
  const dispatch = useDispatch();
  const items = useSelector((state) => state.activities.items);

  const [showActivityForm, setShowActivityForm] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [editActivity, setEditActivity] = useState(null);
  const [scoringActivity, setScoringActivity] = useState(null);
  const [showScoreModal, setShowScoreModal] = useState(false);

  useEffect(() => {
    dispatch(fetchActivities());
  }, [dispatch]);

  const readyToScore = useSelector((state) => state.scores.readyToScore);

  useEffect(() => {
    dispatch(fetchReadyToScore());
  }, [dispatch]);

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

  const handleReadyToScoreClick = () => {
    if (readyToScore.length > 0) {
      setScoringActivity(readyToScore[0]);
      setShowScoreModal(true);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 pb-24">
      <div className="mx-auto max-w-2xl px-4 pt-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-100">We View</h1>
        </div>

        {/* Countdown widget */}
        <CountdownWidget />

        {/* Ready to score banner */}
        {readyToScore.length > 0 && (
          <ReadyToScoreBanner count={readyToScore.length} onClick={handleReadyToScoreClick} />
        )}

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
      />

      {/* Activity edit form modal */}
      <ActivityForm
        open={!!editActivity}
        onClose={() => setEditActivity(null)}
        activity={editActivity}
      />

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
