import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import SuggestionsForm from '../components/Settings/SuggestionsForm';

const items = [
  {
    to: '/history',
    title: 'History',
    description: 'See completed activities and past outcomes.',
  },
  {
    to: '/remember',
    title: 'Remember',
    description: 'Shared and private notes, preferences, and context.',
  },
  {
    to: '/settings',
    title: 'Settings',
    description: 'Account, calendar sync, notifications, and export.',
  },
];

export default function MorePage() {
  return (
    <div>
      <div className="page-shell space-y-4">
        <SuggestionsForm />

        <div className="space-y-2">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="block transition hover:-translate-y-[1px]"
            >
              <Card>
                <CardHeader className="p-4 pb-2">
                  <CardTitle className="text-base">{item.title}</CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-0">
                  <CardDescription>{item.description}</CardDescription>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
