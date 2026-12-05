import type { ResolvedThemeMode, ThemeColors } from '@/src/types/theme';

export const darkColors: ThemeColors = {
  background: '#17151D',
  surface: '#211E29',
  elevatedSurface: '#2B2635',
  primary: '#B9A5D4',
  secondary: '#DFAEBB',
  text: '#F7F3F0',
  mutedText: '#A9A2B1',
  border: '#393341',
  onPrimary: '#17151D',
  onSecondary: '#17151D',
  danger: '#E57A84',
  success: '#7FC8A9',
  warning: '#E6B87D',
  overlay: 'rgba(13, 11, 18, 0.65)',
  shadow: '#000000',
};

export const lightColors: ThemeColors = {
  background: '#F7F3F0',
  surface: '#FFFFFF',
  elevatedSurface: '#F0EAF2',
  primary: '#9277B5',
  secondary: '#C8879A',
  text: '#292430',
  mutedText: '#77717D',
  border: '#E8DFE7',
  onPrimary: '#FFFFFF',
  onSecondary: '#FFFFFF',
  danger: '#C94A5A',
  success: '#3D8B68',
  warning: '#B97E34',
  overlay: 'rgba(41, 36, 48, 0.35)',
  shadow: '#292430',
};

export const themeColors: Record<ResolvedThemeMode, ThemeColors> = {
  light: lightColors,
  dark: darkColors,
};
