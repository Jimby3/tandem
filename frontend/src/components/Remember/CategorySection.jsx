import { useState } from 'react';
import NoteEntry from './NoteEntry';

export default function CategorySection({ category, entries, onEdit, onDelete }) {
  const [open, setOpen] = useState(true);

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/70">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left min-h-[44px]"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-100">{category}</span>
          <span className="rounded-full border border-white/10 bg-slate-800/80 px-2 py-0.5 text-xs text-slate-400">
            {entries.length}
          </span>
        </div>
        <svg
          className={`h-4 w-4 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-1.5">
          {entries.map((entry) => (
            <NoteEntry key={entry.id} entry={entry} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </div>
      )}
    </div>
  );
}
