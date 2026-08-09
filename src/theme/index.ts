/**
 * Design tokens.
 *
 * A single palette object per colour scheme keeps every screen consistent and
 * makes dark mode a one-line switch rather than a per-component concern.
 * Contrast ratios of text-on-background pairs were checked against WCAG AA.
 */

export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textInverse: string;
  primary: string;
  primaryMuted: string;
  danger: string;
  dangerMuted: string;
  warning: string;
  warningMuted: string;
  success: string;
  successMuted: string;
  overlay: string;
}

export const lightPalette: Palette = {
  background: '#F5F6F8',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF1F5',
  border: '#DCE1E8',
  text: '#0F172A',
  textMuted: '#5B6675',
  textInverse: '#FFFFFF',
  primary: '#4338CA',
  primaryMuted: '#E6E4FA',
  danger: '#BE123C',
  dangerMuted: '#FCE7EC',
  warning: '#B45309',
  warningMuted: '#FDF0DC',
  success: '#15803D',
  successMuted: '#DEF3E5',
  overlay: 'rgba(15, 23, 42, 0.45)',
};

export const darkPalette: Palette = {
  background: '#0B1120',
  surface: '#161E2E',
  surfaceAlt: '#1F2937',
  border: '#2C3747',
  text: '#F1F5F9',
  textMuted: '#9AA7B8',
  textInverse: '#0B1120',
  primary: '#A5B4FC',
  primaryMuted: '#28304C',
  danger: '#FDA4AF',
  dangerMuted: '#3B2230',
  warning: '#FCD34D',
  warningMuted: '#3A2E17',
  success: '#86EFAC',
  successMuted: '#16301F',
  overlay: 'rgba(0, 0, 0, 0.6)',
};

/** 4pt spacing scale. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 30, fontWeight: '700' as const, letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: '700' as const },
  heading: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  bodyStrong: { fontSize: 15, fontWeight: '600' as const },
  caption: { fontSize: 13, fontWeight: '400' as const },
  micro: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 0.4 },
} as const;

export interface Theme {
  colors: Palette;
  dark: boolean;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
}

export function buildTheme(dark: boolean): Theme {
  return {
    colors: dark ? darkPalette : lightPalette,
    dark,
    spacing,
    radius,
    typography,
  };
}
