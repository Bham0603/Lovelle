import type { ComponentPropsWithRef } from 'react';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';

import { useTheme } from '@/src/theme/ThemeProvider';
import type { TypographyVariant } from '@/src/types/theme';

import { AppText } from './AppText';
import type { AppTextColor } from './AppText';

export type AppButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';
export type AppButtonSize = 'sm' | 'md' | 'lg';

export interface AppButtonProps
  extends Omit<ComponentPropsWithRef<typeof Pressable>, 'style' | 'children'> {
  label?: string;
  children?: React.ReactNode;
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

const SIZE_CONFIG: Record<
  AppButtonSize,
  { minHeight: number; paddingHorizontalKey: 'md' | 'lg' | 'xl'; textVariant: TypographyVariant }
> = {
  sm: { minHeight: 44, paddingHorizontalKey: 'md', textVariant: 'bodySmall' },
  md: { minHeight: 48, paddingHorizontalKey: 'lg', textVariant: 'body' },
  lg: { minHeight: 56, paddingHorizontalKey: 'xl', textVariant: 'h3' },
};

export function AppButton({
  label,
  children,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  style,
  textStyle,
  accessibilityLabel,
  accessibilityRole,
  accessibilityState,
  ...rest
}: AppButtonProps) {
  const { theme } = useTheme();
  const { colors, radii, spacing } = theme;
  const isDisabled = Boolean(disabled || loading);
  const sizeSpec = SIZE_CONFIG[size];

  const variantTokens: Record<
    AppButtonVariant,
    {
      backgroundColor: string;
      borderColor: string;
      borderWidth: number;
      textColor: AppTextColor;
    }
  > = {
    primary: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
      borderWidth: 0,
      textColor: 'onPrimary',
    },
    secondary: {
      backgroundColor: colors.secondary,
      borderColor: colors.secondary,
      borderWidth: 0,
      textColor: 'onSecondary',
    },
    outline: {
      backgroundColor: 'transparent',
      borderColor: colors.border,
      borderWidth: 1,
      textColor: 'text',
    },
    ghost: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
      textColor: 'primary',
    },
  };

  const token = variantTokens[variant];
  const indicatorColor = colors[token.textColor];
  const hasPrimitiveChild = typeof children === 'string' || typeof children === 'number';
  const textContent = label ?? (hasPrimitiveChild ? String(children) : undefined);
  const resolvedAccessibilityLabel = accessibilityLabel ?? textContent;

  return (
    <Pressable
      disabled={isDisabled}
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityLabel={resolvedAccessibilityLabel}
      accessibilityState={{
        disabled: isDisabled,
        busy: loading,
        ...accessibilityState,
      }}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: sizeSpec.minHeight,
          paddingHorizontal: spacing[sizeSpec.paddingHorizontalKey],
          paddingVertical: spacing.xs,
          borderRadius: radii.pill,
          backgroundColor: token.backgroundColor,
          borderColor: token.borderColor,
          borderWidth: token.borderWidth,
        },
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={indicatorColor} />
      ) : (
        <View style={[styles.content, { gap: spacing.xs }]}>
          {leftIcon}
          {textContent !== undefined ? (
            <AppText
              variant={sizeSpec.textVariant}
              color={token.textColor}
              weight="600"
              style={textStyle}
            >
              {textContent}
            </AppText>
          ) : (
            children
          )}
          {rightIcon}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidth: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.5,
  },
});
