import { useState } from 'react';
import NoteEntry from './NoteEntry';

export default function CategorySection({ category, entries, onEdit, onDelete }) {
  const [open, setOpen] = useState(true);

  return (
    <div className="rounded-xl bg-gray-900 overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left min-h-[44px]"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gray-200">{category}</span>
          <span className="rounded-full bg-gray-800 px-2 py-0.5 text-xs text-gray-500">
            {entries.length}
          </span>
        </div>
        <svg
          className={`h-4 w-4 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`}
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
