import Box from '@mui/material/Box';
import { ReactNode } from 'react';

interface BlurGateProps {
  /** While true the content is blurred, inert, and the overlay sits on top. */
  active: boolean;
  overlay: ReactNode;
  children: ReactNode;
}

/**
 * Shows a demo blurred behind a card, so it is obvious it has to be started
 * before it can be used (and nothing heavy loads until then).
 */
const BlurGate = ({ active, overlay, children }: BlurGateProps) => (
  <Box sx={{ position: 'relative' }}>
    <Box
      aria-hidden={active}
      // inert is not in React 18's types yet; an empty string sets the attribute.
      {...(active ? { inert: '' } : {})}
      sx={{
        filter: active ? 'blur(6px)' : 'none',
        pointerEvents: active ? 'none' : 'auto',
        userSelect: active ? 'none' : 'auto',
        transition: 'filter 300ms ease',
      }}
    >
      {children}
    </Box>
    {active && (
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          // Near the top, not centered: the chat is taller than the screen.
          alignItems: 'flex-start',
          justifyContent: 'center',
          p: 2,
          pt: { xs: 6, md: 12 },
          zIndex: 1,
        }}
      >
        <Box
          sx={{
            maxWidth: 440,
            width: '100%',
            color: '#e2e8f0',
            background: 'rgba(15, 23, 42, 0.88)',
            border: '1px solid rgba(148, 163, 184, 0.25)',
            borderRadius: '16px',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45)',
            p: 3,
            textAlign: 'center',
            fontSize: '0.95rem',
            lineHeight: 1.5,
          }}
        >
          {overlay}
        </Box>
      </Box>
    )}
  </Box>
);

export default BlurGate;
