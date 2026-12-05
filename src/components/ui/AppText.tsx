import type { ComponentPropsWithRef } from 'react';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import type { StyleProp, TextStyle } from 'react-native';

import { useTheme } from '@/src/theme/ThemeProvider';
import type { ThemeColors, TypographyVariant } from '@/src/types/theme';

export type AppTextColor = keyof Pick<
  ThemeColors,
  | 'text'
  | 'mutedText'
  | 'primary'
  | 'secondary'
  | 'onPrimary'
  | 'onSecondary'
  | 'danger'
  | 'success'
  | 'warning'
>;

export interface AppTextProps extends Omit<ComponentPropsWithRef<typeof Text>, 'style'> {
  variant?: TypographyVariant;
  color?: AppTextColor;
  align?: TextStyle['textAlign'];
  weight?: TextStyle['fontWeight'];
  style?: StyleProp<TextStyle>;
}

const HEADING_VARIANTS = new Set<TypographyVariant>(['display', 'h1', 'h2', 'h3']);

export function AppText({
  variant = 'body',
  color = 'text',
  align,
  weight,
  style,
  accessibilityRole,
  ...rest
}: AppTextProps) {
  const { theme } = useTheme();
  const variantStyle = theme.typography[variant];
  const resolvedRole =
    accessibilityRole ?? (HEADING_VARIANTS.has(variant) ? 'header' : undefined);

  return (
    <Text
      accessibilityRole={resolvedRole}
      style={[
        styles.base,
        variantStyle,
        { color: theme.colors[color] },
        align ? { textAlign: align } : undefined,
        weight ? { fontWeight: weight } : undefined,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    includeFontPadding: false,
  },
});
