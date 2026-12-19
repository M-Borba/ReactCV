import { useMemo, useState } from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import useMediaQuery from '@mui/material/useMediaQuery';
import { createTheme, ThemeProvider, type ThemeOptions } from '@mui/material/styles';
import { deepPurple, grey, indigo } from '@mui/material/colors';
import { Navigate, Outlet, RouterProvider, ScrollRestoration, createBrowserRouter } from 'react-router-dom';
import './App.css';
import MBorba from './containers/MBorba/MBorba';
import DemoPage from './containers/MBorba/DemoPage';
import StickyFooter from './components/StickyFooter';
import ColorModeButton from './components/ColorModeButton';

type PaletteMode = 'light' | 'dark';

const getDesignTokens = (mode: PaletteMode): ThemeOptions => ({
  palette: {
    mode,
    primary: {
      ...deepPurple,
      ...(mode === 'dark' && {
        main: indigo[200],
      }),
    },
    ...(mode === 'dark'
      ? {
          background: {
            default: grey[900],
            paper: grey[800],
          },
        }
      : {
          background: {
            default: grey[50],
            paper: grey[100],
          },
        }),
    text:
      mode === 'light'
        ? {
            primary: grey[900],
            secondary: grey[700],
          }
        : {
            primary: '#fff',
            secondary: grey[400],
          },
  },
  typography: {
    h1: {
      fontSize: '2.5rem',
      fontWeight: 600,
      marginBottom: '1rem',
    },
    h2: {
      fontSize: '1.8rem',
      fontWeight: 500,
      marginBottom: '1.5rem',
    },
    h5: {
      fontSize: '1.2rem',
      fontWeight: 400,
      lineHeight: 1.6,
    },
  },
});

function Layout() {
  return (
    <>
      {/* Top of the page on each navigation, the old position on back, and #demos on the way back. */}
      <ScrollRestoration />
      <Outlet />
      <StickyFooter />
    </>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <MBorba /> },
      { path: '/demos/:slug', element: <DemoPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

const COLOR_MODE_KEY = 'color-mode';

/** The visitor's own pick from an earlier visit, if any. */
function storedColorMode(): PaletteMode | null {
  try {
    const value = window.localStorage.getItem(COLOR_MODE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null; // storage blocked (private mode, sandboxed iframe)
  }
}

function App() {
  // noSsr reads the media query on the first render. Without it the first
  // answer is always false, and since that answer seeded the state, the page
  // opened in light mode even on a system set to dark.
  const prefersDarkMode = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true });
  const [chosenMode, setChosenMode] = useState<PaletteMode | null>(storedColorMode);
  const mode: PaletteMode = chosenMode ?? (prefersDarkMode ? 'dark' : 'light');
  const theme = useMemo(() => createTheme(getDesignTokens(mode)), [mode]);

  const toggleMode = () => {
    const next: PaletteMode = mode === 'light' ? 'dark' : 'light';
    setChosenMode(next);
    try {
      window.localStorage.setItem(COLOR_MODE_KEY, next);
    } catch {
      // Not remembered across visits, but still switched for this one.
    }
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ColorModeButton onClick={toggleMode} />
      <RouterProvider router={router} />
    </ThemeProvider>
  );
}

export default App;
