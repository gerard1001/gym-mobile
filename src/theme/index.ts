import { useColorScheme } from 'react-native';

/** Raw scales, copied from ../frontend/src/styles/palettes.css (Teal & Tangerine). */
export const palette = {
  brand: {
    50: '#eff8f8', 100: '#d6eeef', 200: '#addcdf', 300: '#78c1c6', 400: '#45a2a9', 500: '#27858d',
    600: '#1b6c74', 700: '#165860', 800: '#13474e', 900: '#0f3a40', 950: '#072327',
  },
  pop: {
    50: '#fff5ee', 100: '#ffe8d6', 200: '#ffcdab', 300: '#ffab75', 400: '#ff8a4c', 500: '#fd6b22',
    600: '#ec5116', 700: '#c43c12', 800: '#9c3216', 900: '#7e2b15', 950: '#441209',
  },
  neutral: {
    50: '#f7f9f9', 100: '#f1f4f5', 200: '#e2e8e9', 300: '#cad3d5', 400: '#99a6a9', 500: '#728083',
    600: '#596669', 700: '#444f52', 800: '#2c3537', 900: '#192123', 950: '#0d1416',
  },
} as const;

export interface Colors {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  /** Primary buttons, links, structure. */
  primary: string;
  onPrimary: string;
  /** Tangerine highlight: a fill only, never text on white. */
  pop: string;
  onPop: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
}

const light: Colors = {
  background: palette.neutral[50],
  surface: '#ffffff',
  surfaceMuted: palette.neutral[100],
  border: palette.neutral[200],
  text: palette.neutral[900],
  textMuted: palette.neutral[600],
  primary: palette.brand[600],
  onPrimary: '#ffffff',
  pop: palette.pop[500],
  onPop: palette.brand[950],
  danger: '#b42318',
  dangerSoft: '#fdecea',
  success: '#157347',
  successSoft: '#e3f4ea',
  warning: palette.pop[800],
  warningSoft: palette.pop[100],
};

const dark: Colors = {
  background: palette.neutral[950],
  surface: palette.neutral[900],
  surfaceMuted: palette.neutral[800],
  border: palette.neutral[700],
  text: palette.neutral[50],
  textMuted: palette.neutral[400],
  primary: palette.brand[400],
  onPrimary: palette.brand[950],
  pop: palette.pop[400],
  onPop: palette.brand[950],
  danger: '#f97066',
  dangerSoft: '#3d1512',
  success: '#4ade80',
  successSoft: '#0f2e1c',
  warning: palette.pop[300],
  warningSoft: '#3a1d0e',
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 20 } as const;
/** Minimum tap target (dp). */
export const TAP = 48;

export const type = {
  hero: { fontSize: 40, fontWeight: '800' as const, lineHeight: 46 },
  title: { fontSize: 24, fontWeight: '700' as const, lineHeight: 30 },
  heading: { fontSize: 18, fontWeight: '700' as const, lineHeight: 24 },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 22 },
  label: { fontSize: 14, fontWeight: '600' as const, lineHeight: 18 },
  small: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
};

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}
