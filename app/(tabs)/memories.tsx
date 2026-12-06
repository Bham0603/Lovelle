import { PlaceholderTabScreen } from '@/src/components/layout';

export default function MemoriesScreen() {
  return (
    <PlaceholderTabScreen
      title="Memories"
      description="Keep your favorite moments close."
      icon={{
        ios: 'photo.on.rectangle.angled',
        android: 'photo_library',
        web: 'photo_library',
      }}
    />
  );
}
