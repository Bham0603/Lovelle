import type { TextStyle, ViewStyle } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedThemeMode = 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  elevatedSurface: string;
  primary: string;
  secondary: string;
  text: string;
  mutedText: string;
  border: string;
  onPrimary: string;
  onSecondary: string;
  danger: string;
  success: string;
  warning: string;
  overlay: string;
  shadow: string;
}

export type TypographyVariant =
  | 'display'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'body'
  | 'bodySmall'
  | 'caption'
  | 'label';

export type TypographyStyle = Pick<
  TextStyle,
  'fontSize' | 'lineHeight' | 'fontWeight' | 'letterSpacing'
> & {
  fontFamily?: string;
};

export type TypographyScale = Record<TypographyVariant, TypographyStyle>;

export interface SpacingScale {
  none: number;
  xxs: number;
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  xxl: number;
  xxxl: number;
}

export interface RadiiScale {
  none: number;
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  pill: number;
}

export type ThemeShadow = Pick<
  ViewStyle,
  'shadowColor' | 'shadowOffset' | 'shadowOpacity' | 'shadowRadius' | 'elevation'
>;

export interface ShadowsScale {
  none: ThemeShadow;
  subtle: ThemeShadow;
  card: ThemeShadow;
  elevated: ThemeShadow;
}

export interface AppTheme {
  mode: ResolvedThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  typography: TypographyScale;
  spacing: SpacingScale;
  radii: RadiiScale;
  shadows: ShadowsScale;
}

export interface ThemeContextValue {
  theme: AppTheme;
  themeMode: ThemeMode;
  resolvedMode: ResolvedThemeMode;
  isDark: boolean;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}
