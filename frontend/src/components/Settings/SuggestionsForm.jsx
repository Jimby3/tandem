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
      await api.post('/suggestions', { text: text.trim() });
      setStatus('success');
      setText('');
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className="panel space-y-3">
      <h3 className="text-sm font-semibold text-white">Send a Suggestion</h3>
      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          rows={4}
          value={text}
          onChange={(e) => { setText(e.target.value); setStatus('idle'); }}
          placeholder="Share ideas, feedback, or report an issue..."
          className="field-textarea"
        />
        {status === 'success' && (
          <p className="text-xs text-emerald-300">Thanks! Your suggestion was sent.</p>
        )}
        {status === 'error' && (
          <p className="text-xs text-red-300">Something went wrong. Please try again.</p>
        )}
        <button
          type="submit"
          disabled={status === 'loading' || !text.trim()}
          className="btn-primary w-full"
        >
          {status === 'loading' ? 'Sending...' : 'Submit Suggestion'}
        </button>
      </form>
    </div>
  );
}
