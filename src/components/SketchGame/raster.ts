/**
 * Turns the visitor's strokes into the 28x28 bitmap the model was trained on,
 * the way the Quick, Draw! bitmaps were made: align the drawing to the top
 * left, scale it so its longer side is 255, center it in a 256 square with
 * padding, and draw it white on black with round 16-unit lines.
 */

export type Point = [number, number];
export type Stroke = Point[];

const SIDE = 28;
const ORIGINAL_SIDE = 256;
const LINE_DIAMETER = 16;
const PADDING = 16;

export function rasterize(strokes: Stroke[], canvas: HTMLCanvasElement | OffscreenCanvas): Float32Array | null {
  const points = strokes.flat();
  if (points.length === 0) return null;

  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const extent = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY);
  const scale = extent > 0 ? 255 / extent : 1;
  const scaled = strokes.map((stroke) => stroke.map(([x, y]): Point => [(x - minX) * scale, (y - minY) * scale]));
  const maxX = Math.max(...scaled.flat().map(([x]) => x));
  const maxY = Math.max(...scaled.flat().map(([, y]) => y));

  canvas.width = SIDE;
  canvas.height = SIDE;
  const context = canvas.getContext('2d', { willReadFrequently: true }) as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!context) return null;

  context.fillStyle = '#000';
  context.fillRect(0, 0, SIDE, SIDE);
  const totalPadding = PADDING * 2 + LINE_DIAMETER;
  const unit = SIDE / (ORIGINAL_SIDE + totalPadding);
  context.setTransform(unit, 0, 0, unit, 0, 0);
  context.translate(totalPadding / 2 + (ORIGINAL_SIDE - maxX) / 2, totalPadding / 2 + (ORIGINAL_SIDE - maxY) / 2);
  context.strokeStyle = '#fff';
  context.fillStyle = '#fff';
  context.lineWidth = LINE_DIAMETER;
  context.lineCap = 'round';
  context.lineJoin = 'round';

  for (const stroke of scaled) {
    if (stroke.length === 1) {
      // A tap: a dot as wide as the line.
      context.beginPath();
      context.arc(stroke[0][0], stroke[0][1], LINE_DIAMETER / 2, 0, Math.PI * 2);
      context.fill();
      continue;
    }
    context.beginPath();
    context.moveTo(stroke[0][0], stroke[0][1]);
    for (const [x, y] of stroke.slice(1)) context.lineTo(x, y);
    context.stroke();
  }

  const pixels = context.getImageData(0, 0, SIDE, SIDE).data;
  const input = new Float32Array(SIDE * SIDE);
  for (let i = 0; i < input.length; i++) input[i] = pixels[i * 4] / 255;
  return input;
}
