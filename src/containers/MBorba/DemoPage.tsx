import { useEffect } from 'react';
import { Link as RouterLink, Navigate, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import GitHubIcon from '@mui/icons-material/GitHub';
import LaunchIcon from '@mui/icons-material/Launch';
import DeferredRender from '../../components/DeferredRender';
import { demos } from './demos';
import { demoPath } from './demoSlugs';
import { PageShell, TechChips } from './layout';
import { outlinedButtonSx, usePortfolioTheme } from './theme';

const SITE_TITLE = 'Martín Borba - AI & Full-Stack Engineer';

function DemoPage() {
  const { slug } = useParams();
  const t = usePortfolioTheme();
  const { colors } = t;
  const index = demos.findIndex((demo) => demo.slug === slug);
  const demo = demos[index];

  useEffect(() => {
    if (!demo) return;
    document.title = `${demo.title} | Martín Borba`;
    return () => {
      document.title = SITE_TITLE;
    };
  }, [demo]);

  if (!demo) return <Navigate to="/" replace />;

  const next = demos[(index + 1) % demos.length];

  return (
    <PageShell t={t}>
      <Stack spacing={3.5} alignItems="stretch">
        <Button
          component={RouterLink}
          to="/#demos"
          startIcon={<ArrowBackIcon />}
          sx={{ alignSelf: 'flex-start', color: colors.mutedText }}
        >
          All demos
        </Button>

        <Stack spacing={2.5} sx={{ width: '100%', maxWidth: 720 }}>
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.25 }}>
              <Box sx={{ color: colors.accent, display: 'flex', alignItems: 'center' }}>{demo.icon}</Box>
              <Typography variant="h4" component="h1" sx={{ color: colors.pageText }}>
                {demo.title}
              </Typography>
            </Stack>
            <Typography variant="body1" sx={{ color: colors.bodyText }}>
              {demo.summary}
            </Typography>
          </Box>

          <TechChips tech={demo.tech} t={t} />

          <Stack spacing={0.9}>
            {demo.whyBuilt.map((line) => (
              <Typography key={line} variant="body2" sx={{ color: colors.mutedText }}>
                {line}
              </Typography>
            ))}
          </Stack>

          <Button
            href={demo.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            variant="outlined"
            startIcon={<GitHubIcon />}
            endIcon={<LaunchIcon />}
            sx={{ alignSelf: 'flex-start', ...outlinedButtonSx(t) }}
          >
            View code on GitHub
          </Button>
        </Stack>

        <Box sx={{ width: '100%' }}>
          <Box
            sx={{
              borderRadius: 4,
              border: `1px solid ${colors.line}`,
              background: t.demoFrameBackground,
              p: { xs: 0.75, md: 1.75 },
            }}
          >
            {/* key: a fresh demo (and gate) when moving between demo pages. */}
            <DeferredRender
              key={demo.slug}
              loader={demo.loader}
              minHeight={demo.minHeight}
              loadingLabel={demo.loadingLabel}
              gate={demo.gate}
            />
          </Box>

          <Typography
            variant="caption"
            sx={{ display: 'block', mt: 1.25, color: colors.mutedText, letterSpacing: '0.06em' }}
          >
            Live browser demo. Best experienced on desktop with camera permissions enabled when
            required.
          </Typography>
        </Box>

        <Button
          component={RouterLink}
          to={demoPath(next.slug)}
          endIcon={<ArrowForwardIcon />}
          sx={{ alignSelf: 'flex-end', color: colors.accent }}
        >
          Next: {next.title}
        </Button>
      </Stack>
    </PageShell>
  );
}

export default DemoPage;
