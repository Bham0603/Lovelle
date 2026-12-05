import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import { useTheme } from '@/src/theme/ThemeProvider';
import type { SpacingScale } from '@/src/types/theme';

import { AppText } from './AppText';

export type AppDividerOrientation = 'horizontal' | 'vertical';
export type AppDividerSpacing = keyof Pick<
  SpacingScale,
  'none' | 'xxs' | 'xs' | 'sm' | 'md' | 'lg'
>;

export interface AppDividerProps {
  orientation?: AppDividerOrientation;
  spacing?: AppDividerSpacing;
  label?: string;
  thickness?: number;
  style?: StyleProp<ViewStyle>;
}

export function AppDivider({
  orientation = 'horizontal',
  spacing = 'none',
  label,
  thickness = StyleSheet.hairlineWidth,
  style,
}: AppDividerProps) {
  const { theme } = useTheme();
  const margin = theme.spacing[spacing];
  const lineColor = theme.colors.border;

  if (orientation === 'vertical') {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={[
          styles.vertical,
          {
            width: thickness,
            backgroundColor: lineColor,
            marginHorizontal: margin,
          },
          style,
        ]}
      />
    );
  }

  if (label) {
    return (
      <View
        style={[
          styles.labeledContainer,
          { marginVertical: margin, gap: theme.spacing.sm },
          style,
        ]}
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={[styles.flexLine, { height: thickness, backgroundColor: lineColor }]}
        />
        <AppText variant="caption" color="mutedText">
          {label}
        </AppText>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={[styles.flexLine, { height: thickness, backgroundColor: lineColor }]}
        />
      </View>
    );
  }

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        styles.horizontal,
        {
          height: thickness,
          backgroundColor: lineColor,
          marginVertical: margin,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  horizontal: {
    width: '100%',
  },
  vertical: {
    alignSelf: 'stretch',
  },
  labeledContainer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  flexLine: {
    flex: 1,
  },
});
