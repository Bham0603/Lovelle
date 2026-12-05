import { DarkTheme, DefaultTheme } from 'expo-router';

import type { AppTheme, ResolvedThemeMode } from '@/src/types/theme';

import { darkColors, lightColors } from './colors';
import { createShadows, radii, spacing } from './spacing';
import { typography } from './typography';

export const lightTheme: AppTheme = {
  mode: 'light',
  isDark: false,
  colors: lightColors,
  typography,
  spacing,
  radii,
  shadows: createShadows(lightColors.shadow, false),
};

export const darkTheme: AppTheme = {
  mode: 'dark',
  isDark: true,
  colors: darkColors,
  typography,
  spacing,
  radii,
  shadows: createShadows(darkColors.shadow, true),
};

export const themes: Record<ResolvedThemeMode, AppTheme> = {
  light: lightTheme,
  dark: darkTheme,
};

export function getTheme(mode: ResolvedThemeMode): AppTheme {
  return themes[mode];
}

export function getNavigationTheme(theme: AppTheme): typeof DefaultTheme {
  const base = theme.isDark ? DarkTheme : DefaultTheme;

  return {
    ...base,
    dark: theme.isDark,
    colors: {
      ...base.colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.border,
      notification: theme.colors.secondary,
    },
  };
}
