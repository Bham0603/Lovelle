import { PlaceholderTabScreen } from '@/src/components/layout';

export default function CalendarScreen() {
  return (
    <PlaceholderTabScreen
      title="Calendar"
      description="Make time for moments together."
      icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
    />
  );
}
