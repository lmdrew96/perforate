// Perforate's server: a small JSON API under /api. Everything else is static files.
import { dealSort, filePack, finishSort, importGuestAlbum, openPack, readAlbum, tradeIn } from './album';
import { AuthError, clearCookie, createSession, currentPlayer, sessionCookie, signIn, signOut, signUp, type Player } from './auth';
import { haikuFor } from './haiku';
import { activeIds, listSeries } from './loomseed';

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  LOOMSEED: D1Database;
  ANTHROPIC_API_KEY?: string;   // secret: lets the counter write a haiku for the stamp on display
}

const MAX_BODY = 60_000;   // room for a full guest album moving over at sign-up

const json = (data: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  });

const readJson = async (req: Request): Promise<Record<string, unknown>> => {
  if (!(req.headers.get('Content-Type') || '').includes('application/json')) throw new AuthError('Send JSON.', 415);
  const text = await req.text();
  if (text.length > MAX_BODY) throw new AuthError('That request was too big.', 413);
  try {
    const v = JSON.parse(text);
    if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>;
  } catch { /* fall through */ }
  throw new AuthError("That request didn't look right.", 400);
};

// Writes must come from Perforate's own pages, so another site can't post on a player's behalf.
const sameOrigin = (req: Request, url: URL): boolean => {
  const origin = req.headers.get('Origin');
  return !origin || origin === url.origin;
};

const signedIn = async (req: Request, env: Env, player: Player, status = 200): Promise<Response> =>
  json({ player: { username: player.username }, album: await readAlbum(env.DB, player.id) }, status);

const api = async (req: Request, env: Env, url: URL): Promise<Response> => {
  const path = url.pathname, method = req.method;

  if (path === '/api/series' && method === 'GET') {
    // Short cache: a recipe saved in LoomSeed shows up as a series within a minute.
    return json({ series: await listSeries(env.LOOMSEED, env.DB) }, 200, { 'Cache-Control': 'public, max-age=60' });
  }

  // The haiku for a series on display. Only real, active series get one, and each is written once.
  const haikuPath = path.match(/^\/api\/haiku\/([^/]+)$/);
  if (haikuPath && method === 'GET') {
    const id = decodeURIComponent(haikuPath[1]);
    const s = (await listSeries(env.LOOMSEED, env.DB)).find((x) => x.id === id && !x.retired);
    if (!s) return json({ error: 'No such series.' }, 404);
    const haiku = await haikuFor(env.DB, env.ANTHROPIC_API_KEY, s);
    // A saved poem never changes, so it can be cached; a missing one is tried again next visit.
    return json({ haiku }, 200, haiku ? { 'Cache-Control': 'public, max-age=86400' } : {});
  }

  if (method === 'POST' && !sameOrigin(req, url)) return json({ error: 'Not allowed from another site.' }, 403);

  if (path === '/api/me' && method === 'GET') {
    const player = await currentPlayer(req, env.DB);
    return player ? signedIn(req, env, player) : json({ player: null });
  }
  if (path === '/api/signup' && method === 'POST') {
    const body = await readJson(req);
    const player = await signUp(env.DB, body);
    // Signing up keeps the guest's album: their stamps and packs move into the new account.
    if (body.guestAlbum) await importGuestAlbum(env.DB, player.id, body.guestAlbum, (await listSeries(env.LOOMSEED, env.DB)).map((s) => s.id));
    const token = await createSession(env.DB, player.id);
    const res = await signedIn(req, env, player, 201);
    res.headers.append('Set-Cookie', sessionCookie(token));
    return res;
  }
  if (path === '/api/signin' && method === 'POST') {
    const player = await signIn(req, env.DB, await readJson(req));
    const token = await createSession(env.DB, player.id);
    const res = await signedIn(req, env, player);
    res.headers.append('Set-Cookie', sessionCookie(token));
    return res;
  }
  if (path === '/api/signout' && method === 'POST') {
    await signOut(req, env.DB);
    return json({ player: null }, 200, { 'Set-Cookie': clearCookie() });
  }

  // Everything below is the signed-in player's own album.
  const player = await currentPlayer(req, env.DB);
  if (!player) return json({ error: 'Sign in first.' }, 401);

  if (path === '/api/packs/open' && method === 'POST') {
    const ids = activeIds(await listSeries(env.LOOMSEED, env.DB));
    if (ids.length === 0) return json({ error: 'There are no stamp series yet.' }, 409);
    if (await openPack(env.DB, player.id, ids)) return signedIn(req, env, player);
    const album = await readAlbum(env.DB, player.id);
    return json({ error: album.opening ? 'Finish the pack you’re holding first.' : 'No packs on hand.' }, 409);
  }
  if (path === '/api/packs/file' && method === 'POST') {
    const bonuses = await filePack(env.DB, player.id);
    return json({ player: { username: player.username }, album: await readAlbum(env.DB, player.id), bonuses });
  }

  if (path === '/api/trade' && method === 'POST') {
    if (!(await tradeIn(env.DB, player.id, (await readJson(req)).picks))) return json({ error: 'Pick 3 spares you still have.' }, 409);
    return signedIn(req, env, player);
  }
  if (path === '/api/sort/deal' && method === 'POST') {
    const ids = activeIds(await listSeries(env.LOOMSEED, env.DB));
    if (ids.length < 2) return json({ error: 'There aren’t enough stamp series to sort yet.' }, 409);
    const kind = (await readJson(req)).kind === 'lookalike' ? 'lookalike' : 'series';
    const round = await dealSort(env.DB, player.id, ids, kind);
    if (!round) return json({ error: 'Win 3 rounds to unlock lookalikes.' }, 403);
    return json({ round });
  }
  if (path === '/api/sort/finish' && method === 'POST') {
    const result = await finishSort(env.DB, player.id, (await readJson(req)).answers);
    if (!result) return json({ error: 'That round is already finished. Open a new mail sack.' }, 409);
    return json({ ...result, player: { username: player.username }, album: await readAlbum(env.DB, player.id) });
  }

  return json({ error: 'Not found' }, 404);
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env, url);
    } catch (err) {
      if (err instanceof AuthError) return json({ error: err.message }, err.status);
      console.error('API error', url.pathname, err);
      return json({ error: 'Something went wrong at the counter. Try again in a moment.' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
