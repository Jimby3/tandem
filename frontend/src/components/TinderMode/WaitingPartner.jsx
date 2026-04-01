// frontend/src/components/TinderMode/WaitingPartner.jsx
export default function WaitingPartner() {
  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 text-center w-full max-w-sm">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-indigo-950 border border-indigo-800">
          <svg className="h-8 w-8 text-indigo-400 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-gray-100">You're Done!</h3>
        <p className="mt-2 text-sm text-gray-400">
          Waiting for your partner to finish swiping...
        </p>
      </div>
    </div>
  );
}
