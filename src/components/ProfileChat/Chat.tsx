import { useEffect, useRef, useState } from "react";
import Paper from '@mui/material/Paper';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import { makeStyles } from '@mui/styles';
import BlurGate from '../BlurGate';
import { TextInput } from "./TextInput";
import { BotMessage, UserMessage } from "./Message";
import { Message } from './chatUtils';
import { profile, systemPrompt } from './profile';
import type { ChatTurn, WorkerRequest, WorkerResponse } from './llm.worker';
import chatBackground from "./../../assets/aiChatBackground.webp";

type ModelState =
  | { status: 'idle' }
  | { status: 'loading'; loaded: number; total: number }
  | { status: 'ready' }
  | { status: 'failed'; noWebGpu: boolean };

const questionSamples = [
  "Who is Martín?",
  "Where does he work and what does he do?",
  "What was his thesis about?",
  "Which databases has he used?",
  "How old is he?",
  "What sports does he practice?",
  "¿Qué idiomas habla?",
];

/** Used only if the model cannot load: returns the profile line that shares the most words with the question. */
const keywordFallback = (question: string) => {
  const words = question.toLowerCase().match(/\p{L}{3,}/gu) ?? [];
  const lines = profile.split('\n');
  let best = lines[0];
  let bestScore = 0;
  for (const line of lines) {
    const lower = line.toLowerCase();
    const score = words.filter((word) => lower.includes(word)).length;
    if (score > bestScore) {
      best = line;
      bestScore = score;
    }
  }
  return best.replace(/^\s*-\s*/, '');
};

const toTurns = (messages: Message[]): ChatTurn[] => [
  { role: 'system', content: systemPrompt },
  // Only the last few exchanges: a 350M model does better with a short context.
  ...messages.slice(1).slice(-6).map((message): ChatTurn => ({
    role: message.type === 'bot' ? 'assistant' : 'user',
    content: message.text,
  })),
];

const useStyles = makeStyles(() => ({
    paper: {
      width: "100%",
      minHeight: "44rem",
      maxWidth: "none",
      display: "flex",
      alignItems: "stretch",
      flexDirection: "column",
      position: "relative",
      background:"rgba(226, 232, 240, 0.94)",
      borderRadius: "18px",
    },
    container: {
      overflowY: "hidden",
      justifyContent:"flex-start",
      alignItems:"stretch",
      flexDirection: "column",
      gap:"1rem",
      width: "100%",
      minHeight: "56rem",
      display: "flex",
      background:"grey",
      padding:"1rem",
      boxSizing: "border-box",
      backgroundImage: `url(${chatBackground})`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      borderRadius:"18px",
    },
    messagesBody: {
      width: "calc(100% - 2rem)",
      margin: "1rem",
      overflowY: "auto",
      minHeight: "34rem",
      maxHeight: "34rem",
      flex: 1,
      background:"rgba(15, 23, 42, 0.78)",
      borderRadius: "14px",
      padding: "0.75rem 0",
      boxSizing: "border-box",
    },
    helperText: {
      color: "#e2e8f0",
      fontSize: "0.95rem",
      lineHeight: 1.5,
      background: "rgba(15, 23, 42, 0.62)",
      borderRadius: "14px",
      padding: "0.9rem 1rem",
    },
  }));

const formatMb = (bytes: number) => `${Math.round(bytes / 1e6)} MB`;

export default function Chat() {
  const classes = useStyles();
  const [messages, setMessages] = useState<Message[]>([
    { type: "bot", text: "Hi! Ask me anything about Martín's background, work or interests." },
  ]);
  const [model, setModel] = useState<ModelState>({ status: 'idle' });
  const [busy, setBusy] = useState(false);
  const worker = useRef<Worker | null>(null);
  const messagesBox = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const instance = new Worker(new URL('./llm.worker.ts', import.meta.url), { type: 'module' });
    instance.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const response = event.data;
      switch (response.type) {
        case 'progress':
          setModel({ status: 'loading', loaded: response.loaded, total: response.total });
          break;
        case 'ready':
          setModel({ status: 'ready' });
          break;
        case 'token':
          setMessages((previous) => {
            const last = previous[previous.length - 1];
            return [...previous.slice(0, -1), { ...last, text: last.text + response.text }];
          });
          break;
        case 'done':
          // An answer cut by the token limit ends mid-sentence: keep it up to the last full one.
          setMessages((previous) => {
            const last = previous[previous.length - 1];
            const text = last.text.trim();
            const cut = Math.max(text.lastIndexOf('. '), text.lastIndexOf('.\n'));
            if (/[.!?)]$/.test(text) || cut < 0) return previous;
            return [...previous.slice(0, -1), { ...last, text: text.slice(0, cut + 1) }];
          });
          setBusy(false);
          break;
        case 'error':
          console.error('Profile assistant:', response.message);
          setBusy(false);
          setModel((current) =>
            current.status === 'ready' ? current : { status: 'failed', noWebGpu: !!response.noWebGpu });
          break;
      }
    };
    worker.current = instance;
    return () => instance.terminate();
  }, []);

  useEffect(() => {
    // Scroll only the message box: scrollIntoView also moved the whole page on every token.
    const box = messagesBox.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages]);

  const loadModel = () => {
    setModel({ status: 'loading', loaded: 0, total: 0 });
    worker.current?.postMessage({ type: 'load' } satisfies WorkerRequest);
  };

  const onSubmit = (text: string) => {
    if (busy) return;
    if (model.status === 'failed') {
      setMessages((previous) => [
        ...previous,
        { type: "user", text },
        { type: "bot", text: keywordFallback(text) },
      ]);
      return;
    }
    if (model.status !== 'ready') return;

    const withQuestion: Message[] = [...messages, { type: "user", text }];
    setMessages([...withQuestion, { type: "bot", text: "" }]);
    setBusy(true);
    worker.current?.postMessage({ type: 'generate', messages: toTurns(withQuestion) } satisfies WorkerRequest);
  };

  const canAsk = model.status === 'ready' || model.status === 'failed';

  const downloading = model.status === 'loading' && model.total > 0 && model.loaded < model.total;

  const overlay = model.status === 'loading' ? (
    <>
      {downloading
        ? `Downloading the model: ${formatMb(model.loaded)} of ${formatMb(model.total)}`
        : 'Starting the model...'}
      <LinearProgress
        sx={{ mt: 1.5 }}
        variant={downloading ? 'determinate' : 'indeterminate'}
        value={downloading ? (100 * model.loaded) / model.total : 0}
      />
    </>
  ) : (
    <>
      The assistant is LFM2.5 350M, a small language model that runs inside your browser on
      WebGPU. The first time it downloads about 260 MB from Hugging Face; after that it is
      cached. Nothing you type leaves this page.
      <Stack direction="row" justifyContent="center" sx={{ mt: 2 }}>
        <Button variant="contained" onClick={loadModel}>Load the model</Button>
      </Stack>
    </>
  );

  return (
    <BlurGate active={model.status === 'idle' || model.status === 'loading'} overlay={overlay}>
      <div className={classes.container}>
        {model.status === 'failed' && (
          <div className={classes.helperText}>
            {model.noWebGpu
              ? 'This browser has no WebGPU (try a recent Chrome, Edge or Safari), so answers are just the closest line of the profile.'
              : 'The model could not load here, so answers are just the closest line of the profile.'}
          </div>
        )}
        <Paper className={classes.paper}>
          <Paper id="style-1" ref={messagesBox} className={classes.messagesBody}>
            {messages.map((msg, index) =>
              msg.type === 'bot' ?
              <BotMessage message={msg.text || '...'} key={index} /> :
              <UserMessage message={msg.text} key={index} />)}
          </Paper>
          <TextInput handleSubmit={onSubmit} disabled={!canAsk || busy} />
        </Paper>
        <Stack
          width="100%"
          spacing={2}
          sx={{
            maxHeight: '90%',
            overflowY: 'auto',
            scrollbarWidth: "none",
            opacity: canAsk && !busy ? 1 : 0.6,
          }}
        >
          {questionSamples.map((question) =>
            <div style={{ cursor: canAsk && !busy ? "pointer" : "default" }} key={question}>
              <UserMessage message={question} onClick={() => onSubmit(question)} />
            </div>
          )}
        </Stack>
      </div>
    </BlurGate>
  );
}
