import type { ComponentPropsWithRef } from 'react';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { PressableProps, StyleProp, ViewStyle } from 'react-native';

import { useTheme } from '@/src/theme/ThemeProvider';

export type AppCardVariant = 'default' | 'elevated' | 'outlined';
export type AppCardPadding = 'none' | 'sm' | 'md' | 'lg';

interface AppCardBaseProps {
  children: React.ReactNode;
  variant?: AppCardVariant;
  padding?: AppCardPadding;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export type AppCardProps =
  | (AppCardBaseProps &
      Omit<ComponentPropsWithRef<typeof View>, 'style' | 'children'> & {
        onPress?: undefined;
      })
  | (AppCardBaseProps &
      Omit<ComponentPropsWithRef<typeof Pressable>, 'style' | 'children' | 'disabled'> & {
        onPress: NonNullable<PressableProps['onPress']>;
      });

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
  accessibilityState,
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
    const pressableProps = rest as Omit<
      ComponentPropsWithRef<typeof Pressable>,
      'style' | 'children' | 'onPress' | 'disabled' | 'accessibilityRole' | 'accessibilityState'
    >;

    return (
      <Pressable
        {...pressableProps}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole={accessibilityRole ?? 'button'}
        accessibilityState={{
          ...accessibilityState,
          disabled,
        }}
        style={({ pressed }) => [
          cardStyle,
          pressed && !disabled && styles.pressed,
          disabled && styles.disabled,
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  const viewProps = rest as Omit<
    ComponentPropsWithRef<typeof View>,
    'style' | 'children' | 'accessibilityRole' | 'accessibilityState'
  >;

  return (
    <View
      {...viewProps}
      accessibilityRole={accessibilityRole}
      accessibilityState={accessibilityState}
      style={[cardStyle, style]}
    >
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
