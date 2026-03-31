// frontend/src/components/TinderMode/SessionLobby.jsx
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createTinderSession, joinTinderSession, fetchActiveSession } from '../../store/slices/tinderSlice';
import { useEffect } from 'react';

const EFFORT_LEVELS = ['Low', 'Medium', 'High'];
const LOCATIONS = ['Home', 'Outdoor', 'Indoor'];

export default function SessionLobby() {
  const dispatch = useDispatch();
  const { session, loading } = useSelector((state) => state.tinder);
  const [filters, setFilters] = useState({ effort_level: '', location_type: '' });

  useEffect(() => {
    dispatch(fetchActiveSession());
  }, [dispatch]);

  const handleCreate = () => {
    const cleanFilters = {};
    if (filters.effort_level) cleanFilters.effort_level = filters.effort_level;
    if (filters.location_type) cleanFilters.location_type = filters.location_type;
    dispatch(createTinderSession(cleanFilters));
  };

  const handleJoin = () => {
    if (session?.id) dispatch(joinTinderSession(session.id));
  };

  // Someone else created a session — show join option
  if (session?.status === 'Waiting') {
    return (
      <div className="flex flex-col items-center gap-6 py-8">
        <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 text-center w-full max-w-sm">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-indigo-950 border border-indigo-800">
            <svg className="h-8 w-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-100">Session Waiting</h3>
          <p className="mt-2 text-sm text-gray-400">Your partner started a session. Ready to join?</p>
          <p className="mt-1 text-xs text-gray-500">
            {session.activities?.length || '?'} activities loaded
          </p>
          <button
            onClick={handleJoin}
            disabled={loading}
            className="mt-5 w-full rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {loading ? 'Joining...' : 'Join Session'}
          </button>
        </div>
      </div>
    );
  }

  // No session — show create option
  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 w-full max-w-sm space-y-5">
        <h3 className="text-lg font-semibold text-gray-100 text-center">Start a Session</h3>
        <p className="text-sm text-gray-400 text-center">Pick filters to narrow your activities, then swipe together.</p>

        {/* Effort filter */}
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300">Effort Level</label>
          <div className="flex gap-2">
            {EFFORT_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setFilters((f) => ({ ...f, effort_level: f.effort_level === level ? '' : level }))}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
                  filters.effort_level === level
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        {/* Location filter */}
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300">Location</label>
          <div className="flex gap-2">
            {LOCATIONS.map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setFilters((f) => ({ ...f, location_type: f.location_type === loc ? '' : loc }))}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
                  filters.location_type === loc
                    ? 'bg-violet-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                }`}
              >
                {loc}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleCreate}
          disabled={loading}
          className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {loading ? 'Creating...' : 'Start Swiping'}
        </button>
      </div>
    </div>
  );
}
