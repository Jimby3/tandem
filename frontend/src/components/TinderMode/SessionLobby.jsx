// frontend/src/components/TinderMode/SessionLobby.jsx
import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createTinderSession, joinTinderSession, fetchActiveSession, cancelTinderSession } from '../../store/slices/tinderSlice';
import { useTags } from '../../hooks/useTags';
import { filterActivitiesForRightNow } from '../../utils/activityFilters';
import { getWatchLibrary } from '../../services/watchApi';

const EFFORT_LEVELS = ['Low', 'Medium', 'High'];
const LOCATIONS = ['Home', 'Out'];

export default function SessionLobby() {
  const dispatch = useDispatch();
  const { session, loading } = useSelector((state) => state.tinder);
  const userId = useSelector((state) => state.auth.userId);
  const activities = useSelector((state) => state.activities.items);

  const [mode, setMode] = useState('activity'); // 'activity' | 'watch'
  const [activityFilters, setActivityFilters] = useState({ effort_level: '', location_type: '', tags: [] });
  const [watchFilters, setWatchFilters] = useState({ type: '', genres: [], max_duration: '' });
  const [library, setLibrary] = useState({ types: [], genres: [] });
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState(null);

  const availableTags = useTags();
  const matchingCount = filterActivitiesForRightNow(activities, activityFilters).length;
  const isMySession = session && String(session.created_by_user_id) === String(userId);

  useEffect(() => {
    dispatch(fetchActiveSession());
  }, [dispatch]);

  useEffect(() => {
    if (mode === 'watch' && library.genres.length === 0) {
      setLibraryLoading(true);
      setLibraryError(null);
      getWatchLibrary()
        .then((res) => setLibrary(res.data))
        .catch(() => setLibraryError('Could not reach Plex — is it running?'))
        .finally(() => setLibraryLoading(false));
    }
  }, [mode]);

  const toggleActivityTag = (tag) => {
    setActivityFilters((f) => ({
      ...f,
      tags: f.tags.includes(tag) ? f.tags.filter((t) => t !== tag) : [...f.tags, tag],
    }));
  };

  const toggleWatchGenre = (genre) => {
    setWatchFilters((f) => ({
      ...f,
      genres: f.genres.includes(genre) ? f.genres.filter((g) => g !== genre) : [...f.genres, genre],
    }));
  };

  const handleCreate = () => {
    if (mode === 'watch') {
      const cleanFilters = {};
      if (watchFilters.type) cleanFilters.type = watchFilters.type;
      if (watchFilters.genres.length > 0) cleanFilters.genres = watchFilters.genres;
      if (watchFilters.max_duration) cleanFilters.max_duration = Number(watchFilters.max_duration);
      dispatch(createTinderSession({ filters: cleanFilters, sessionType: 'watch' }));
    } else {
      const cleanFilters = {};
      if (activityFilters.effort_level) cleanFilters.effort_level = activityFilters.effort_level;
      if (activityFilters.location_type) cleanFilters.location_type = activityFilters.location_type;
      if (activityFilters.tags.length > 0) cleanFilters.tags = activityFilters.tags;
      dispatch(createTinderSession({ filters: cleanFilters, sessionType: 'activity' }));
    }
  };

  const handleJoin = () => {
    if (session?.id) dispatch(joinTinderSession(session.id));
  };

  // Current user created the session — show waiting screen
  if (session?.status === 'Waiting' && isMySession) {
    return (
      <div className="flex flex-col items-center gap-6 py-8">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900/75 p-6 text-center shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/15">
            <svg className="h-8 w-8 text-emerald-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-white">Waiting for Partner</h3>
          <p className="mt-2 text-sm text-slate-300/80">
            Session ready with {session.activities?.length || 0}{' '}
            {session.session_type === 'watch' ? 'titles' : 'activities'}. Share the app with your partner to join.
          </p>
          <button onClick={() => dispatch(cancelTinderSession(session.id))} className="btn-secondary mt-5 w-full">
            Cancel Session
          </button>
        </div>
      </div>
    );
  }

  // Partner created the session — show join option
  if (session?.status === 'Waiting' && !isMySession) {
    const isWatch = session.session_type === 'watch';
    return (
      <div className="flex flex-col items-center gap-6 py-8">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900/75 p-6 text-center shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/15">
            <svg className="h-8 w-8 text-emerald-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-white">Session Waiting</h3>
          <p className="mt-2 text-sm text-slate-300/80">
            Your partner started a {isWatch ? 'Watch' : 'Activity'} session. Ready to join?
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {session.activities?.length || '?'} {isWatch ? 'titles' : 'activities'} loaded
          </p>
          <button onClick={handleJoin} disabled={loading} className="btn-primary mt-5 w-full">
            {loading ? 'Joining...' : 'Join Session'}
          </button>
        </div>
      </div>
    );
  }

  // No session — show create option
  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="w-full max-w-sm space-y-5 rounded-3xl border border-white/10 bg-slate-900/75 p-6 shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
        <h3 className="text-center text-lg font-semibold text-white">Start a Session</h3>

        {/* Mode picker */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode('activity')}
            className={`flex-1 rounded-xl border py-2 text-sm font-medium transition ${
              mode === 'activity'
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
            }`}
          >
            Activity
          </button>
          <button
            type="button"
            onClick={() => setMode('watch')}
            className={`flex-1 rounded-xl border py-2 text-sm font-medium transition ${
              mode === 'watch'
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
            }`}
          >
            Watch
          </button>
        </div>

        {mode === 'activity' ? (
          <>
            <p className="text-center text-sm text-slate-300/80">Pick filters, then swipe together.</p>
            <div className="rounded-xl border-2 border-emerald-300 bg-emerald-500/20 p-3 text-center">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-100">Issue Count</p>
              <p className="text-2xl font-black leading-6 text-emerald-50">{matchingCount}</p>
              <p className="mt-1 text-xs text-emerald-100/90">matching Right Now results</p>
            </div>

            {/* Effort filter */}
            <div>
              <label className="field-label">Effort Level</label>
              <div className="flex gap-2">
                {EFFORT_LEVELS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setActivityFilters((f) => ({ ...f, effort_level: f.effort_level === level ? '' : level }))}
                    className={`flex-1 rounded-xl border py-2 text-sm font-medium transition ${
                      activityFilters.effort_level === level
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            {/* Location filter */}
            <div>
              <label className="field-label">Location</label>
              <div className="flex gap-2">
                {LOCATIONS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setActivityFilters((f) => ({ ...f, location_type: f.location_type === loc ? '' : loc }))}
                    className={`flex-1 rounded-xl border py-2 text-sm font-medium transition ${
                      activityFilters.location_type === loc
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </div>

            {/* Tags filter */}
            <div>
              <label className="field-label">Tags (any match)</label>
              <div className="flex flex-wrap gap-2">
                {availableTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleActivityTag(tag)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      activityFilters.tags.includes(tag)
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            <p className="text-center text-sm text-slate-300/80">Pick from your Plex library together.</p>

            {libraryError && (
              <div className="rounded-xl border border-red-400/30 bg-red-500/15 p-3 text-center text-sm text-red-300">
                {libraryError}
              </div>
            )}

            {libraryLoading ? (
              <p className="text-center text-sm text-slate-500">Loading Plex library...</p>
            ) : (
              <>
                {/* Type filter */}
                {library.types.length > 0 && (
                  <div>
                    <label className="field-label">Type</label>
                    <div className="flex gap-2">
                      {['movie', 'show'].filter((t) => library.types.includes(t)).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setWatchFilters((f) => ({ ...f, type: f.type === t ? '' : t }))}
                          className={`flex-1 rounded-xl border py-2 text-sm font-medium capitalize transition ${
                            watchFilters.type === t
                              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                              : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
                          }`}
                        >
                          {t === 'movie' ? 'Movies' : 'Shows'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Genre filter */}
                {library.genres.length > 0 && (
                  <div>
                    <label className="field-label">Genres (any match)</label>
                    <div className="flex flex-wrap gap-2">
                      {library.genres.map((genre) => (
                        <button
                          key={genre}
                          type="button"
                          onClick={() => toggleWatchGenre(genre)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                            watchFilters.genres.includes(genre)
                              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                              : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
                          }`}
                        >
                          {genre}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Max duration filter (movies only makes sense) */}
                <div>
                  <label className="field-label">Max Duration (minutes, optional)</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 120"
                    value={watchFilters.max_duration}
                    onChange={(e) => setWatchFilters((f) => ({ ...f, max_duration: e.target.value }))}
                    className="w-full rounded-xl border border-white/10 bg-slate-800/70 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400/60 focus:outline-none"
                  />
                </div>
              </>
            )}
          </>
        )}

        <button onClick={handleCreate} disabled={loading || (mode === 'watch' && !!libraryError)} className="btn-primary w-full">
          {loading ? 'Creating...' : 'Start Swiping'}
        </button>
      </div>
    </div>
  );
}
