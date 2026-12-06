import { PlaceholderTabScreen } from '@/src/components/layout';

export default function HomeScreen() {
  return (
    <PlaceholderTabScreen
      title="Home"
      description="Your little world starts here."
      icon={{ ios: 'house.fill', android: 'home', web: 'home' }}
    />
  );
}
