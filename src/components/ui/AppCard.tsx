import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { PressableProps, StyleProp, ViewProps, ViewStyle } from 'react-native';

import { useTheme } from '@/src/theme/ThemeProvider';

export type AppCardVariant = 'default' | 'elevated' | 'outlined';
export type AppCardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface AppCardProps extends Omit<ViewProps, 'style'> {
  children: React.ReactNode;
  variant?: AppCardVariant;
  padding?: AppCardPadding;
  onPress?: PressableProps['onPress'];
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const PADDING_KEYS: Record<AppCardPadding, 'none' | 'sm' | 'md' | 'lg'> = {
  none: 'none',
  sm: 'sm',
  md: 'md',
  lg: 'lg',
};

export function AppCard({
  children,
  variant = 'default',
  padding = 'md',
  onPress,
  disabled = false,
  style,
  accessibilityRole,
  ...rest
}: AppCardProps) {
  const { theme } = useTheme();
  const { colors, radii, shadows, spacing } = theme;

  const variantStyles: Record<AppCardVariant, ViewStyle> = {
    default: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: StyleSheet.hairlineWidth,
      ...shadows.subtle,
    },
    elevated: {
      backgroundColor: colors.elevatedSurface,
      borderColor: colors.border,
      borderWidth: StyleSheet.hairlineWidth,
      ...shadows.card,
    },
    outlined: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      ...shadows.none,
    },
  };

  const cardStyle: ViewStyle = {
    borderRadius: radii.lg,
    padding: spacing[PADDING_KEYS[padding]],
    ...variantStyles[variant],
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole={accessibilityRole ?? 'button'}
        accessibilityState={{ disabled }}
        style={({ pressed }) => [
          cardStyle,
          pressed && !disabled && styles.pressed,
          disabled && styles.disabled,
          style,
        ]}
        {...rest}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View accessibilityRole={accessibilityRole} style={[cardStyle, style]} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  disabled: {
    opacity: 0.55,
  },
});
