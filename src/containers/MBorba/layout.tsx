import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Container from '@mui/material/Container';
import Stack from '@mui/material/Stack';
import type { PortfolioTheme } from './theme';

export function TechChips({ tech, t }: { tech: string[]; t: PortfolioTheme }) {
  return (
    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
      {tech.map((label) => (
        <Chip
          key={label}
          label={label}
          size="small"
          sx={{
            color: t.colors.pageText,
            bgcolor: t.colors.chipBg,
            border: `1px solid ${t.colors.line}`,
          }}
        />
      ))}
    </Stack>
  );
}

/** The page background and the rounded surface every page sits on. */
export function PageShell({ t, children }: { t: PortfolioTheme; children: ReactNode }) {
  return (
    <Box sx={{ minHeight: '100vh', background: t.pageBackground, color: t.colors.pageText }}>
      <Container component="main" maxWidth="lg" sx={{ pt: { xs: 4, md: 6 }, pb: 8 }}>
        <Box
          sx={{
            position: 'relative',
            overflow: 'hidden',
            borderRadius: { xs: 4, md: 6 },
            border: `1px solid ${t.colors.line}`,
            background: t.surfaceBackground,
            boxShadow: '0 36px 120px rgba(2, 6, 23, 0.45)',
          }}
        >
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              background: t.surfaceOverlay,
              pointerEvents: 'none',
            }}
          />
          <Stack spacing={{ xs: 6, md: 8 }} sx={{ position: 'relative', zIndex: 1, p: { xs: 3, md: 5 } }}>
            {children}
          </Stack>
        </Box>
      </Container>
    </Box>
  );
}
