// frontend/src/components/TinderMode/WaitingPartner.jsx
export default function WaitingPartner() {
  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900/75 p-6 text-center shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/15">
          <svg className="h-8 w-8 animate-pulse text-emerald-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-white">You're Done!</h3>
        <p className="mt-2 text-sm text-slate-300/80">
          Waiting for your partner to finish swiping...
        </p>
      </div>
    </div>
  );
}
