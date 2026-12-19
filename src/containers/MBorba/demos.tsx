import type { ComponentType, ReactElement } from 'react';
import BrushIcon from '@mui/icons-material/Brush';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import SportsEsportsIcon from '@mui/icons-material/SportsEsports';
import VisibilityIcon from '@mui/icons-material/Visibility';
import type { DemoGate } from '../../components/DeferredRender';
import type { DemoSlug } from './demoSlugs';

export type DemoDefinition = {
  slug: DemoSlug;
  title: string;
  icon: ReactElement;
  summary: string;
  whyBuilt: string[];
  tech: string[];
  githubUrl: string;
  loadingLabel: string;
  gate?: DemoGate;
  minHeight: number;
  loader: () => Promise<{ default: ComponentType }>;
};

export const demos: DemoDefinition[] = [
  {
    slug: 'sketch',
    title: 'Sketch Guessing Game',
    icon: <BrushIcon fontSize="small" />,
    summary:
      'Draw something and a neural network I trained guesses what it is while you draw, out of 345 things. In game mode it gets a word, you get 20 seconds to make it guess.',
    whyBuilt: [
      'A small CNN trained in PyTorch on 1.7M doodles from the Quick, Draw! dataset, then exported to a 1 MB file of float16 weights.',
      'Inference is hand-written TypeScript (convolutions, pooling, dense layers): no ML runtime to download. A guess, bitmap included, takes about 20 ms on a laptop, so it runs while the pen moves.',
      'The strokes are turned into the same 28x28 bitmap the dataset uses (scaled, centered, same line width), which matters more for accuracy than the model itself.',
    ],
    tech: ['PyTorch', 'CNN', 'TypeScript', 'Canvas', 'React'],
    githubUrl: 'https://github.com/M-Borba/ReactCV/tree/main/src/components/SketchGame',
    loadingLabel: 'Loading sketch game...',
    minHeight: 560,
    loader: () => import('../../components/SketchGame/SketchGame'),
  },
  {
    slug: 'face-mesh',
    title: 'Face Mesh Interaction Demo',
    icon: <SportsEsportsIcon fontSize="small" />,
    summary:
      'Browser game driven by facial landmark detection. It turns computer vision primitives into a playful interaction that still feels product-aware.',
    whyBuilt: [
      'Built to prove that real-time browser inference can feel responsive enough for consumer-facing UX.',
      'Landmarks become game state, collision logic, and feedback loops without any server round-trip.',
      'It also makes webcam permissions, model warmup, and graceful degradation obvious to non-technical reviewers.',
      'Uses a TensorFlow.js face mesh model to detect key points on the face, including the corners of the mouth.',
      'By calculating a simple ratio between the distance of these points, it determines if the mouth is open or closed.',
    ],
    tech: ['TensorFlow.js', 'MediaPipe Face Mesh', 'Canvas', 'React'],
    githubUrl: 'https://github.com/M-Borba/ReactCV/tree/main/src/components/GameCam',
    loadingLabel: 'Loading face mesh demo...',
    gate: {
      note: 'Open your mouth to eat the food that falls. It needs your webcam and a face landmark model that runs in the browser; the video never leaves this page.',
      buttonLabel: 'Start the camera',
    },
    minHeight: 560,
    loader: () => import('../../components/GameCam/GameCam'),
  },
  {
    slug: 'chat',
    title: 'Profile Q&A Assistant',
    icon: <SmartToyIcon fontSize="small" />,
    summary:
      'A small language model running entirely in your browser that answers questions about my background. No server and no API key: the prompt and the answer never leave the page.',
    whyBuilt: [
      'Built to package my background into a conversational layer instead of relying only on static text.',
      'LFM2.5 350M runs on WebGPU in a Web Worker through Transformers.js, streaming tokens as they are generated. Without WebGPU it degrades to keyword answers.',
      'It only answers from a short profile embedded in the prompt and says so when it does not know, so the UX is intentionally scoped instead of pretending to be a general assistant.',
      'The download is opt-in (about 260 MB, cached afterwards), which keeps the CV itself light.',
    ],
    tech: ['Transformers.js', 'LFM2.5 350M', 'WebGPU', 'Web Worker', 'React'],
    githubUrl: 'https://github.com/M-Borba/ReactCV/tree/main/src/components/ProfileChat',
    loadingLabel: 'Loading profile assistant...',
    minHeight: 520,
    loader: () => import('../../components/ProfileChat/Chat'),
  },
  {
    slug: 'id-card',
    title: 'ID Card Detection and OCR Demo',
    icon: <VisibilityIcon fontSize="small" />,
    summary:
      'Webcam pipeline that finds the front of a Uruguayan ID card with a YOLOv8 model and reads its number with OCR, with a confidence threshold you can tune. Everything runs in the browser.',
    whyBuilt: [
      'Built as a direct bridge between thesis-style vision work and front-end product delivery.',
      'The goal was to show ML predictions in a UI that stakeholders can inspect, tune, and reason about.',
      'Detection and OCR are chained: once a card is found, the crop goes to Tesseract.js to read the ID number.',
      'It also makes reliability tradeoffs visible when webcam access or device performance becomes the limiting factor.',
    ],
    tech: ['TensorFlow.js', 'YOLOv8 GraphModel', 'Tesseract.js', 'WebGL', 'React'],
    githubUrl: 'https://github.com/M-Borba/ReactCV/tree/main/src/components/CICam',
    loadingLabel: 'Loading ID card detection demo...',
    gate: {
      note: 'Hold the front of a Uruguayan ID card up to your webcam. It downloads a 12 MB detection model and reads the number with OCR, all in the browser; the video never leaves this page.',
      buttonLabel: 'Start the camera',
    },
    minHeight: 520,
    loader: () => import('../../components/CICam/CIDetectionCam.tsx'),
  },
];
