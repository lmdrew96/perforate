/// <reference lib="webworker" />
// Prints one stamp off the main thread: grows the pattern with LoomSeed's technique,
// colours it, adds the misprint's ink faults if needed, and hands back a PNG.
import { BY_ID } from './techniques';
import { colorize } from './techniques/shared';
import type { PrintJob } from './catalogue';

export type PrintReply = { key: string; ok: true; png: Blob } | { key: string; ok: false; error: string };

// A misprint's ink faults, the same every time: the red plate slipped right and up,
// and a dry roller left a pale stripe across the middle.
const misprintInk = (px: Uint8ClampedArray, W: number, H: number): void => {
  const dx = Math.max(2, Math.round(W * 0.03));
  const dy = Math.max(1, Math.round(H * 0.025));
  const red = new Uint8ClampedArray(W * H);
  for (let i = 0; i < W * H; i++) red[i] = px[i * 4];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const sx = x - dx, sy = y + dy;
      px[(y * W + x) * 4] = sx >= 0 && sy < H ? red[sy * W + sx] : 255;
    }
  }
  const top = Math.round(H * 0.42), bottom = Math.round(H * 0.5);
  for (let y = top; y < bottom; y++) {
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) px[o + c] = px[o + c] + (255 - px[o + c]) * 0.45;
    }
  }
};

self.onmessage = async (e: MessageEvent<PrintJob>) => {
  const job = e.data;
  const reply = (r: PrintReply): void => (self as unknown as DedicatedWorkerGlobalScope).postMessage(r);
  try {
    const { field } = BY_ID[job.board].generate(job.P, job.W, job.H, job.seed);
    const px = colorize(field, job.W, job.H, job.colors, job.dither);
    if (job.misprint) misprintInk(px, job.W, job.H);
    const canvas = new OffscreenCanvas(job.W, job.H);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No 2D canvas in this worker');
    ctx.putImageData(new ImageData(px, job.W, job.H), 0, 0);
    reply({ key: job.key, ok: true, png: await canvas.convertToBlob({ type: 'image/png' }) });
  } catch (err) {
    reply({ key: job.key, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
