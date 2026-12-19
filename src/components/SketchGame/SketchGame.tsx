import { useCallback, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { loadSketchModel, type SketchModel } from './sketchModel';
import { rasterize, type Point, type Stroke } from './raster';

const ROUNDS = 6;
const ROUND_SECONDS = 20;
/** While a stroke is being drawn, guess at most this often. Lifting the pen always guesses. */
const GUESS_EVERY_MS = 150;

type Guess = { label: string; probability: number };
type RoundResult = { word: string; seconds: number | null; skipped?: boolean };
type Game =
  | { status: 'idle' }
  | { status: 'playing'; round: number; word: string; startedAt: number; results: RoundResult[] }
  | { status: 'between'; round: number; word: string; results: RoundResult[] }
  | { status: 'over'; results: RoundResult[] };

const surface = {
  color: '#e2e8f0',
  background: 'rgba(15, 23, 42, 0.72)',
  border: '1px solid rgba(148, 163, 184, 0.2)',
  borderRadius: '16px',
};

const pickWords = (pool: string[], count: number) => {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
};

export default function SketchGame() {
  const [model, setModel] = useState<SketchModel | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [inferenceMs, setInferenceMs] = useState<number | null>(null);
  const [game, setGame] = useState<Game>({ status: 'idle' });
  const [now, setNow] = useState(Date.now());
  const [hasInk, setHasInk] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rasterCanvas = useRef<HTMLCanvasElement | null>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef(false);
  const lastGuessAt = useRef(0);
  const words = useRef<string[]>([]);
  const gameRef = useRef(game);
  gameRef.current = game;

  useEffect(() => {
    let cancelled = false;
    loadSketchModel(`${import.meta.env.BASE_URL}sketch_model/`)
      .then((loaded) => !cancelled && setModel(loaded))
      .catch((error: unknown) => {
        console.error('Sketch model:', error);
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Repaints the visible canvas from the recorded strokes. */
  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();
    if (canvas.width !== Math.round(width * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const context = canvas.getContext('2d');
    if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = '#f8fafc';
    context.fillRect(0, 0, width, height);
    context.strokeStyle = '#0f172a';
    context.fillStyle = '#0f172a';
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    for (const stroke of strokes.current) {
      context.beginPath();
      context.moveTo(stroke[0][0], stroke[0][1]);
      if (stroke.length === 1) context.arc(stroke[0][0], stroke[0][1], 2.5, 0, Math.PI * 2);
      for (const [x, y] of stroke.slice(1)) context.lineTo(x, y);
      if (stroke.length === 1) context.fill();
      else context.stroke();
    }
  }, []);

  useEffect(() => {
    paint();
    window.addEventListener('resize', paint);
    return () => window.removeEventListener('resize', paint);
  }, [paint]);

  const finishRound = useCallback((guessed: boolean, skipped = false) => {
    const current = gameRef.current;
    if (current.status !== 'playing') return;
    const seconds = guessed ? (Date.now() - current.startedAt) / 1000 : null;
    const next: Game = {
      status: 'between',
      round: current.round,
      word: current.word,
      results: [...current.results, { word: current.word, seconds, skipped }],
    };
    // Right away, not on the next render: the clock or another guess may call this again first.
    gameRef.current = next;
    setGame(next);
  }, []);

  const guess = useCallback(() => {
    if (!model || !rasterCanvas.current) return;
    const started = performance.now();
    const input = rasterize(strokes.current, rasterCanvas.current);
    if (!input) {
      setGuesses([]);
      return;
    }
    const probabilities = model.predict(input);
    setInferenceMs(performance.now() - started);
    const top = Array.from(probabilities, (probability, index) => ({ label: model.categories[index], probability }))
      .sort((a, b) => b.probability - a.probability)
      .slice(0, 3);
    setGuesses(top);
    const current = gameRef.current;
    if (current.status === 'playing' && top[0].label === current.word) finishRound(true);
  }, [model, finishRound]);

  const clear = useCallback(() => {
    strokes.current = [];
    setHasInk(false);
    setGuesses([]);
    paint();
  }, [paint]);

  const startRound = useCallback(
    (round: number, results: RoundResult[]) => {
      clear();
      setGame({ status: 'playing', round, word: words.current[round], startedAt: Date.now(), results });
    },
    [clear],
  );

  const startGame = () => {
    if (!model) return;
    words.current = pickWords(model.gameWords, ROUNDS);
    startRound(0, []);
  };

  // The round clock, and the pause after each round.
  useEffect(() => {
    if (game.status === 'playing') {
      const timer = window.setInterval(() => {
        setNow(Date.now());
        if (Date.now() - game.startedAt >= ROUND_SECONDS * 1000) finishRound(false);
      }, 100);
      return () => window.clearInterval(timer);
    }
    if (game.status === 'between') {
      const timer = window.setTimeout(() => {
        if (game.round + 1 < ROUNDS) startRound(game.round + 1, game.results);
        else setGame({ status: 'over', results: game.results });
      }, 1800);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [game, finishRound, startRound]);

  const pointFrom = (event: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    // Only the pause between rounds blocks drawing; after the game it is free drawing again.
    if (game.status === 'between') return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    strokes.current.push([pointFrom(event)]);
    setHasInk(true);
    paint();
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    strokes.current[strokes.current.length - 1].push(pointFrom(event));
    paint();
    if (performance.now() - lastGuessAt.current > GUESS_EVERY_MS) {
      lastGuessAt.current = performance.now();
      guess();
    }
  };

  const onPointerUp = () => {
    if (!drawing.current) return;
    drawing.current = false;
    guess();
  };

  const undo = () => {
    strokes.current.pop();
    setHasInk(strokes.current.length > 0);
    paint();
    guess();
  };

  const secondsLeft =
    game.status === 'playing' ? Math.max(0, ROUND_SECONDS - (now - game.startedAt) / 1000) : ROUND_SECONDS;
  const guessed = game.status === 'over' ? game.results.filter((result) => result.seconds !== null).length : 0;

  let headline: string;
  if (game.status === 'playing') headline = `Draw: ${game.word} (${game.round + 1}/${ROUNDS})`;
  else if (game.status === 'between') {
    const last = game.results[game.results.length - 1];
    if (last.seconds !== null) headline = `Got it: ${game.word}! (${last.seconds.toFixed(1)} s)`;
    else headline = last.skipped ? `Skipped: ${game.word}.` : `Time's up. It was ${game.word}.`;
  } else if (game.status === 'over') headline = `I guessed ${guessed} of ${ROUNDS}.`;
  else headline = `Draw anything, or start a game: ${ROUNDS} words, ${ROUND_SECONDS} s each.`;

  return (
    <Box sx={{ p: { xs: 1, md: 2.5 }, borderRadius: '18px', background: 'linear-gradient(160deg, #1e293b, #0f172a)' }}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2.5} alignItems="stretch">
        <Box sx={{ flex: { md: '0 1 460px' }, minWidth: 0 }}>
          <Box sx={{ ...surface, p: 1.5, mb: 1.5 }}>
            <Typography variant="h6" component="p" sx={{ color: '#f8fafc', fontWeight: 600, fontSize: { xs: '1rem', md: '1.25rem' } }}>
              {headline}
            </Typography>
            {game.status === 'playing' && (
              <LinearProgress
                variant="determinate"
                value={(100 * secondsLeft) / ROUND_SECONDS}
                sx={{ mt: 1, height: 6, borderRadius: 3 }}
                color={secondsLeft < 5 ? 'warning' : 'primary'}
              />
            )}
          </Box>
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            aria-label="Drawing area"
            style={{
              width: '100%',
              aspectRatio: '1 / 1',
              display: 'block',
              borderRadius: 14,
              touchAction: 'none',
              cursor: 'crosshair',
            }}
          />
          <canvas ref={rasterCanvas} hidden />
          <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
            {(game.status === 'idle' || game.status === 'over') && (
              <Button variant="contained" onClick={startGame} disabled={!model}>
                {game.status === 'over' ? 'Play again' : 'Start a game'}
              </Button>
            )}
            {game.status === 'playing' && (
              <Button variant="outlined" onClick={() => finishRound(false, true)}>
                Skip
              </Button>
            )}
            <Button variant="outlined" onClick={undo} disabled={!hasInk}>
              Undo
            </Button>
            <Button variant="outlined" onClick={clear} disabled={!hasInk}>
              Clear
            </Button>
          </Stack>
        </Box>

        <Stack spacing={1.5} sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ ...surface, p: 2 }}>
            <Typography variant="overline" sx={{ color: '#5eead4', letterSpacing: '0.14em' }}>
              What the model sees
            </Typography>
            {loadError && <Typography>The model could not load. Try reloading the page.</Typography>}
            {!model && !loadError && <LinearProgress sx={{ my: 2 }} />}
            {model && guesses.length === 0 && (
              <Typography sx={{ color: 'rgba(226,232,240,0.72)' }}>Nothing yet: start drawing.</Typography>
            )}
            <Stack spacing={1.25} sx={{ mt: 1 }}>
              {guesses.map((item, index) => (
                <Box key={item.label}>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography sx={{ fontWeight: index === 0 ? 700 : 400, color: index === 0 ? '#f8fafc' : undefined }}>
                      {item.label}
                    </Typography>
                    <Typography sx={{ color: 'rgba(226,232,240,0.72)' }}>
                      {Math.round(item.probability * 100)}%
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={item.probability * 100}
                    sx={{ height: 6, borderRadius: 3, opacity: index === 0 ? 1 : 0.6 }}
                  />
                </Box>
              ))}
            </Stack>
            {inferenceMs !== null && (
              <Typography variant="caption" sx={{ display: 'block', mt: 1.5, color: 'rgba(226,232,240,0.5)' }}>
                Last guess took {inferenceMs.toFixed(1)} ms in your browser.
              </Typography>
            )}
          </Box>

          {game.status === 'over' && (
            <Box sx={{ ...surface, p: 2 }}>
              {game.results.map((result) => (
                <Stack key={result.word} direction="row" justifyContent="space-between">
                  <Typography>{result.word}</Typography>
                  <Typography sx={{ color: result.seconds !== null ? '#5eead4' : '#fca5a5' }}>
                    {result.seconds !== null ? `${result.seconds.toFixed(1)} s` : result.skipped ? 'skipped' : 'missed'}
                  </Typography>
                </Stack>
              ))}
            </Box>
          )}

          <Typography variant="caption" sx={{ color: 'rgba(226,232,240,0.5)' }}>
            {model ? `${model.categories.length} things it knows. ` : ''}
            Trained on the Quick, Draw! dataset by Google (CC BY 4.0).
          </Typography>
        </Stack>
      </Stack>
    </Box>
  );
}
