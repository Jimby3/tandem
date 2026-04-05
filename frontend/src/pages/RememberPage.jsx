import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchRememberEntries, createRememberEntry, deleteRememberEntry } from '../store/slices/rememberSlice';
import { addNotification } from '../store/slices/notificationsSlice';
import api from '../services/api';
import RememberDrawer from '../components/Remember/RememberDrawer';
import Modal from '../components/Common/Modal';
import LoadingSpinner from '../components/Common/LoadingSpinner';

export default function RememberPage() {
  const dispatch = useDispatch();
  const { items, loading } = useSelector((state) => state.remember);

  const [search, setSearch] = useState('');
  const [privacyTab, setPrivacyTab] = useState('shared'); // 'shared' | 'private'
  const [showAddModal, setShowAddModal] = useState(false);
  const [editEntry, setEditEntry] = useState(null);
  const [form, setForm] = useState({ key: '', value: '', category: 'General', privacy: 'shared' });
  const [categories, setCategories] = useState(() => {
    try {
      const stored = localStorage.getItem('tandem_remember_categories');
      return stored ? JSON.parse(stored) : ['General', 'Food', 'Places', 'Ideas', 'People', 'Other'];
    } catch {
      return ['General', 'Food', 'Places', 'Ideas', 'People', 'Other'];
    }
  });
  const [newCategory, setNewCategory] = useState('');

  useEffect(() => {
    dispatch(fetchRememberEntries());
  }, [dispatch]);

  const filtered = items.filter((entry) => {
    const matchesPrivacy = (entry.privacy || 'Shared').toLowerCase() === privacyTab;
    if (!matchesPrivacy) return false;
    if (search) {
      const q = search.toLowerCase();
      if (
        !entry.key?.toLowerCase().includes(q) &&
        !entry.value?.toLowerCase().includes(q) &&
        !entry.category?.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const openAdd = () => {
    setEditEntry(null);
    setForm({ key: '', value: '', category: 'General', privacy: privacyTab });
    setShowAddModal(true);
  };

  const openEdit = (entry) => {
    setEditEntry(entry);
    setForm({
      key: entry.key || '',
      value: entry.value || '',
      category: entry.category || 'General',
      privacy: (entry.privacy || 'Shared').toLowerCase(),
    });
    setShowAddModal(true);
  };

  const handleDelete = async (id) => {
    try {
      await dispatch(deleteRememberEntry(id)).unwrap();
      dispatch(addNotification({ type: 'success', message: 'Entry deleted' }));
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to delete entry' }));
    }
  };

  const addCategory = (name) => {
    const trimmed = name.trim();
    if (!trimmed || categories.includes(trimmed)) return;
    const updated = [...categories, trimmed];
    setCategories(updated);
    localStorage.setItem('tandem_remember_categories', JSON.stringify(updated));
    setForm((f) => ({ ...f, category: trimmed }));
    setNewCategory('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.key.trim() || !form.value.trim()) return;
    const payload = {
      ...form,
      privacy: form.privacy.charAt(0).toUpperCase() + form.privacy.slice(1),
    };
    try {
      if (editEntry) {
        // No update thunk in slice — use api directly
        await api.put(`/remember/${editEntry.id}`, payload);
        dispatch(addNotification({ type: 'success', message: 'Entry updated' }));
        dispatch(fetchRememberEntries());
      } else {
        await dispatch(createRememberEntry(payload)).unwrap();
        dispatch(addNotification({ type: 'success', message: 'Entry added' }));
      }
      setShowAddModal(false);
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to save entry' }));
    }
  };

  return (
    <div>
      <div className="page-shell space-y-4">
        <div className="flex items-center justify-between">
          <button
            onClick={openAdd}
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-[0_12px_26px_-16px_rgba(16,185,129,0.85)] transition hover:scale-105 hover:bg-emerald-500 active:scale-95"
            aria-label="Add entry"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
        </div>

        <div className="relative">
          <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search entries..."
            className="field-input py-2.5 pl-10 pr-4"
          />
        </div>

        <div className="segmented">
          {['shared', 'private'].map((tab) => (
            <button
              key={tab}
              onClick={() => setPrivacyTab(tab)}
              className={`segmented-item ${
                privacyTab === tab ? 'segmented-item-active' : ''
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : (
          <RememberDrawer
            entries={filtered}
            onAdd={openAdd}
            onEdit={openEdit}
            onDelete={handleDelete}
          />
        )}
      </div>

      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={editEntry ? 'Edit Entry' : 'New Entry'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="field-label">Key</label>
            <input
              type="text"
              required
              value={form.key}
              onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
              placeholder="e.g., Favorite restaurant"
              className="field-input"
            />
          </div>
          <div>
            <label className="field-label">Value</label>
            <textarea
              rows={3}
              required
              value={form.value}
              onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
              placeholder="e.g., The little Italian place on 5th"
              className="field-textarea"
            />
          </div>
          <div>
            <label className="field-label">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="field-select"
            >
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <div className="flex gap-2 mt-2">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCategory(newCategory); } }}
                placeholder="New category..."
                className="field-input flex-1 py-2"
              />
              <button
                type="button"
                onClick={() => addCategory(newCategory)}
                className="btn-secondary py-2"
              >
                Add
              </button>
            </div>
          </div>
          <div>
            <label className="field-label">Privacy</label>
            <div className="flex gap-2">
              {['shared', 'private'].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, privacy: val }))}
                  className={`flex-1 rounded-xl border py-2 text-sm font-medium transition ${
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
          <button
            type="submit"
            className="btn-primary w-full"
          >
            {editEntry ? 'Save Changes' : 'Add Entry'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
