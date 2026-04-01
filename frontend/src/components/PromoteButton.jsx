import { useState } from 'react';
import api from '../services/api';

export default function PromoteButton({ variant = 'fixed' }) {
  const [showModal, setShowModal] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [message, setMessage] = useState('');

  const handlePromote = async () => {
    setPromoting(true);
    setMessage('Promoting to prod...');
    try {
      const response = await api.post('/promote-to-prod');
      if (response.data?.success) {
        setMessage('✅ Prod updated! Reload localhost:3000 in a moment.');
      } else {
        setMessage('❌ ' + (response.data?.message || 'Failed to promote'));
      }
    } catch (error) {
      setMessage('❌ Error: ' + error.message);
    }
    setPromoting(false);
    setTimeout(() => setShowModal(false), 3000);
  };

  const buttonClass = variant === 'fixed'
    ? 'fixed bottom-6 right-6 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-500 shadow-lg'
    : 'flex w-full items-center gap-3 rounded-lg bg-green-700 px-4 py-3 text-sm text-white hover:bg-green-600 transition-colors min-h-[44px] font-medium';

  return (
    <>
      <button
        onClick={() => setShowModal(true)}
        className={buttonClass}
      >
        {variant === 'inline' && (
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        )}
        🚀 Promote to Prod
      </button>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-900 rounded-xl p-6 max-w-sm mx-4 border border-gray-700">
            <h2 className="text-lg font-bold text-gray-100 mb-3">Promote to Prod?</h2>
            <p className="text-gray-300 mb-4 text-sm">
              This will rebuild and restart the production frontend (localhost:3000) with current dev code.
            </p>

            {message && (
              <div className="mb-4 p-3 bg-gray-800 rounded text-sm text-gray-200">
                {message}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setShowModal(false)}
                disabled={promoting}
                className="flex-1 rounded-lg border border-gray-600 px-3 py-2 text-sm font-medium text-gray-300 hover:bg-gray-800 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handlePromote}
                disabled={promoting}
                className="flex-1 rounded-lg bg-green-600 px-3 py-2 text-sm font-medium text-white hover:bg-green-500 disabled:opacity-50"
              >
                {promoting ? 'Promoting...' : 'Promote'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
