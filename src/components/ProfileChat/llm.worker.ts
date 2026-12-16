/// <reference lib="webworker" />
import {
  pipeline,
  TextStreamer,
  type ProgressInfo,
  type TextGenerationPipeline,
} from '@huggingface/transformers';

export const MODEL_ID = 'onnx-community/LFM2.5-350M-ONNX';

export type ChatTurn = { role: 'system' | 'user' | 'assistant'; content: string };

export type WorkerRequest =
  | { type: 'load' }
  | { type: 'generate'; messages: ChatTurn[] };

export type WorkerResponse =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'ready' }
  | { type: 'token'; text: string }
  | { type: 'done' }
  | { type: 'error'; message: string; noWebGpu?: boolean };

const post = (message: WorkerResponse) => self.postMessage(message);

let generator: Promise<TextGenerationPipeline> | null = null;

/**
 * WebGPU only: 4-bit weights with fp16 activations (~255 MB), or fp32 activations (~295 MB) on
 * adapters without fp16 shaders. The WASM backend cannot run this model's quantized embedding op
 * (GatherBlockQuantized), so without WebGPU the chat falls back to keyword answers.
 * Tested 2026-12: Qwen2.5 0.5B q4f16 produced garbage on WebGPU and its q8 took ~40 s per answer.
 */
const pickBackend = async () => {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu;
  const adapter = await gpu?.requestAdapter().catch(() => null);
  if (!adapter) throw new Error('WebGPU is not available');
  return { device: 'webgpu', dtype: adapter.features.has('shader-f16') ? 'q4f16' : 'q4' } as const;
};

const load = async () => {
  const backend = await pickBackend();
  const onProgress = (info: ProgressInfo) => {
    if (info.status === 'progress_total') post({ type: 'progress', loaded: info.loaded, total: info.total });
  };
  const pipe = (await pipeline('text-generation', MODEL_ID, {
    ...backend,
    progress_callback: onProgress,
  })) as TextGenerationPipeline;
  // One tiny run compiles the shaders, so the first real answer is not the slow one.
  await pipe([{ role: 'user', content: 'Hi' }], { max_new_tokens: 1 });
  post({ type: 'ready' });
  return pipe;
};

const generate = async (messages: ChatTurn[]) => {
  const pipe = await generator!;
  const streamer = new TextStreamer(pipe.tokenizer, {
    skip_prompt: true,
    skip_special_tokens: true,
    callback_function: (text: string) => post({ type: 'token', text }),
  });
  await pipe(messages, { max_new_tokens: 160, do_sample: false, streamer });
  post({ type: 'done' });
};

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type === 'load') {
    generator ??= load();
    generator.catch((error: unknown) => {
      generator = null;
      post({ type: 'error', message: String(error), noWebGpu: String(error).includes('WebGPU is not available') });
    });
  } else {
    generate(request.messages).catch((error: unknown) =>
      post({ type: 'error', message: String(error) }),
    );
  }
};
