import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setFilter, clearFilters } from '../../store/slices/activitiesSlice';
import { useTags } from '../../hooks/useTags';

const EFFORT_LEVELS = ['Low', 'Medium', 'High'];
const LOCATIONS = ['Home', 'Out'];

export default function FilterBar() {
  const dispatch = useDispatch();
  const filters = useSelector((state) => state.activities.filters);
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [tagSearch, setTagSearch] = useState('');
  const availableTags = useTags();

  const visibleTags = tagSearch
    ? availableTags.filter((t) => t.toLowerCase().includes(tagSearch.toLowerCase()))
    : availableTags;

  const hasActiveFilters = filters.search || filters.effort || filters.location || (filters.tags && filters.tags.length > 0);

  return (
    <div className="panel space-y-3">
      <input
        type="text"
        value={filters.search}
        onChange={(e) => dispatch(setFilter({ key: 'search', value: e.target.value }))}
        placeholder="Search activities..."
        className="field-input"
      />

      <div className="flex flex-wrap gap-2">
        <span className="mr-1 self-center text-xs text-slate-400">Effort:</span>
        {EFFORT_LEVELS.map((level) => (
          <button
            key={level}
            onClick={() =>
              dispatch(setFilter({ key: 'effort', value: filters.effort === level ? null : level }))
            }
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              filters.effort === level
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
            }`}
          >
            {level}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="mr-1 self-center text-xs text-slate-400">Location:</span>
        {LOCATIONS.map((loc) => (
          <button
            key={loc}
            onClick={() =>
              dispatch(setFilter({ key: 'location', value: filters.location === loc ? null : loc }))
            }
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              filters.location === loc
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
            }`}
          >
            {loc}
          </button>
        ))}
      </div>

      <div>
        <button
          onClick={() => setTagsExpanded((v) => !v)}
          className="flex items-center gap-1 text-xs text-slate-400 transition hover:text-slate-200"
        >
          <span>Tags{(filters.tags || []).length > 0 ? ` (${filters.tags.length})` : ''}</span>
          <svg
            className={`h-3 w-3 transition-transform ${tagsExpanded ? 'rotate-180' : ''}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {tagsExpanded && (
          <div className="mt-2 space-y-2">
            <input
              type="text"
              value={tagSearch}
              onChange={(e) => setTagSearch(e.target.value)}
              placeholder="Search tags..."
              className="field-input py-1.5 text-xs"
            />
            <div className="flex flex-wrap gap-2">
              {visibleTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => {
                    const current = filters.tags || [];
                    const next = current.includes(tag)
                      ? current.filter((t) => t !== tag)
                      : [...current, tag];
                    dispatch(setFilter({ key: 'tags', value: next }));
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    (filters.tags || []).includes(tag)
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {hasActiveFilters && (
        <button
          onClick={() => dispatch(clearFilters())}
          className="text-xs text-emerald-300 transition hover:text-emerald-200"
        >
          Clear all filters
        </button>
      )}
    </div>
  );
}
