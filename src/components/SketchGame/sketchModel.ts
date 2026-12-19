/**
 * Inference for the sketch classifier trained by training/sketch/train.py.
 *
 * The network is small (three 3x3 conv layers and two dense ones, about 8M
 * multiply-adds), so it runs in plain TypeScript in a few milliseconds: no
 * ML runtime to download. Batch norm is already folded into the convolutions.
 * Layouts follow PyTorch: activations are channel-first (CHW), conv weights
 * [out, in, 3, 3], dense weights [out, in].
 */

type Tensor = { data: Float32Array; shape: number[] };

export interface SketchModel {
  categories: string[];
  /** The categories it recognizes best, which make fair game words. */
  gameWords: string[];
  /** 784 values in [0, 1], white ink on black, row by row. Returns probabilities. */
  predict: (input: Float32Array) => Float32Array;
}

interface Manifest {
  categories: string[];
  gameWords?: string[];
  tensors: { name: string; shape: number[]; offset: number }[];
}

const halfToFloat = (bits: number) => {
  const sign = bits & 0x8000 ? -1 : 1;
  const exponent = (bits >> 10) & 0x1f;
  const fraction = bits & 0x3ff;
  if (exponent === 0) return sign * 2 ** -14 * (fraction / 1024);
  if (exponent === 0x1f) return fraction ? NaN : sign * Infinity;
  return sign * 2 ** (exponent - 15) * (1 + fraction / 1024);
};

/** 3x3 convolution with padding 1, then ReLU and 2x2 max pooling. */
const convReluPool = (input: Float32Array, channels: number, size: number, weight: Tensor, bias: Tensor) => {
  const outChannels = weight.shape[0];
  const area = size * size;
  const conv = new Float32Array(outChannels * area);
  const w = weight.data;
  for (let o = 0; o < outChannels; o++) {
    const out = conv.subarray(o * area, (o + 1) * area);
    out.fill(bias.data[o]);
    for (let c = 0; c < channels; c++) {
      const plane = input.subarray(c * area, (c + 1) * area);
      for (let ky = 0; ky < 3; ky++) {
        for (let kx = 0; kx < 3; kx++) {
          const k = w[((o * channels + c) * 3 + ky) * 3 + kx];
          if (k === 0) continue;
          const dy = ky - 1;
          const dx = kx - 1;
          const yStart = Math.max(0, -dy);
          const yEnd = Math.min(size, size - dy);
          const xStart = Math.max(0, -dx);
          const xEnd = Math.min(size, size - dx);
          for (let y = yStart; y < yEnd; y++) {
            const row = y * size;
            const source = (y + dy) * size + dx;
            for (let x = xStart; x < xEnd; x++) out[row + x] += k * plane[source + x];
          }
        }
      }
    }
  }

  const half = Math.floor(size / 2);
  const pooled = new Float32Array(outChannels * half * half);
  for (let o = 0; o < outChannels; o++) {
    for (let y = 0; y < half; y++) {
      for (let x = 0; x < half; x++) {
        const base = o * area + 2 * y * size + 2 * x;
        const best = Math.max(conv[base], conv[base + 1], conv[base + size], conv[base + size + 1]);
        pooled[(o * half + y) * half + x] = best > 0 ? best : 0; // ReLU commutes with max
      }
    }
  }
  return pooled;
};

const dense = (input: Float32Array, weight: Tensor, bias: Tensor, relu: boolean) => {
  const [outputs, inputs] = weight.shape;
  const result = new Float32Array(outputs);
  for (let o = 0; o < outputs; o++) {
    let sum = bias.data[o];
    const row = o * inputs;
    for (let i = 0; i < inputs; i++) sum += weight.data[row + i] * input[i];
    result[o] = relu && sum < 0 ? 0 : sum;
  }
  return result;
};

export const softmax = (logits: Float32Array) => {
  const max = logits.reduce((a, b) => Math.max(a, b), -Infinity);
  const exps = logits.map((value) => Math.exp(value - max));
  const total = exps.reduce((a, b) => a + b, 0);
  return exps.map((value) => value / total);
};

/** The forward pass up to the logits; exported for the test against PyTorch. */
export const forward = (tensors: Record<string, Tensor>, input: Float32Array) => {
  let x = convReluPool(input, 1, 28, tensors['c1.w'], tensors['c1.b']);
  x = convReluPool(x, 32, 14, tensors['c2.w'], tensors['c2.b']);
  x = convReluPool(x, 64, 7, tensors['c3.w'], tensors['c3.b']);
  x = dense(x, tensors['fc1.w'], tensors['fc1.b'], true);
  return dense(x, tensors['fc2.w'], tensors['fc2.b'], false);
};

export const decodeTensors = (manifest: Manifest, buffer: ArrayBuffer) => {
  const halves = new Uint16Array(buffer);
  const tensors: Record<string, Tensor> = {};
  for (const { name, shape, offset } of manifest.tensors) {
    const length = shape.reduce((a, b) => a * b, 1);
    const data = new Float32Array(length);
    for (let i = 0; i < length; i++) data[i] = halfToFloat(halves[offset + i]);
    tensors[name] = { data, shape };
  }
  return tensors;
};

export async function loadSketchModel(baseUrl: string): Promise<SketchModel> {
  const [manifest, buffer] = await Promise.all([
    fetch(`${baseUrl}model.json`).then((response) => {
      if (!response.ok) throw new Error(`model.json: ${response.status}`);
      return response.json() as Promise<Manifest>;
    }),
    fetch(`${baseUrl}model.bin`).then((response) => {
      if (!response.ok) throw new Error(`model.bin: ${response.status}`);
      return response.arrayBuffer();
    }),
  ]);
  const tensors = decodeTensors(manifest, buffer);
  return {
    categories: manifest.categories,
    gameWords: manifest.gameWords ?? manifest.categories,
    predict: (input) => softmax(forward(tensors, input)),
  };
}
