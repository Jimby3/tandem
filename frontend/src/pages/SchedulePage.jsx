import CountdownWidget from '../components/Scheduling/CountdownWidget';
import ConfirmedSchedulesPanel from '../components/Scheduling/ConfirmedSchedulesPanel';

export default function SchedulePage() {
  return (
    <div className="page-shell space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <CountdownWidget />
        <ConfirmedSchedulesPanel defaultExpanded />
      </div>
    </div>
  );
}
