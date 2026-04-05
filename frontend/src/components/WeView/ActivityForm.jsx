import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { createActivity, updateActivity } from '../../store/slices/activitiesSlice';
import { addNotification } from '../../store/slices/notificationsSlice';
import Modal from '../Common/Modal';
import { useTags } from '../../hooks/useTags';

const EFFORT_LEVELS = ['Low', 'Medium', 'High'];
const LOCATIONS = ['Home', 'Out'];

const DURATION_UNITS = [
  { value: 'minutes', label: 'Minutes', multiplier: 1 },
  { value: 'hours', label: 'Hours', multiplier: 60 },
  { value: 'days', label: 'Days', multiplier: 1440 },
];

const DURATION_UNIT_ALIASES = {
  m: 'minutes',
  min: 'minutes',
  mins: 'minutes',
  minute: 'minutes',
  minutes: 'minutes',
  h: 'hours',
  hr: 'hours',
  hrs: 'hours',
  hour: 'hours',
  hours: 'hours',
  d: 'days',
  day: 'days',
  days: 'days',
};

function toDurationFields(durationMinutes) {
  if (durationMinutes == null || durationMinutes === '') return { value: '', unit: 'minutes' };
  const totalMinutes = Number(durationMinutes);
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) {
    return { value: '', unit: 'minutes' };
  }

  if (totalMinutes % 1440 === 0) {
    return { value: `${totalMinutes / 1440}`, unit: 'days' };
  }
  if (totalMinutes % 60 === 0) {
    return { value: `${totalMinutes / 60}`, unit: 'hours' };
  }
  return { value: `${totalMinutes}`, unit: 'minutes' };
}

function parseDurationToMinutes(durationValue, selectedUnit) {
  const raw = String(durationValue ?? '').trim();
  if (!raw) return { minutes: null, error: null };

  const match = raw.toLowerCase().match(/^(\d+(?:\.\d+)?)\s*([a-z]+)?$/);
  if (!match) {
    return { minutes: null, error: 'Duration must be a number like 90, 1.5h, or 2 hours' };
  }

  const numericValue = Number.parseFloat(match[1]);
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return { minutes: null, error: 'Duration must be greater than 0' };
  }

  const unitFromText = match[2] ? DURATION_UNIT_ALIASES[match[2]] : null;
  if (match[2] && !unitFromText) {
    return { minutes: null, error: 'Duration unit must be minutes, hours, or days' };
  }

  const resolvedUnit = unitFromText || selectedUnit;
  const unitConfig = DURATION_UNITS.find((unit) => unit.value === resolvedUnit);
  if (!unitConfig) {
    return { minutes: null, error: 'Please choose a valid duration unit' };
  }

  return { minutes: Math.round(numericValue * unitConfig.multiplier), error: null };
}

function buildInitialForm(activity) {
  const initialDuration = toDurationFields(activity?.duration_minutes);
  return {
    title: activity?.title || '',
    description: activity?.description || '',
    effort_level: activity?.effort_level || 'Medium',
    location_type: activity?.location_type || 'Home',
    duration_value: initialDuration.value || '',
    duration_unit: initialDuration.unit || 'minutes',
    tags: activity?.tags || [],
    links: activity?.links?.join('\n') || '',
    is_repeatable: activity?.is_repeatable || false,
    privacy: activity?.privacy || 'Shared',
  };
}

export default function ActivityForm({ open, onClose, activity = null }) {
  const dispatch = useDispatch();
  const isEdit = !!activity;
  const availableTags = useTags();
  const [form, setForm] = useState(buildInitialForm(activity));

  const [customTag, setCustomTag] = useState('');
  const [submitError, setSubmitError] = useState('');

  // Reset form each time the modal opens so "new activity" never reuses stale values.
  useEffect(() => {
    if (!open) return;
    setForm(buildInitialForm(activity));
    setCustomTag('');
    setSubmitError('');
  }, [open, activity]);

  const handleChange = (key, value) => {
    setSubmitError('');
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
    setSubmitError('');

    const { minutes: durationMinutes, error: durationError } = parseDurationToMinutes(
      form.duration_value,
      form.duration_unit
    );
    if (durationError) {
      setSubmitError(durationError);
      return;
    }

    const { duration_value, duration_unit, ...restForm } = form;
    const data = {
      ...restForm,
      links: form.links
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      duration_minutes: durationMinutes,
    };

    try {
      if (isEdit) {
        await dispatch(updateActivity({ id: activity.id, ...data })).unwrap();
        dispatch(addNotification({ type: 'success', message: 'Activity updated' }));
      } else {
        await dispatch(createActivity(data)).unwrap();
        dispatch(addNotification({ type: 'success', message: 'Activity created' }));
      }
      setSubmitError('');
      onClose();
    } catch (err) {
      setSubmitError(typeof err === 'string' ? err : err?.message || 'Something went wrong');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit Activity' : 'New Activity'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="field-label">Title</label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => handleChange('title', e.target.value)}
            className="field-input"
          />
        </div>

        <div>
          <label className="field-label">Description</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => handleChange('description', e.target.value)}
            className="field-textarea"
          />
        </div>

        <div>
          <label className="field-label">Effort Level</label>
          <div className="flex gap-2">
            {EFFORT_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => handleChange('effort_level', level)}
                className={`flex-1 rounded-xl border py-2 text-sm font-medium transition ${
                  form.effort_level === level
                    ? level === 'Low'
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : level === 'Medium'
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : 'border-red-400/60 bg-red-500/20 text-red-200'
                    : 'border-white/10 bg-slate-800/60 text-slate-400 hover:bg-slate-700/80'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label">Location</label>
          <div className="flex gap-2">
            {LOCATIONS.map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => handleChange('location_type', loc)}
                className={`flex-1 rounded-xl border py-2 text-sm font-medium transition ${
                  form.location_type === loc
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-slate-800/60 text-slate-400 hover:bg-slate-700/80'
                }`}
              >
                {loc}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label">Duration</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={form.duration_value}
              onChange={(e) => handleChange('duration_value', e.target.value)}
              placeholder="e.g., 90 or 1.5h"
              className="field-input flex-1"
            />
            <select
              value={form.duration_unit}
              onChange={(e) => handleChange('duration_unit', e.target.value)}
              className="field-select w-28"
            >
              {DURATION_UNITS.map((unit) => (
                <option key={unit.value} value={unit.value}>
                  {unit.label}
                </option>
              ))}
            </select>
          </div>
          <p className="mt-1 text-xs text-slate-400">You can also type units like "2 hours" or "45m".</p>
        </div>

        <div>
          <label className="field-label">Tags</label>
          <div className="flex flex-wrap gap-2 mb-2">
            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  form.tags.includes(tag)
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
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
              className="field-input flex-1"
            />
            <button
              type="button"
              onClick={addCustomTag}
              className="btn-secondary"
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
                    className="flex items-center gap-1 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-3 py-1 text-xs font-medium text-emerald-200"
                  >
                    {tag}
                    <button type="button" onClick={() => toggleTag(tag)} className="transition hover:text-red-300">
                      x
                    </button>
                  </span>
                ))}
            </div>
          )}
        </div>

        <div>
          <label className="field-label">Links (one per line)</label>
          <textarea
            rows={2}
            value={form.links}
            onChange={(e) => handleChange('links', e.target.value)}
            placeholder="https://..."
            className="field-textarea"
          />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-300">Repeatable</span>
          <button
            type="button"
            onClick={() => handleChange('is_repeatable', !form.is_repeatable)}
            className={`relative h-6 w-11 rounded-full transition ${
              form.is_repeatable ? 'bg-emerald-500' : 'bg-slate-700'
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
          <span className="text-sm text-slate-300">Privacy</span>
          <div className="flex gap-2">
            {['Shared', 'Private'].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => handleChange('privacy', val)}
                className={`rounded-xl border px-3 py-1 text-sm font-medium transition ${
                  form.privacy === val
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
                }`}
              >
                {val.charAt(0).toUpperCase() + val.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {submitError && (
          <p className="rounded-xl border border-red-500/40 bg-red-950/50 px-3 py-2 text-sm text-red-200">
            {submitError}
          </p>
        )}

        <button
          type="submit"
          className="btn-primary w-full"
        >
          {isEdit ? 'Save Changes' : 'Create Activity'}
        </button>
      </form>
    </Modal>
  );
}
