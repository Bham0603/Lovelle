import type { RadiiScale, ShadowsScale, SpacingScale } from '@/src/types/theme';

/**
 * 4-point spatial scale for layout rhythm, padding, and gaps.
 */
export const spacing: SpacingScale = {
  none: 0,
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
  xxxl: 48,
};

export const radii: RadiiScale = {
  none: 0,
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 9999,
};

export function createShadows(shadowColor: string, isDark: boolean): ShadowsScale {
  return {
    none: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    subtle: {
      shadowColor,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0.24 : 0.05,
      shadowRadius: 3,
      elevation: 1,
    },
    card: {
      shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.32 : 0.07,
      shadowRadius: 12,
      elevation: 2,
    },
    elevated: {
      shadowColor,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: isDark ? 0.42 : 0.12,
      shadowRadius: 20,
      elevation: 5,
    },
  };
}
