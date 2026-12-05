// Copied verbatim from LoomSeed (src/lib/shared.ts) so stamps grow exactly as the recipes did there.
// Shared helpers: palettes, seeded randomness, noise, and the colorizer.
// Ported from the Procgen Technique Lab.
export const PALETTES: Record<string, string[]> = {
  'Aegean Rush': ['#8FF2BE', '#6BBBAC', '#4E8A91', '#2E558B', '#2B2874', '#071F27'],
  'Basil Wash': ['#F8A45D', '#D19C33', '#9D8728', '#566B19', '#0B4119'],
  'Teal Drift': ['#26121B', '#6B1A34', '#CE3737', '#FB6734', '#265C56'],
  'Sapphire Spark': ['#B5C0B4', '#8087A1', '#8A6865', '#636859', '#3E4968'],
  'Faded Denim': ['#95B6CB', '#7792B5', '#4B3453', '#646A8C'],
  'Viridian Harvest': ['#B38A42', '#2D6880', '#983A26', '#651B23', '#0B2A27'],
  'Indigo Dusk': ['#C0C99D', '#9298BC', '#7B5270', '#4A4B38', '#2E2B4B']
};
export const mulberry32 = (a: number) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const hexRgb = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const lumOf = (h: string) => { const c = hexRgb(h); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const darkToLight = (list: string[]) => list.slice().sort((a, b) => lumOf(a) - lumOf(b));
export const HEX_OK = /^#[0-9a-fA-F]{6}$/;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// Turns a field of values (0..1, or -1 for empty) into pixels.
// Slot 1 is the background; higher values climb through the later slots.
export function colorize(field: Float32Array, W: number, H: number, hexes: string[], dither: boolean) {
  const cols = hexes.map(hexRgb), n = cols.length, img = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let v = field[i], c: [number, number, number];
    if (!(v > 0)) c = cols[0];
    else {
      const f = Math.min(1, v) * (n - 1); let lo = Math.floor(f); const fr = f - lo;
      if (dither) { if (fr > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) lo++; } else if (fr >= 0.5) lo++;
      c = cols[Math.min(n - 1, lo)];
    }
    const o = i * 4; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; img[o + 3] = 255;
  }
  return img;
}
// Seeded gradient noise, about -1..1.
export function makeNoise(rng: () => number) {
  const perm: number[] = []; for (let i = 0; i < 256; i++) perm.push(i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  const p = new Uint8Array(512); for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const G: [number, number][] = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const dot = (h: number, dx: number, dy: number) => { const g = G[h & 7]; return g[0] * dx + g[1] * dy; };
  return (x: number, y: number) => {
    const fx = Math.floor(x), fy = Math.floor(y), X = fx & 255, Y = fy & 255, xf = x - fx, yf = y - fy, u = fade(xf), v = fade(yf);
    const aa = p[p[X] + Y], ab = p[p[X] + Y + 1], ba = p[p[X + 1] + Y], bb = p[p[X + 1] + Y + 1];
    const x1 = dot(aa, xf, yf) + u * (dot(ba, xf - 1, yf) - dot(aa, xf, yf));
    const x2 = dot(ab, xf, yf - 1) + u * (dot(bb, xf - 1, yf - 1) - dot(ab, xf, yf - 1));
    return (x1 + v * (x2 - x1)) * 1.2;
  };
}
export const fbm = (noise: (x: number, y: number) => number, x: number, y: number, oct: number) => { let s = 0, a = 1, f = 1, t = 0; for (let i = 0; i < oct; i++) { s += a * noise(x * f + i * 17.3, y * f - i * 9.1); t += a; a *= 0.5; f *= 2; } return s / t; };

// Reads a pasted list of hex colors, like Color Factory's
// "#C4DBF0, #91A3DE, #8668D0". Commas, semicolons, spaces and new lines all
// separate colors; the # is optional; 3-digit hex is widened (#abc -> #AABBCC)
// and 8-digit hex drops its alpha. Anything else comes back in `skipped`.
export function parseHexList(text: string): { colors: string[]; skipped: string[] } {
  const colors: string[] = [], skipped: string[] = [];
  for (const raw of text.split(/[\s,;|]+/)) {
    const tok = raw.replace(/^["'([]+|["')\]]+$/g, '');
    if (!tok) continue;
    const h = tok.replace(/^(#|0x)/i, '');
    if (!/^[0-9a-f]+$/i.test(h) || ![3, 6, 8].includes(h.length)) { skipped.push(tok); continue; }
    const six = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
    colors.push('#' + six.toUpperCase());
  }
  return { colors, skipped };
}
