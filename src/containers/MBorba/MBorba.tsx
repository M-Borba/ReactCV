import './MBorba.css';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import ContactPageIcon from '@mui/icons-material/ContactPage';
import DescriptionIcon from '@mui/icons-material/Description';
import DownloadIcon from '@mui/icons-material/Download';
import GitHubIcon from '@mui/icons-material/GitHub';
import LaunchIcon from '@mui/icons-material/Launch';
import LinkedInIcon from '@mui/icons-material/LinkedIn';
import ScienceIcon from '@mui/icons-material/Science';
import { demos, type DemoDefinition } from './demos';
import { demoPath } from './demoSlugs';
import { PageShell, TechChips } from './layout';
import { outlinedButtonSx, usePortfolioTheme, type PortfolioTheme } from './theme';

const CV_DOWNLOAD_URL = '/Mart%C3%ADn%20Borba%20L%C3%B3pez%20CV.pdf';
const SCHOLARSHIP_DOWNLOAD_URL = '/ReporteEscolaridadEgreso.pdf';
const LINKEDIN_URL = 'https://www.linkedin.com/in/martin-borba-l%C3%B3pez-923ba2180/';

const profileStack = [
  'Python',
  'Node.js',
  'PostgreSQL',
  'FastAPI',
  'TensorFlow',
  'PyTorch',
  'Docker',
  'TypeScript',
];

const profileSignals = [
  'ML backend systems',
  'Inference and data pipelines',
  'API and system design',
];

const profileFacts = [
  'Based in Montevideo, Uruguay',
  'Computer engineer focused on backend systems, applied ML, and production-minded architecture',
];

const downloadFile = (filename: string, href: string) => {
  const link = document.createElement('a');
  link.download = filename;
  link.href = href;
  link.click();
};

function DemoCard({ demo, t }: { demo: DemoDefinition; t: PortfolioTheme }) {
  const { colors } = t;
  return (
    <Box
      component={RouterLink}
      to={demoPath(demo.slug)}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        p: 3,
        height: '100%',
        boxSizing: 'border-box',
        color: 'inherit',
        textDecoration: 'none',
        borderRadius: 4,
        border: `1px solid ${colors.line}`,
        background: t.cardBackground,
        transition: 'border-color 200ms ease, transform 200ms ease',
        '&:hover': { borderColor: colors.accent, transform: 'translateY(-2px)' },
        '&:focus-visible': { outline: `2px solid ${colors.accent}`, outlineOffset: 2 },
      }}
    >
      <Stack direction="row" spacing={1} alignItems="center">
        <Box sx={{ color: colors.accent, display: 'flex', alignItems: 'center' }}>{demo.icon}</Box>
        <Typography variant="h6" component="h3" sx={{ color: colors.pageText, lineHeight: 1.3 }}>
          {demo.title}
        </Typography>
      </Stack>
      <Typography variant="body2" sx={{ color: colors.bodyText, flex: 1 }}>
        {demo.summary}
      </Typography>
      <TechChips tech={demo.tech} t={t} />
      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ color: colors.accent, fontWeight: 600 }}>
        <Typography variant="button">Open demo</Typography>
        <ArrowForwardIcon fontSize="small" />
      </Stack>
    </Box>
  );
}

function MBorba() {
  const t = usePortfolioTheme();
  const { colors } = t;
  const isLight = t.mode === 'light';

  return (
    <PageShell t={t}>
      <Stack spacing={4}>
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          spacing={{ xs: 4, lg: 6 }}
          justifyContent="space-between"
          alignItems="flex-start"
        >
          <Box sx={{ maxWidth: 760 }}>
            <Chip
              label="AI + full-stack engineer"
              sx={{
                mb: 2,
                bgcolor: 'rgba(248,250,252,0.1)',
                color: colors.pageText,
                border: '1px solid rgba(248,250,252,0.16)',
                fontWeight: 700,
              }}
            />
            <Typography
              variant="h1"
              component="h1"
              sx={{
                maxWidth: 760,
                color: colors.pageText,
                textShadow: '0 10px 24px rgba(15,23,42,0.3)',
                letterSpacing: '-0.04em',
              }}
            >
              Martin Borba
            </Typography>
            <Typography
              variant="h5"
              component="p"
              sx={{ maxWidth: 760, color: colors.bodyText, fontWeight: 500, mb: 2 }}
            >
              Computer engineer focused on ML backend systems, inference
              pipelines, and APIs built for real-world products.
            </Typography>
            <Typography variant="body1" sx={{ maxWidth: 700, color: colors.mutedText }}>
              I work across backend architecture, model integration, and applied AI delivery,
              with a strong interest in scalable systems, data flow, and reliable product infrastructure.
            </Typography>
          </Box>

          <Stack spacing={1.25} sx={{ minWidth: { lg: 260 }, pt: { lg: 2 } }}>
            <Typography variant="overline" sx={{ color: colors.accent, letterSpacing: '0.18em' }}>
              Profile
            </Typography>
            {profileFacts.map((fact) => (
              <Box key={fact} sx={{ py: 1.25, borderTop: `1px solid ${colors.line}` }}>
                <Typography variant="body2" sx={{ color: colors.mutedText }}>
                  {fact}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Stack>

        <Stack direction="row" spacing={1.25} useFlexGap flexWrap="wrap">
          {profileStack.map((label) => (
          <Chip
            key={label}
            label={label}
            variant="outlined"
            sx={{ color: colors.pageText, borderColor: colors.line, bgcolor: colors.chipBg }}
          />
        ))}
        </Stack>

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.5}
          divider={
            <Divider
              flexItem
              orientation="vertical"
              sx={{ display: { xs: 'none', md: 'block' }, borderColor: colors.line }}
            />
          }
        >
          {profileSignals.map((signal) => (
            <Typography key={signal} variant="body2" sx={{ color: colors.mutedText }}>
              {signal}
            </Typography>
          ))}
        </Stack>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} useFlexGap flexWrap="wrap">
          <Button
            onClick={() => downloadFile('MBorba_CV.pdf', CV_DOWNLOAD_URL)}
            variant="contained"
            startIcon={<DownloadIcon />}
            endIcon={<ContactPageIcon />}
            sx={{
              bgcolor: isLight ? '#0f172a' : '#f8fafc',
              color: isLight ? '#f8fafc' : '#0f172a',
              '&:hover': { bgcolor: isLight ? '#1e293b' : '#e2e8f0' },
            }}
          >
            Download resume
          </Button>
          <Button
            onClick={() => downloadFile('MBorba_scholarship.pdf', SCHOLARSHIP_DOWNLOAD_URL)}
            variant="outlined"
            startIcon={<DownloadIcon />}
            endIcon={<DescriptionIcon />}
            sx={outlinedButtonSx(t)}
          >
            Download degree report
          </Button>
          <Button
            href={LINKEDIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            variant="text"
            startIcon={<LinkedInIcon />}
            endIcon={<LaunchIcon />}
            sx={{
              color: colors.pageText,
              '&:hover': { color: colors.pageText, bgcolor: 'rgba(148,163,184,0.1)' },
            }}
          >
            LinkedIn
          </Button>
          <Button
            href="https://github.com/M-Borba/ReactCV"
            target="_blank"
            rel="noopener noreferrer"
            variant="text"
            startIcon={<GitHubIcon />}
            endIcon={<LaunchIcon />}
            sx={{
              color: colors.pageText,
              '&:hover': { color: colors.pageText, bgcolor: 'rgba(148,163,184,0.1)' },
            }}
          >
            View portfolio code
          </Button>
        </Stack>
      </Stack>

      <Stack spacing={3} id="demos" sx={{ scrollMarginTop: 24 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'flex-end' }}
        >
          <Box>
            <Stack direction="row" spacing={1.25} alignItems="center">
              <ScienceIcon sx={{ color: colors.accent }} />
              <Typography variant="h2" component="h2" sx={{ color: colors.pageText, marginBottom: '0 !important' }}>
                Interactive demos
              </Typography>
            </Stack>
            <Typography variant="body1" sx={{ mt: 1.25, maxWidth: 760, color: colors.mutedText }}>
              A small set of live browser experiments that show how I think about product,
              interaction, and machine learning in the same build. Each one has its own page and
              loads nothing heavy until you start it.
            </Typography>
          </Box>

          <Typography variant="overline" sx={{ color: 'rgba(226,232,240,0.5)', letterSpacing: '0.18em' }}>
            Selected work
          </Typography>
        </Stack>
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gap: 2.5,
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' },
        }}
      >
        {demos.map((demo) => (
          <DemoCard key={demo.slug} demo={demo} t={t} />
        ))}
      </Box>

      <Box sx={{ pt: 1, borderTop: '1px solid rgba(148,163,184,0.14)' }}>
        <Typography variant="body2" sx={{ color: 'rgba(226,232,240,0.68)' }}>
          For more context, the live demos and this portfolio shell are all
          in the same repo:{' '}
          <Link
            href="https://github.com/M-Borba/ReactCV"
            target="_blank"
            rel="noopener noreferrer"
            sx={{ color: colors.accent }}
          >
            github.com/M-Borba/ReactCV
          </Link>
          .
        </Typography>
      </Box>
    </PageShell>
  );
}

export default MBorba;
