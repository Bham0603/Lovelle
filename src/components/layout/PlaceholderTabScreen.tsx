import type { SymbolViewProps } from 'expo-symbols';
import { SymbolView } from 'expo-symbols';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppCard, AppDivider, AppText } from '@/src/components/ui';
import { BRAND } from '@/src/constants';
import { useTheme } from '@/src/theme';

export interface PlaceholderTabScreenProps {
  title: string;
  description: string;
  icon: SymbolViewProps['name'];
}

export function PlaceholderTabScreen({
  title,
  description,
  icon,
}: PlaceholderTabScreenProps) {
  const { theme } = useTheme();
  const { colors, radii, spacing } = theme;

  return (
    <SafeAreaView
      edges={['left', 'right']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={[styles.container, { paddingHorizontal: spacing.lg }]}>
        <AppCard variant="elevated" padding="lg" style={styles.card}>
          <View style={[styles.content, { gap: spacing.md }]}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no"
              style={[
                styles.iconBadge,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radii.pill,
                  padding: spacing.md,
                },
              ]}
            >
              <SymbolView name={icon} size={28} tintColor={colors.primary} />
            </View>

            <View style={[styles.textGroup, { gap: spacing.xs }]}>
              <AppText variant="label" color="primary" align="center">
                {BRAND.name}
              </AppText>
              <AppText variant="h1" align="center">
                {title}
              </AppText>
              <AppText variant="body" color="mutedText" align="center">
                {description}
              </AppText>
            </View>

            <AppDivider spacing="xs" />

            <AppText variant="caption" color="mutedText" align="center">
              {BRAND.tagline}
            </AppText>
          </View>
        </AppCard>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 420,
  },
  content: {
    alignItems: 'center',
  },
  iconBadge: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  textGroup: {
    alignItems: 'center',
  },
});
