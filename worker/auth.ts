// Accounts: username + password sign-up and sign-in, sessions, and sign-out.
// The Kenning/Kindling pattern: an opaque random token in an HttpOnly cookie, and a
// sessions row keyed by the token's SHA-256, so a database leak hands out no live cookies.
import { passwordProblem, usernameProblem } from '../shared/player';
import { hashPassword, randomToken, sha256Hex, verifyPassword } from './password';

const COOKIE = 'perf_session';
const SESSION_DAYS = 90;
const MAX_FAILURES = 5;          // wrong passwords from one IP...
const WINDOW_MINUTES = 15;       // ...within this window lock that IP out until the oldest ages out
const FAILURE_DELAY_MS = 1000;   // every wrong password also waits a second

export interface Player { id: string; username: string }

export class AuthError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

const readCookie = (req: Request): string | undefined => {
  for (const part of (req.headers.get('Cookie') || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return undefined;
};

export const sessionCookie = (token: string): string =>
  `${COOKIE}=${token}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
export const clearCookie = (): string => `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

/** Cloudflare sets cf-connecting-ip to the real client; "local" covers dev. */
const clientIp = (req: Request): string => req.headers.get('cf-connecting-ip') || 'local';

export const createSession = async (db: D1Database, playerId: string): Promise<string> => {
  const token = randomToken();
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 864e5);
  await db.batch([
    db.prepare('INSERT INTO sessions (token_hash, player_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)')
      .bind(await sha256Hex(token), playerId, now.toISOString(), expires.toISOString()),
    db.prepare('DELETE FROM sessions WHERE expires_at < ?1').bind(now.toISOString()),
  ]);
  return token;
};

/** The signed-in player for this request, or null. */
export const currentPlayer = async (req: Request, db: D1Database): Promise<Player | null> => {
  const token = readCookie(req);
  if (!token) return null;
  return db
    .prepare('SELECT p.id, p.username FROM sessions s JOIN players p ON p.id = s.player_id WHERE s.token_hash = ?1 AND s.expires_at > ?2')
    .bind(await sha256Hex(token), new Date().toISOString())
    .first<Player>();
};

export const signOut = async (req: Request, db: D1Database): Promise<void> => {
  const token = readCookie(req);
  if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(await sha256Hex(token)).run();
};

const lockedForMinutes = async (db: D1Database, ipHash: string): Promise<number> => {
  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
  const row = await db
    .prepare('SELECT count(*) AS n, min(failed_at) AS oldest FROM sign_in_failures WHERE ip_hash = ?1 AND failed_at > ?2')
    .bind(ipHash, since)
    .first<{ n: number; oldest: string | null }>();
  if (!row || row.n < MAX_FAILURES || !row.oldest) return 0;
  const unlocksAt = new Date(row.oldest).getTime() + WINDOW_MINUTES * 60_000;
  return Math.max(1, Math.ceil((unlocksAt - Date.now()) / 60_000));
};

const recordFailure = async (db: D1Database, ipHash: string): Promise<void> => {
  await db.batch([
    db.prepare('INSERT INTO sign_in_failures (ip_hash, failed_at) VALUES (?1, ?2)').bind(ipHash, new Date().toISOString()),
    db.prepare('DELETE FROM sign_in_failures WHERE failed_at < ?1').bind(new Date(Date.now() - 864e5).toISOString()),
  ]);
};

// A real hash of a throwaway password, so an unknown username takes as long as a wrong password.
let decoyHash: Promise<string> | null = null;
const decoy = (): Promise<string> => (decoyHash ??= hashPassword(randomToken()));

const credentials = (body: Record<string, unknown>): { username: string; password: string } => {
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  return { username, password };
};

/** Makes a new player and returns them. */
export const signUp = async (db: D1Database, body: Record<string, unknown>): Promise<Player> => {
  const { username, password } = credentials(body);
  const problem = usernameProblem(username) ?? passwordProblem(password);
  if (problem) throw new AuthError(problem, 400);
  const id = crypto.randomUUID();
  try {
    await db
      .prepare('INSERT INTO players (id, username, password_hash, created_at) VALUES (?1, ?2, ?3, ?4)')
      .bind(id, username, await hashPassword(password), new Date().toISOString())
      .run();
  } catch (err) {
    if (String(err).includes('UNIQUE')) throw new AuthError('That username is taken. Try another.', 409);
    throw err;
  }
  return { id, username };
};

export const signIn = async (req: Request, db: D1Database, body: Record<string, unknown>): Promise<Player> => {
  const { username, password } = credentials(body);
  const ipHash = await sha256Hex(clientIp(req));
  const locked = await lockedForMinutes(db, ipHash);
  if (locked) throw new AuthError(`Too many wrong passwords. Try again in ${locked} minute${locked === 1 ? '' : 's'}.`, 429);

  const row = username
    ? await db.prepare('SELECT id, username, password_hash FROM players WHERE username = ?1').bind(username).first<Player & { password_hash: string }>()
    : null;
  const ok = await verifyPassword(password, row ? row.password_hash : await decoy());
  if (!row || !ok) {
    await recordFailure(db, ipHash);
    await new Promise((r) => setTimeout(r, FAILURE_DELAY_MS));
    throw new AuthError("That username and password don't match.", 401);
  }
  await db.prepare('DELETE FROM sign_in_failures WHERE ip_hash = ?1').bind(ipHash).run();
  return { id: row.id, username: row.username };
};
