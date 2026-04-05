export default function NoteEntry({ entry, onEdit, onDelete }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-slate-950/55 px-3 py-2.5">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="truncate text-sm font-medium text-slate-100">{entry.key}</span>
          {entry.category && (
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-200">
              {entry.category}
            </span>
          )}
        </div>
        <p className="mt-0.5 break-words text-sm text-slate-300/80">{entry.value}</p>
      </div>
      <div className="flex shrink-0 gap-1">
        {onEdit && (
          <button
            onClick={() => onEdit(entry)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded p-1.5 text-slate-500 transition hover:bg-slate-700 hover:text-slate-300"
            aria-label="Edit entry"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
        )}
        {onDelete && (
          <button
            onClick={() => onDelete(entry.id)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded p-1.5 text-slate-500 transition hover:bg-slate-700 hover:text-red-300"
            aria-label="Delete entry"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
