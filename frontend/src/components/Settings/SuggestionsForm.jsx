import { useState } from 'react';
import api from '../../services/api';

export default function SuggestionsForm() {
  const [text, setText] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | success | error

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setStatus('loading');
    try {
      await api.post('/suggestions', { message: text.trim() });
      setStatus('success');
      setText('');
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className="rounded-xl bg-gray-900 p-4 space-y-3">
      <h3 className="text-sm font-semibold text-gray-200">Send a Suggestion</h3>
      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          rows={4}
          value={text}
          onChange={(e) => { setText(e.target.value); setStatus('idle'); }}
          placeholder="Share ideas, feedback, or report an issue..."
          className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:border-indigo-500 focus:outline-none resize-none"
        />
        {status === 'success' && (
          <p className="text-xs text-green-400">Thanks! Your suggestion was sent.</p>
        )}
        {status === 'error' && (
          <p className="text-xs text-red-400">Something went wrong. Please try again.</p>
        )}
        <button
          type="submit"
          disabled={status === 'loading' || !text.trim()}
          className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {status === 'loading' ? 'Sending...' : 'Submit Suggestion'}
        </button>
      </form>
    </div>
  );
}
