import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import {
  ComponentType,
  ReactNode,
  Suspense,
  lazy,
  useEffect,
  useRef,
  useState,
} from 'react';
import BlurGate from './BlurGate';
import previewBackground from '../assets/aiFoodBackground.webp';

export interface DemoGate {
  /** What starting the demo does (camera, downloads), shown above the button. */
  note: string;
  buttonLabel: string;
}

interface DeferredRenderProps {
  loader: () => Promise<{ default: ComponentType }>;
  minHeight?: number;
  loadingLabel?: string;
  /** If set, the demo stays blurred until the visitor starts it. */
  gate?: DemoGate;
}

const DeferredRender = ({
  loader,
  minHeight = 320,
  loadingLabel = 'Loading demo...',
  gate,
}: DeferredRenderProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldRender, setShouldRender] = useState(false);
  const [started, setStarted] = useState(!gate);
  const LazyComponent = useRef(lazy(loader)).current;

  useEffect(() => {
    const currentElement = containerRef.current;

    if (!currentElement || shouldRender) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      {
        rootMargin: '250px 0px',
        threshold: 0.15,
      },
    );

    observer.observe(currentElement);

    return () => observer.disconnect();
  }, [shouldRender]);

  const fallback: ReactNode = (
    <Box
      sx={{
        minHeight,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
      }}
    >
      <Box sx={{ width: '100%', maxWidth: 420 }}>
        <LinearProgress />
      </Box>
      <Typography variant="body2" color="text.secondary">
        {loadingLabel}
      </Typography>
    </Box>
  );

  if (gate && !started) {
    return (
      <BlurGate
        active
        overlay={
          <>
            {gate.note}
            <Box sx={{ mt: 2 }}>
              <Button
                variant="contained"
                onClick={() => {
                  // The demo is on screen already, so skip the IntersectionObserver.
                  setStarted(true);
                  setShouldRender(true);
                }}
              >
                {gate.buttonLabel}
              </Button>
            </Box>
          </>
        }
      >
        {/* A stand-in for the demo: mounting the real one would open the camera. */}
        <Box
          sx={{
            minHeight,
            borderRadius: '18px',
            backgroundImage: `url(${previewBackground})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Box
            sx={{
              width: '60%',
              aspectRatio: '4 / 3',
              maxHeight: minHeight - 80,
              borderRadius: '12px',
              background: 'rgba(15, 23, 42, 0.7)',
              boxShadow: 'black 1px 1px 20px',
            }}
          />
        </Box>
      </BlurGate>
    );
  }

  return (
    <Box ref={containerRef}>
      {shouldRender ? (
        <Suspense fallback={fallback}>
          <LazyComponent />
        </Suspense>
      ) : (
        fallback
      )}
    </Box>
  );
};

export default DeferredRender;
