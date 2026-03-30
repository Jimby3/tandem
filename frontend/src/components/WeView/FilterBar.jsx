import { useDispatch, useSelector } from 'react-redux';
import { setFilter, clearFilters } from '../../store/slices/activitiesSlice';

const EFFORT_LEVELS = ['Low', 'Medium', 'High'];
const LOCATIONS = ['Home', 'Outdoor', 'Indoor'];
const PREDEFINED_TAGS = ['Date Night', 'Adventure', 'Relaxation', 'Food', 'Creative', 'Exercise', 'Learning', 'Social'];

export default function FilterBar() {
  const dispatch = useDispatch();
  const filters = useSelector((state) => state.activities.filters);

  return (
    <div className="space-y-3 rounded-xl bg-gray-900 p-4">
      {/* Search */}
      <input
        type="text"
        value={filters.search}
        onChange={(e) => dispatch(setFilter({ key: 'search', value: e.target.value }))}
        placeholder="Search activities..."
        className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
      />

      {/* Effort */}
      <div className="flex flex-wrap gap-2">
        <span className="text-xs text-gray-400 self-center mr-1">Effort:</span>
        {EFFORT_LEVELS.map((level) => (
          <button
            key={level}
            onClick={() =>
              dispatch(setFilter({ key: 'effort', value: filters.effort === level ? null : level }))
            }
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              filters.effort === level
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
            }`}
          >
            {level}
          </button>
        ))}
      </div>

      {/* Location */}
      <div className="flex flex-wrap gap-2">
        <span className="text-xs text-gray-400 self-center mr-1">Location:</span>
        {LOCATIONS.map((loc) => (
          <button
            key={loc}
            onClick={() =>
              dispatch(setFilter({ key: 'location', value: filters.location === loc ? null : loc }))
            }
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              filters.location === loc
                ? 'bg-violet-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
            }`}
          >
            {loc}
          </button>
        ))}
      </div>

      {/* Tags */}
      <div className="flex flex-wrap gap-2">
        <span className="text-xs text-gray-400 self-center mr-1">Tags:</span>
        {PREDEFINED_TAGS.map((tag) => (
          <button
            key={tag}
            onClick={() => {
              const current = filters.tags || [];
              const next = current.includes(tag)
                ? current.filter((t) => t !== tag)
                : [...current, tag];
              dispatch(setFilter({ key: 'tags', value: next }));
            }}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              (filters.tags || []).includes(tag)
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* Clear */}
      {(filters.search || filters.effort || filters.location || (filters.tags && filters.tags.length > 0)) && (
        <button
          onClick={() => dispatch(clearFilters())}
          className="text-xs text-indigo-400 hover:text-indigo-300"
        >
          Clear all filters
        </button>
      )}
    </div>
  );
}
