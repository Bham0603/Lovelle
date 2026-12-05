import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import type {
  ResolvedThemeMode,
  ThemeColors,
  ThemeContextValue,
  ThemeMode,
} from '@/src/types/theme';

import { getTheme } from './themes';

const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  children: React.ReactNode;
  initialMode?: ThemeMode;
}

export function ThemeProvider({ children, initialMode = 'system' }: ThemeProviderProps) {
  const systemColorScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState<ThemeMode>(initialMode);

  const resolvedMode: ResolvedThemeMode =
    themeMode === 'system'
      ? systemColorScheme === 'dark'
        ? 'dark'
        : 'light'
      : themeMode;

  const theme = useMemo(() => getTheme(resolvedMode), [resolvedMode]);

  const toggleTheme = useCallback(() => {
    setThemeMode((currentMode) => {
      const currentResolved =
        currentMode === 'system'
          ? systemColorScheme === 'dark'
            ? 'dark'
            : 'light'
          : currentMode;

      return currentResolved === 'dark' ? 'light' : 'dark';
    });
  }, [systemColorScheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeMode,
      resolvedMode,
      isDark: theme.isDark,
      setThemeMode,
      toggleTheme,
    }),
    [theme, themeMode, resolvedMode, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Accesses the active Lovelle theme and theme controls.
 * Falls back gracefully to the system color scheme if rendered outside ThemeProvider.
 */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  const systemColorScheme = useColorScheme();

  const fallbackResolvedMode: ResolvedThemeMode =
    systemColorScheme === 'dark' ? 'dark' : 'light';

  const fallbackValue = useMemo<ThemeContextValue>(() => {
    const theme = getTheme(fallbackResolvedMode);
    return {
      theme,
      themeMode: 'system',
      resolvedMode: fallbackResolvedMode,
      isDark: theme.isDark,
      setThemeMode: () => {},
      toggleTheme: () => {},
    };
  }, [fallbackResolvedMode]);

  return context ?? fallbackValue;
}

export function useThemeColors(): ThemeColors {
  return useTheme().theme.colors;
}
