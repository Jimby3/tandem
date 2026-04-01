import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { createActivity, updateActivity } from '../../store/slices/activitiesSlice';
import { addNotification } from '../../store/slices/notificationsSlice';
import Modal from '../Common/Modal';
import { useTags } from '../../hooks/useTags';

const EFFORT_LEVELS = ['Low', 'Medium', 'High'];
const LOCATIONS = ['Home', 'Out'];

export default function ActivityForm({ open, onClose, activity = null }) {
  const dispatch = useDispatch();
  const isEdit = !!activity;
  const availableTags = useTags();

  const [form, setForm] = useState({
    title: activity?.title || '',
    description: activity?.description || '',
    effort_level: activity?.effort_level || 'Medium',
    location_type: activity?.location_type || 'Home',
    distance_miles: activity?.distance_miles || '',
    duration_minutes: activity?.duration_minutes || '',
    tags: activity?.tags || [],
    links: activity?.links?.join('\n') || '',
    is_repeatable: activity?.is_repeatable || false,
    privacy: activity?.privacy || 'Shared',
  });

  const [customTag, setCustomTag] = useState('');

  const handleChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const toggleTag = (tag) => {
    setForm((prev) => ({
      ...prev,
      tags: prev.tags.includes(tag) ? prev.tags.filter((t) => t !== tag) : [...prev.tags, tag],
    }));
  };

  const addCustomTag = () => {
    const tag = customTag.trim();
    if (tag && !form.tags.includes(tag)) {
      setForm((prev) => ({ ...prev, tags: [...prev.tags, tag] }));
      setCustomTag('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const data = {
      ...form,
      links: form.links
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      distance_miles: form.distance_miles !== '' ? form.distance_miles : null,
      duration_minutes: form.duration_minutes !== '' ? form.duration_minutes : null,
    };

    try {
      if (isEdit) {
        await dispatch(updateActivity({ id: activity.id, ...data })).unwrap();
        dispatch(addNotification({ type: 'success', message: 'Activity updated' }));
      } else {
        await dispatch(createActivity(data)).unwrap();
        dispatch(addNotification({ type: 'success', message: 'Activity created' }));
      }
      onClose();
    } catch (err) {
      dispatch(addNotification({ type: 'error', message: err || 'Something went wrong' }));
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit Activity' : 'New Activity'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Title */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-300">Title</label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => handleChange('title', e.target.value)}
            className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-gray-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {/* Description */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-300">Description</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => handleChange('description', e.target.value)}
            className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-gray-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {/* Effort */}
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300">Effort Level</label>
          <div className="flex gap-2">
            {EFFORT_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => handleChange('effort_level', level)}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
                  form.effort_level === level
                    ? level === 'Low'
                      ? 'bg-green-700 text-white'
                      : level === 'Medium'
                      ? 'bg-yellow-700 text-white'
                      : 'bg-red-700 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        {/* Location */}
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300">Location</label>
          <div className="flex gap-2">
            {LOCATIONS.map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => handleChange('location_type', loc)}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
                  form.location_type === loc
                    ? 'bg-violet-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                }`}
              >
                {loc}
              </button>
            ))}
          </div>
        </div>

        {/* Distance */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-300">Distance</label>
          <input
            type="text"
            value={form.distance_miles}
            onChange={(e) => handleChange('distance_miles', e.target.value)}
            placeholder="e.g., 5 miles"
            className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {/* Duration */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-300">Duration</label>
          <input
            type="text"
            value={form.duration_minutes}
            onChange={(e) => handleChange('duration_minutes', e.target.value)}
            placeholder="e.g., 2 hours"
            className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {/* Tags */}
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300">Tags</label>
          <div className="flex flex-wrap gap-2 mb-2">
            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  form.tags.includes(tag)
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={customTag}
              onChange={(e) => setCustomTag(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomTag())}
              placeholder="Add custom tag"
              className="flex-1 rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={addCustomTag}
              className="rounded-lg bg-gray-700 px-3 py-2 text-sm text-gray-300 hover:bg-gray-600"
            >
              Add
            </button>
          </div>
          {/* Show custom tags */}
          {form.tags.filter((t) => !availableTags.includes(t)).length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {form.tags
                .filter((t) => !availableTags.includes(t))
                .map((tag) => (
                  <span
                    key={tag}
                    className="flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-1 text-xs font-medium text-white"
                  >
                    {tag}
                    <button type="button" onClick={() => toggleTag(tag)} className="hover:text-red-300">
                      x
                    </button>
                  </span>
                ))}
            </div>
          )}
        </div>

        {/* Links */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-300">Links (one per line)</label>
          <textarea
            rows={2}
            value={form.links}
            onChange={(e) => handleChange('links', e.target.value)}
            placeholder="https://..."
            className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {/* Toggles */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-300">Repeatable</span>
          <button
            type="button"
            onClick={() => handleChange('is_repeatable', !form.is_repeatable)}
            className={`relative h-6 w-11 rounded-full transition-colors ${
              form.is_repeatable ? 'bg-indigo-600' : 'bg-gray-700'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                form.is_repeatable ? 'translate-x-5' : ''
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-300">Privacy</span>
          <div className="flex gap-2">
            {['Shared', 'Private'].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => handleChange('privacy', val)}
                className={`rounded-lg px-3 py-1 text-sm font-medium transition-colors ${
                  form.privacy === val
                    ? 'bg-violet-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                }`}
              >
                {val.charAt(0).toUpperCase() + val.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-500"
        >
          {isEdit ? 'Save Changes' : 'Create Activity'}
        </button>
      </form>
    </Modal>
  );
}
