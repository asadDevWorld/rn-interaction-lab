/** Design tokens shared by every screen. Dark theme only. */
export const colors = {
  bg: '#0B0C10',
  surface: '#15171D',
  surfaceRaised: '#1E2129',
  border: 'rgba(255,255,255,0.08)',
  text: '#F3F4F6',
  textMuted: '#9AA0AB',
  textFaint: '#5E6470',
  accent: '#6C8CFF',
  accentSoft: 'rgba(108,140,255,0.18)',
  success: '#22C55E',
  danger: '#F43F5E',
  warning: '#F59E0B',
  violet: '#A855F7',
  pink: '#EC4899',
  teal: '#14B8A6',
} as const;

export const radius = { sm: 8, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const type = {
  title: {
    fontSize: 28,
    fontWeight: '800' as const,
    letterSpacing: -0.5,
    color: colors.text,
  },
  heading: { fontSize: 18, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 15, color: colors.text },
  caption: { fontSize: 13, color: colors.textMuted },
};

export const spring = { damping: 18, stiffness: 220, mass: 1 } as const;
