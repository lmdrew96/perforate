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

export const print = (job: PrintJob): Promise<string> => {
  const known = printed.get(job.key);
  if (known) return known;
  const promise = new Promise<string>((resolve, reject) => {
    queue.push({ job, resolve, reject });
    pump();
  });
  // A failed print isn't remembered, so the next look tries again.
  promise.catch(() => printed.delete(job.key));
  printed.set(job.key, promise);
  return promise;
};
