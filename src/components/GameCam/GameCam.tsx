import { useEffect, useRef, useState } from 'react';
import '@mediapipe/face_mesh';
import '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-webgl';
import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import * as faceLandmarksDetection from '@tensorflow-models/face-landmarks-detection';
import './GameCam.css';
import {
  GameSetup,
  GameScore,
  GameState,
  Point,
  Food,
  checkCollision,
  distance,
  drawFood,
} from './gameCamUtils';

const fallbackCapturedImage =
  'https://i0.wp.com/learn.onemonth.com/wp-content/uploads/2017/08/1-10.png?fit=845%2C503&ssl=1';
const junkFoodList = ['\u{1F354}', '\u{1F355}', '\u{1F35F}'];

const gameVelocity = 200;
const foodWidth = 50;
const gameTime = 40000;
/**
 * A new object every time. There used to be one shared constant that every
 * round mutated, so a "reset" handed back the same object: the food still
 * falling at the end of a round reappeared in the next one, and the first
 * round's photo was never replaced.
 */
const newGameState = (showLandMarks = false): GameState => ({
  healthyFood: [],
  junkFood: [],
  showLandMarks,
  time: -1,
  capturedImage: '',
});
const initialGameScore = {
  junkEaten: 0,
  healthyEaten: 0,
  junkOnFloor: 0,
  healthyOnFloor: 0,
};

function getWebcamErrorMessage(error: unknown) {
  const err = error as Error;
  if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
    return 'Camera access was denied. Please allow webcam permissions in your browser to use this demo.';
  }

  if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
    return 'No camera was found on this device.';
  }

  if (err?.message === 'WEBCAM_UNSUPPORTED') {
    return 'This browser does not support webcam access.';
  }

  return 'The webcam could not be started. Please check your browser permissions and device settings.';
}

function randomIntFromInterval(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1) + min);
}

const GameCamComponent = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [setup, setGameSetup] = useState<GameSetup>('notStarted');
  const [gameScore, setGameScore] = useState<GameScore>(initialGameScore);
  const [isMouthOpen, setIsMouthOpen] = useState(false);
  const [setupErrorMessage, setSetupErrorMessage] = useState('');
  // Mirrors of values the game loop keeps in `gameState` (a ref, which does
  // not re-render), for the parts of the screen that show them.
  const [showLandMarks, setShowLandMarks] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const gameState = useRef<GameState>(newGameState());
  const detector = useRef<faceLandmarksDetection.FaceLandmarksDetector | null>(null);

  const addRandomJunkFood = () => {
    const canvas = canvasRef.current as HTMLCanvasElement;
    const rndX = randomIntFromInterval(10, canvas.width - 10);
    const rndY = randomIntFromInterval(0, 10);
    gameState.current.junkFood.push({
      x: rndX,
      y: rndY,
      char: junkFoodList[randomIntFromInterval(0, junkFoodList.length - 1)],
    });
  };

  const startGame = () => {
    if (gameState.current.time === -1) {
      setGameScore(initialGameScore);
      setGameOver(false);
      gameState.current = { ...newGameState(gameState.current.showLandMarks), time: 0 };
    }
  };

  const drawAndUpdateFoods = (
    lipRight: Point,
    lipLeft: Point,
    lipTop: Point,
    lipBottom: Point,
    mouthOpen: boolean,
  ) => {
    const canvas = canvasRef.current as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    if (!context) return;

    gameState.current.junkFood.forEach((food: Food) => {
      drawFood(food, foodWidth, context, gameState.current.showLandMarks);
    });

    const filteredJunkFood = gameState.current.junkFood.filter((food: Food) => {
      const collidesWithLips = checkCollision(
        { xymin: { x: lipRight.x, y: lipTop.y }, xymax: { x: lipLeft.x, y: lipBottom.y } },
        { xymin: { x: food.x, y: food.y - foodWidth }, xymax: { x: food.x + foodWidth, y: food.y } },
      );

      const eatingFood = collidesWithLips && mouthOpen;
      const foodOutOfBounds = food.y + 5 > canvas.height;

      if (foodOutOfBounds) {
        setGameScore((prevState: GameScore) => ({
          ...prevState,
          junkOnFloor: prevState.junkOnFloor + 1,
        }));
        return false;
      }

      if (eatingFood) {
        const video = videoRef.current;
        if (!gameState.current.capturedImage && video && 3 * gameState.current.time > gameTime / gameVelocity) {
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageDataURL = canvas.toDataURL('image/png');
          gameState.current.capturedImage = imageDataURL;
        }

        setGameScore((prevState: GameScore) => ({
          ...prevState,
          junkEaten: prevState.junkEaten + 1,
        }));
        return false;
      }

      return true;
    });

    gameState.current.junkFood = filteredJunkFood;
    gameState.current.healthyFood = gameState.current.healthyFood.filter(
      (food: Food) => food.y + 10 < canvas.height,
    );
  };

  const gameLoop = () => {
    const canvas = canvasRef.current as HTMLCanvasElement;
    const canvasContext = canvas?.getContext('2d');

    if (gameState.current.time === -1) return; // no round in progress

    if (gameState.current.time > gameTime / gameVelocity) {
      // Round over: clear the board, keep the photo for the end card and
      // leave the score on screen (it used to be zeroed right here, so the
      // final score was never seen). startGame resets both.
      canvasContext?.clearRect(0, 0, canvas.width, canvas.height);
      gameState.current = {
        ...newGameState(gameState.current.showLandMarks),
        capturedImage: gameState.current.capturedImage,
      };
      setGameOver(true);
      return;
    }

    gameState.current.time++;

    if (gameState.current.time % (2000 / gameVelocity) === 0) {
      addRandomJunkFood();
    }

    const video = videoRef.current;
    if (detector.current && video) {
      detector.current.estimateFaces(video).then((result) => {
        canvasContext?.clearRect(0, 0, canvas.width, canvas.height);

        if (result[0]) {
          const faceBox = result[0].box;
          const lipTop = result[0].keypoints[0];
          const lipBottom = result[0].keypoints[17];
          const lipRight = result[0].keypoints[61];
          const lipLeft = result[0].keypoints[409];
          const faceWidth = faceBox.width;

          if (gameState.current.showLandMarks && canvasContext) {
            canvasContext.strokeStyle = 'blue';
            canvasContext.lineWidth = 2;
            canvasContext.beginPath();
            canvasContext.rect(faceBox.xMin, faceBox.yMin, faceBox.width, faceBox.height);
            canvasContext.stroke();

            canvasContext.beginPath();
            canvasContext.arc(lipTop.x, lipTop.y, 3, 0, 2 * Math.PI);
            canvasContext.fill();

            canvasContext.arc(lipBottom.x, lipBottom.y, 3, 0, 2 * Math.PI);
            canvasContext.fill();

            canvasContext.beginPath();
            canvasContext.arc(lipRight.x, lipRight.y, 3, 0, 2 * Math.PI);
            canvasContext.fill();

            canvasContext.beginPath();
            canvasContext.arc(lipLeft.x, lipLeft.y, 3, 0, 2 * Math.PI);
            canvasContext.fill();

            canvasContext.beginPath();
            canvasContext.globalAlpha = 0.5;
            canvasContext.fillStyle = '#FF0000';
            canvasContext.lineTo(lipTop.x, lipTop.y);
            canvasContext.lineTo(lipRight.x, lipRight.y);
            canvasContext.lineTo(lipBottom.x, lipBottom.y);
            canvasContext.lineTo(lipLeft.x, lipLeft.y);
            canvasContext.fill();
            canvasContext.globalAlpha = 1;
          }

          const horizontalLine = distance(lipRight, lipLeft);
          const verticalLine = distance(lipTop, lipBottom);
          const xyRatio = verticalLine / horizontalLine;
          const mouthFaceRatio = horizontalLine / faceWidth;
          const mouthOpen = xyRatio > 0.45 && mouthFaceRatio > 0.34;

          setIsMouthOpen(mouthOpen);
          drawAndUpdateFoods(lipRight, lipLeft, lipTop, lipBottom, mouthOpen);
        } else {
          const nullPoint = { x: 0, y: 0 };
          drawAndUpdateFoods(nullPoint, nullPoint, nullPoint, nullPoint, false);
        }
      });
    }
  };

  // The interval calls the latest gameLoop rather than the first render's.
  const gameLoopRef = useRef(gameLoop);
  useEffect(() => {
    gameLoopRef.current = gameLoop;
  });

  useEffect(() => {
    // Set when this effect is cleaned up. Setup is async, so anything it
    // finishes afterwards (camera stream, detector, loop) is released here
    // instead of left running: under StrictMode that used to mean two game
    // loops, and the game ran at double speed.
    let cancelled = false;
    let mediaStream: MediaStream | null = null;
    let interval: ReturnType<typeof setInterval> | undefined;

    const setupWebcam = async () => {
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (cancelled) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play().catch((error: unknown) => {
              console.log('Error playing video:', error);
            });
          };
        }
        const model = faceLandmarksDetection.SupportedModels.MediaPipeFaceMesh;
        const detectorConfig: faceLandmarksDetection.MediaPipeFaceMeshTfjsModelConfig = {
          runtime: 'tfjs',
          refineLandmarks: true,
        };

        const det = await faceLandmarksDetection.createDetector(model, detectorConfig);
        if (cancelled) {
          det.dispose();
          return;
        }
        detector.current = det;

        setSetupErrorMessage('');
        setGameSetup('setUpDone');

        interval = setInterval(() => gameLoopRef.current(), gameVelocity);
      } catch (error) {
        if (cancelled) return;
        console.log('Error seting up webcam and model:', error);
        setSetupErrorMessage(getWebcamErrorMessage(error));
        setGameSetup('error');
      }
    };

    setGameSetup('settingUp');
    setupWebcam();

    return () => {
      cancelled = true;
      mediaStream?.getTracks().forEach((track) => track.stop());
      clearInterval(interval);
      detector.current?.dispose();
      detector.current = null;
    };
  }, []);

  return (
    <div className="game-container">
      <h2>Picky eater game</h2>
      <div className="display-container">
        {setup === 'settingUp' && (
          <>
            <Box sx={{ width: '100%' }}>
              <LinearProgress />
            </Box>
            <p>Loading model</p>
          </>
        )}
        {setup === 'error' && <p>{setupErrorMessage || 'Error loading webcam and model'}</p>}
        {setup !== 'error' && (
          <>
            <div className="camera-container">
              <video ref={videoRef} width="640" height="480" className="video" />
              <canvas ref={canvasRef} width="640" height="480" className="canvas" />
            </div>
            <h2>{isMouthOpen ? '\u{1F62E}' : '\u{1F610}'}</h2>
          </>
        )}
      </div>
      {setup !== 'error' && (
        <>
          <p>
            Score: {gameScore.junkEaten} junk food eaten, {gameScore.junkOnFloor} fell on the floor
          </p>
          <div>
            <button onClick={startGame}>Play</button>
            <button
              onClick={() => {
                const next = !gameState.current.showLandMarks;
                gameState.current.showLandMarks = next;
                setShowLandMarks(next);
              }}
            >
              {showLandMarks ? 'Hide LandMarks' : 'Show LandMarks'}
            </button>
          </div>
        </>
      )}

      {gameOver && gameState.current.capturedImage && (
        <div className="fixed-center">
          <div className="photograph">
            <img
              src={gameState.current.capturedImage || fallbackCapturedImage}
              alt="Captured image"
            />
            <b>Seems like you had fun!</b>
          </div>
        </div>
      )}
    </div>
  );
};

export default GameCamComponent;
