import CategorySection from './CategorySection';

export default function RememberDrawer({ entries, onAdd, onEdit, onDelete }) {
  if (!entries || entries.length === 0) {
    return (
      <div className="panel-soft py-12 text-center text-slate-500">
        <p className="text-sm">No entries yet</p>
        <p className="mt-1 text-xs">Tap + to add something to remember</p>
      </div>
    );
  }

  const grouped = entries.reduce((acc, entry) => {
    const cat = entry.category || 'General';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(entry);
    return acc;
  }, {});

  return (
    <div className="space-y-3">
      {Object.entries(grouped).map(([category, catEntries]) => (
        <CategorySection
          key={category}
          category={category}
          entries={catEntries}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
