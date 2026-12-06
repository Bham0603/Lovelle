import { PlaceholderTabScreen } from '@/src/components/layout';

export default function UsScreen() {
  return (
    <PlaceholderTabScreen
      title="Us"
      description="Everything that makes us, us."
      icon={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }}
    />
  );
}
