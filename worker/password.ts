/**
 * Copied from Kenning (src/lib/auth/password.ts); Perforate stores one hash per player in players.password_hash.
 *
 * Password hashing for Kenning's single user, ported from Kindling's lib/auth.ts.
 *
 * PBKDF2-SHA256 through Web Crypto, so it runs the same on Workers, in Node 20+
 * and in the browser. No Node-only libraries.
 *
 * The stored form is one string, kept in the KENNING_PASSWORD_HASH secret:
 *
 *   pbkdf2-sha256.<iterations>.<salt, base64url>.<hash, base64url>
 *
 * Dots rather than $ as separators: base64url never contains a dot, while $
 * gets expanded by .env loaders and would silently mangle the secret.
 *
 * Generate it with `npm run hash-password` (scripts/hash-password.mjs).
 *
 * This file imports nothing on purpose: the hash script and the tests load it
 * directly with Node.
 */

// Workers refuses native PBKDF2 above 100k iterations ("iteration counts above
// 100000 are not supported"), which is why Kindling settled on 100k too.
export const PBKDF2_ITERATIONS = 100_000;
const SCHEME = "pbkdf2-sha256";
const SALT_BYTES = 16;
const KEY_BYTES = 32;

export const MIN_PASSWORD_LENGTH = 12;

export interface ParsedHash {
  iterations: number;
  salt: Uint8Array;
  hash: Uint8Array;
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" },
    keyMaterial,
    KEY_BYTES * 8,
  );
  return new Uint8Array(bits);
}

/** Makes a fresh KENNING_PASSWORD_HASH value. */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derive(password, salt, PBKDF2_ITERATIONS);
  return [SCHEME, PBKDF2_ITERATIONS, toBase64Url(salt), toBase64Url(hash)].join(".");
}

/** Returns null when the string isn't a hash this module wrote. */
export function parseHash(stored: string): ParsedHash | null {
  const parts = stored.trim().split(".");
  if (parts.length !== 4 || parts[0] !== SCHEME) return null;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > PBKDF2_ITERATIONS) return null;
  try {
    const salt = fromBase64Url(parts[2]);
    const hash = fromBase64Url(parts[3]);
    if (salt.length < 8 || hash.length !== KEY_BYTES) return null;
    return { iterations, salt, hash };
  } catch {
    return null;
  }
}

/** Constant-time over equal lengths, so a wrong guess can't be timed byte by byte. */
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parseHash(stored);
  if (!parsed) return false;
  // Iterations come from the stored string, not the constant, so raising the
  // cost later never locks out an older hash.
  const candidate = await derive(password, parsed.salt, parsed.iterations);
  return timingSafeEqual(candidate, parsed.hash);
}

/**
 * Compares two secrets in constant time: both are hashed first, so a wrong
 * guess takes the same time whatever its length or content.
 */
export async function secretsMatch(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256Hex(given), sha256Hex(expected)]);
  const encode = (hex: string) => new TextEncoder().encode(hex);
  return timingSafeEqual(encode(a), encode(b));
}

/** SHA-256 as hex. Session ids and IPs are stored hashed, never raw. */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** 32 random bytes as base64url: the session id that goes in the cookie. */
export function randomToken(bytes = 32): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}
