// ============================================================
// Trova Design System: theme tokens
// Light-first and calm; dark mode is an equal peer.
// Every text/background pair is checked by src/__tests__/theme.test.ts.
// Brand: primary #4F46E5, accent #F97316, light bg #EEF2FF, dark navy #020F21 (logo sheet)
// ============================================================

export const colors = {
  // ── Light Mode (primary design target) ───────────────────
  light: {
    background: '#EEF2FF',
    surface: '#FFFFFF',
    /** Inset fills: inputs, secondary buttons, tiles that sit on a card. */
    surfaceElevated: '#E0E7FF',
    surfaceGlass: 'rgba(255, 255, 255, 0.92)',
    primary: '#4F46E5',
    primaryPressed: '#4338CA',
    primaryText: '#4338CA',
    primaryLight: '#6366F1',
    primarySoft: '#EEF2FF',
    secondary: '#020F21',
    secondaryLight: '#E0E7FF',
    /** Orange: at most one highlight per screen, never a large fill. */
    accent: '#F97316',
    accentLight: '#FB923C',
    accentSoft: '#FFF7ED',
    onAccent: '#020F21',
    success: '#0F7A41',
    successText: '#0B6B38',
    successLight: '#6EE7B7',
    successSoft: '#E1F4E9',
    error: '#C62B22',
    errorText: '#B3261E',
    errorLight: '#FCA5A5',
    errorSoft: '#FCE8E6',
    warning: '#9A5B00',
    warningText: '#8A5000',
    warningSoft: '#FFF0D6',
    sos: '#D32F2F',
    onPrimary: '#FFFFFF',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textTertiary: '#475569',
    textInverse: '#F8FAFC',
    border: 'rgba(60, 60, 67, 0.14)',
    borderLight: 'rgba(60, 60, 67, 0.24)',
    overlay: 'rgba(2, 15, 33, 0.45)',
    shadow: 'rgba(2, 15, 33, 0.12)',
    skeleton: '#E0E7FF',
    skeletonShine: '#F8FAFC',
    cardGradientStart: '#FFFFFF',
    cardGradientEnd: '#EEF2FF',
    tabBar: '#FFFFFF',
    statusBar: '#EEF2FF',
  },

  // ── Dark Mode (matches logo / icon navy #020F21) ─────────
  dark: {
    background: '#020F21',
    surface: '#0B1A31',
    surfaceElevated: '#13243F',
    surfaceGlass: 'rgba(11, 26, 49, 0.92)',
    primary: '#4F46E5',
    primaryPressed: '#4338CA',
    primaryText: '#A5B4FC',
    primaryLight: '#818CF8',
    primarySoft: '#1E1B4B',
    secondary: '#F8FAFC',
    secondaryLight: '#312E81',
    accent: '#FB923C',
    accentLight: '#FDBA74',
    accentSoft: '#431407',
    onAccent: '#020F21',
    success: '#0F7A41',
    successText: '#4ADE9A',
    successLight: '#34D399',
    successSoft: '#10332A',
    error: '#C62B22',
    errorText: '#FF9A93',
    errorLight: '#F87171',
    errorSoft: '#3B1B22',
    warning: '#9A5B00',
    warningText: '#FFB547',
    warningSoft: '#38290F',
    sos: '#D32F2F',
    onPrimary: '#FFFFFF',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textTertiary: '#94A3B8',
    textInverse: '#020F21',
    border: 'rgba(255, 255, 255, 0.10)',
    borderLight: 'rgba(255, 255, 255, 0.18)',
    overlay: 'rgba(0, 0, 0, 0.6)',
    shadow: 'rgba(0, 0, 0, 0.4)',
    skeleton: '#13243F',
    skeletonShine: '#1C3152',
    cardGradientStart: '#0B1A31',
    cardGradientEnd: '#020F21',
    tabBar: '#0B1A31',
    statusBar: '#020F21',
  },

  // ── Category tints (icon colour on a soft wash of itself) ─
  category: {
    plumbing: '#1473E6',
    electrical: '#D97E00',
    salon: '#D6337F',
    carServices: '#56647A',
    carpentry: '#B45F06',
    painting: '#0891B2',
    cleaning: '#16A34A',
    hvac: '#0D9488',
    generalHandyman: '#64748B',
    mechanics: '#DC4C41',
    construction: '#C2570C',
    renovation: '#7C5CD6',
    masonry: '#A8503A',
    welding: '#4F63C6',
    flooring: '#8A6D3B',
    roofing: '#B4456B',
    solar: '#C78A00',
    interior: '#9D4EDD',
    gardening: '#3F8F2E',
    moving: '#2F7DA8',
    security: '#3B6FB6',
    pestControl: '#6D7A2E',
    waterSupply: '#0E8FC2',
    generator: '#8A6E22',
    itSupport: '#3E4C8A',
    gas: '#C2410C',
    tutoring: '#1D6FA3',
    healthcare: '#2F9E7A',
    other: '#1473E6',
  },

  // ── Gradients: hero and "now" accents only ───────────────
  gradients: {
    primary: ['#4F46E5', '#6366F1'] as const,
    hero: ['#020F21', '#312E81'] as const,
    accent: ['#F97316', '#FB923C'] as const,
    success: ['#0F7A41', '#16A34A'] as const,
  },
};

/** 4-pt grid. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
  '6xl': 64,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  full: 9999,
};

/** Body copy is 17 (docs/22): the audience includes people who read with difficulty. */
export const fontSize = {
  xs: 13,
  sm: 15,
  base: 17,
  lg: 18,
  xl: 20,
  '2xl': 22,
  '3xl': 28,
  '4xl': 34,
  '5xl': 44,
};

export const fontWeight = {
  normal: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  extrabold: '800' as const,
};

/** Cards stay nearly flat (contrast does the work); only floating things cast a real shadow. */
export const shadows = {
  sm: {
    shadowColor: '#020F21',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  md: {
    shadowColor: '#020F21',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  lg: {
    shadowColor: '#020F21',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 8,
  },
};

export const motion = {
  duration: { fast: 140, base: 240, slow: 420 },
  spring: { damping: 20, stiffness: 280, mass: 0.8 },
  pressScale: 0.97,
  /** Delay between list items entering; capped so long lists don't crawl. */
  stagger: 45,
  maxStaggerItems: 8,
};

/** Shared text-field chrome — phone, password, OTP, and plain inputs use the same box. */
export const control = {
  height: 56,
  borderWidth: 1.5,
  paddingHorizontal: 16,
  fontSize: fontSize.base,
  iconGap: 16,
};

export type ThemeMode = 'dark' | 'light';
export type ThemeColors = typeof colors.light;

export const getTheme = (mode: ThemeMode) => ({
  colors: colors[mode] as ThemeColors,
  spacing,
  borderRadius,
  fontSize,
  fontWeight,
  shadows,
  motion,
  control,
  gradients: colors.gradients,
  categoryColors: colors.category,
});

export type Theme = ReturnType<typeof getTheme>;
