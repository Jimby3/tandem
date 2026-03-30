export default function TinderPage() {
  return (
    <div className="min-h-screen bg-gray-950 pb-24 flex flex-col">
      <div className="mx-auto w-full max-w-2xl px-4 pt-6">
        <h1 className="text-2xl font-bold text-gray-100">Right Now Mode</h1>
        <p className="mt-1 text-sm text-gray-400">Swipe to decide what to do</p>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4 pb-8">
        <div className="w-full max-w-sm rounded-2xl bg-gray-900 border border-gray-800 p-8 text-center shadow-2xl">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-indigo-950 border border-indigo-800">
            <svg className="h-10 w-10 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </div>

          <h2 className="text-xl font-bold text-gray-100">Coming Soon</h2>
          <p className="mt-3 text-sm text-gray-400 leading-relaxed">
            Right Now Mode lets you swipe through activity suggestions and instantly agree on what
            to do together — like Tinder, but for date ideas.
          </p>

          <div className="mt-6 flex justify-center gap-4">
            <div className="flex flex-col items-center gap-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-900/40 border border-red-800/40">
                <svg className="h-5 w-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="text-xs text-gray-500">Skip</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-900/40 border border-green-800/40">
                <svg className="h-5 w-5 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </div>
              <span className="text-xs text-gray-500">Let&apos;s do it</span>
            </div>
          </div>

          <div className="mt-6 rounded-lg bg-indigo-950/40 border border-indigo-900/40 px-4 py-2.5">
            <p className="text-xs text-indigo-400">We&apos;re working on this feature</p>
          </div>
        </div>
      </div>
    </div>
  );
}
