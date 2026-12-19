import { useTheme } from '@mui/material/styles';

const getTheme = (mode: 'light' | 'dark') => {
  const isLight = mode === 'light';
  return {
    mode,
    colors: {
      pageText: isLight ? '#0f172a' : '#f8fafc',
      mutedText: isLight ? 'rgba(15,23,42,0.72)' : 'rgba(226,232,240,0.72)',
      bodyText: isLight ? 'rgba(15,23,42,0.8)' : 'rgba(226,232,240,0.8)',
      accent: isLight ? '#0d9488' : '#5eead4',
      line: isLight ? 'rgba(15,23,42,0.16)' : 'rgba(148,163,184,0.16)',
      chipBg: isLight ? 'rgba(241,245,249,0.8)' : 'rgba(15,23,42,0.18)',
    },
    pageBackground: isLight
      ? 'radial-gradient(circle at top left, rgba(45,212,191,0.1), transparent 25%), radial-gradient(circle at 88% 10%, rgba(251,146,60,0.1), transparent 20%), radial-gradient(circle at 50% 100%, rgba(59,130,246,0.1), transparent 28%), linear-gradient(180deg, #f8fafc 0%, #f1f5f9 42%, #e2e8f0 100%)'
      : 'radial-gradient(circle at top left, rgba(45,212,191,0.2), transparent 25%), radial-gradient(circle at 88% 10%, rgba(251,146,60,0.16), transparent 20%), radial-gradient(circle at 50% 100%, rgba(59,130,246,0.16), transparent 28%), linear-gradient(180deg, #020617 0%, #0f172a 42%, #111827 100%)',
    surfaceBackground: isLight
      ? 'linear-gradient(140deg, rgba(255,255,255,0.88) 0%, rgba(248,250,252,0.8) 46%, rgba(204,251,241,0.42) 100%)'
      : 'linear-gradient(140deg, rgba(15,23,42,0.88) 0%, rgba(30,41,59,0.8) 46%, rgba(15,118,110,0.42) 100%)',
    surfaceOverlay: isLight
      ? 'radial-gradient(circle at top right, rgba(0,0,0,0.04), transparent 24%), radial-gradient(circle at 20% 15%, rgba(251,191,36,0.05), transparent 22%)'
      : 'radial-gradient(circle at top right, rgba(255,255,255,0.14), transparent 24%), radial-gradient(circle at 20% 15%, rgba(251,191,36,0.1), transparent 22%)',
    demoFrameBackground: isLight
      ? 'linear-gradient(180deg, rgba(241,245,249,0.8), rgba(226,232,240,0.6))'
      : 'linear-gradient(180deg, rgba(2,6,23,0.42), rgba(15,23,42,0.2))',
    cardBackground: isLight ? 'rgba(255,255,255,0.55)' : 'rgba(15,23,42,0.45)',
  };
};

export type PortfolioTheme = ReturnType<typeof getTheme>;

export const usePortfolioTheme = (): PortfolioTheme =>
  getTheme(useTheme().palette.mode as 'light' | 'dark');

export const outlinedButtonSx = (t: PortfolioTheme) => ({
  color: t.colors.pageText,
  borderColor: t.colors.line,
  '&:hover': {
    borderColor: t.colors.pageText,
    bgcolor: 'rgba(148,163,184,0.1)',
  },
});
