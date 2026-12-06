import type { SymbolViewProps } from 'expo-symbols';
import { SymbolView } from 'expo-symbols';
import { Link, Tabs } from 'expo-router';
import { Pressable } from 'react-native';

import { useClientOnlyValue } from '@/components/useClientOnlyValue';
import { useTheme } from '@/src/theme';

type TabRouteName = 'home' | 'calendar' | 'memories' | 'us';

interface TabConfig {
  name: TabRouteName;
  title: string;
  icon: SymbolViewProps['name'];
}

const TAB_ITEMS: readonly TabConfig[] = [
  {
    name: 'home',
    title: 'Home',
    icon: { ios: 'house.fill', android: 'home', web: 'home' },
  },
  {
    name: 'calendar',
    title: 'Calendar',
    icon: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  },
  {
    name: 'memories',
    title: 'Memories',
    icon: {
      ios: 'photo.on.rectangle.angled',
      android: 'photo_library',
      web: 'photo_library',
    },
  },
  {
    name: 'us',
    title: 'Us',
    icon: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  },
];

export const unstable_settings = {
  initialRouteName: 'home',
};

export default function TabLayout() {
  const { theme } = useTheme();
  const { colors } = theme;
  const headerShown = useClientOnlyValue(false, true);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedText,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTintColor: colors.text,
        headerTitleStyle: {
          color: colors.text,
        },
        headerShadowVisible: false,
        // Disable the static render of the header on web
        // to prevent a hydration error in React Navigation v6.
        headerShown,
      }}
    >
      {TAB_ITEMS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color }) => (
              <SymbolView name={tab.icon} tintColor={color} size={24} />
            ),
            ...(tab.name === 'home'
              ? {
                  headerRight: () => (
                    <Link href="/modal" asChild>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="App information"
                        style={{ marginRight: 16 }}
                      >
                        {({ pressed }) => (
                          <SymbolView
                            name={{ ios: 'info.circle', android: 'info', web: 'info' }}
                            size={22}
                            tintColor={colors.text}
                            style={{ opacity: pressed ? 0.5 : 1 }}
                          />
                        )}
                      </Pressable>
                    </Link>
                  ),
                }
              : undefined),
          }}
        />
      ))}
    </Tabs>
  );
}
