// Hands print jobs to a small pool of workers and remembers every stamp printed this visit,
// so a stamp seen twice is only grown once. Results are PNG object URLs.
import type { PrintJob } from './catalogue';
import type { PrintReply } from './print.worker';

type Pending = { job: PrintJob; resolve: (url: string) => void; reject: (e: Error) => void };

const POOL_SIZE = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
const printed = new Map<string, Promise<string>>();
const queue: Pending[] = [];
const idle: Worker[] = [];
const busy = new Map<Worker, Pending>();
let made = 0;

const makeWorker = (): Worker => {
  const w = new Worker(new URL('./print.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (e: MessageEvent<PrintReply>) => {
    const p = busy.get(w);
    busy.delete(w);
    idle.push(w);
    if (p) {
      const r = e.data;
      if (r.ok) p.resolve(URL.createObjectURL(r.png));
      else p.reject(new Error(r.error));
    }
    pump();
  };
  w.onerror = (e) => {
    const p = busy.get(w);
    busy.delete(w);
    w.terminate();
    made -= 1;
    p?.reject(new Error(e.message || 'The stamp printer stopped'));
    pump();
  };
  return w;
};

const pump = (): void => {
  while (queue.length) {
    let w = idle.pop();
    if (!w && made < POOL_SIZE) { w = makeWorker(); made += 1; }
    if (!w) return;
    const p = queue.shift()!;
    busy.set(w, p);
    w.postMessage(p.job);
  }
};

// Prints are also kept on the device in Cache Storage, so a stamp grows once per device, not
// once per visit (reaction-diffusion takes ~2s a stamp). Bump PRINT_VERSION whenever the
// renderer's output changes (techniques, colouring, misprint ink): the old prints are cleared.
const PRINT_VERSION = 1;
const CACHE = `perforate-prints-v${PRINT_VERSION}`;
const canCache = typeof caches !== 'undefined';

if (canCache) {
  caches.keys().then(
    (names) => Promise.all(names.filter((n) => n.startsWith('perforate-prints-') && n !== CACHE).map((n) => caches.delete(n))),
    (err) => console.error('Could not tidy old stamp prints', err),
  );
}

// The cache entry's address: the job key plus a fingerprint of everything that shapes the art,
// so a recipe that somehow changed in LoomSeed would print fresh rather than show a stale stamp.
const cacheUrl = (job: PrintJob): string => {
  const shape = JSON.stringify([job.board, job.P, job.W, job.H, job.seed, job.colors, job.dither, job.misprint]);
  let h = 2166136261;
  for (let i = 0; i < shape.length; i++) h = Math.imul(h ^ shape.charCodeAt(i), 16777619);
  return `/__prints/${encodeURIComponent(job.key)}/${(h >>> 0).toString(36)}.png`;
};

const fromDevice = async (job: PrintJob): Promise<string | null> => {
  if (!canCache) return null;
  try {
    const hit = await (await caches.open(CACHE)).match(cacheUrl(job));
    return hit ? URL.createObjectURL(await hit.blob()) : null;
  } catch (err) {
    console.error('Could not read a kept stamp print', err);
    return null;
  }
};

const keepOnDevice = async (job: PrintJob, url: string): Promise<void> => {
  if (!canCache) return;
  try {
    const blob = await (await fetch(url)).blob();
    await (await caches.open(CACHE)).put(cacheUrl(job), new Response(blob, { headers: { 'Content-Type': 'image/png' } }));
  } catch (err) {
    console.error('Could not keep a stamp print on this device', err);
  }
};

const grow = (job: PrintJob): Promise<string> =>
  new Promise<string>((resolve, reject) => {
    queue.push({ job, resolve, reject });
    pump();
  });

export const print = (job: PrintJob): Promise<string> => {
  const known = printed.get(job.key);
  if (known) return known;
  const promise = fromDevice(job).then(async (kept) => {
    if (kept) return kept;
    const url = await grow(job);
    void keepOnDevice(job, url);
    return url;
  });
  // A failed print isn't remembered, so the next look tries again.
  promise.catch(() => printed.delete(job.key));
  printed.set(job.key, promise);
  return promise;
};
