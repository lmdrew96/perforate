// Perforate's server: a small JSON API under /api. Everything else is static files.
import { listSeries } from './loomseed';

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  LOOMSEED: D1Database;
}

const json = (data: unknown, status = 200, cache = 'no-store'): Response =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': cache } });

const api = async (req: Request, env: Env, path: string): Promise<Response> => {
  if (path === '/api/series' && req.method === 'GET') {
    // Short cache: a recipe saved in LoomSeed shows up as a series within a minute.
    return json({ series: await listSeries(env.LOOMSEED) }, 200, 'public, max-age=60');
  }
  return json({ error: 'Not found' }, 404);
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env, url.pathname);
    } catch (err) {
      console.error('API error', url.pathname, err);
      return json({ error: 'Something went wrong at the counter. Try again in a moment.' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
