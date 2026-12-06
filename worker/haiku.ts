// A haiku by Haiku: a short poem for the series on display at the counter, written by Claude Haiku
// from the series' name and how it looks (its technique, colours and symmetry). Written once per
// series the first time it's needed, then saved in series_haiku, so it never changes.
import Anthropic from '@anthropic-ai/sdk';
import { KIND, type Series } from '../shared/series';

const MODEL = 'claude-haiku-5-5';

const SYSTEM = `You write one haiku for a postage stamp in a small stamp-collecting game. Each stamp is generative art.
Write about the stamp's name and what the art looks like, as a stamp collector might admire it.
Rules:
- Exactly three lines, about 5, 7 and 5 syllables.
- Plain words. No title, no quotation marks, no hashtags, no emoji.
- Never write colour codes, numbers or the technique's technical name; describe colours in ordinary words.
- Reply with the three lines and nothing else.`;

// Everything the poem may draw on, in words: the name, the technique as a kind, the inks, symmetry.
const describe = (s: Series): string => {
  const lines = [
    `Stamp name: ${s.name}`,
    `Kind of art: ${KIND[s.board]}`,
    `Ink colours (hex, describe them in words): ${s.colors.join(", ")}`,
  ];
  if (typeof s.params.symmetry === 'string' && s.params.symmetry !== 'none') lines.push(`Symmetry: ${s.params.symmetry}`);
  if (s.params.dither) lines.push('Printed with a fine dot texture');
  return lines.join('\n');
};

// Keeps a clean three-line poem: drops blank lines, wrapping quotes and a title line if one slipped
// in, and takes the last three lines. Anything that still doesn't look like a haiku is a failed write.
const clean = (text: string): string | null => {
  const lines = text.split('\n').map((l) => l.trim().replace(/^["'“”*_]+|["'“”*_]+$/g, '').trim()).filter(Boolean);
  const poem = lines.slice(-3);
  if (poem.length !== 3 || poem.some((l) => l.length > 70)) return null;
  return poem.join('\n');
};

const write = async (apiKey: string, s: Series): Promise<string | null> => {
  const client = new Anthropic({ apiKey });
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 200,
    system: SYSTEM,
    messages: [{ role: 'user', content: describe(s) }],
  });
  if (res.stop_reason === 'refusal') { console.warn('Haiku declined to write for', s.id); return null; }
  const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  const poem = clean(text);
  if (!poem) console.warn('Haiku reply was not a three-line poem for', s.id, JSON.stringify(text));
  return poem;
};

/** The series' saved haiku, writing and saving one first if it has none. Null when none could be written. */
export const haikuFor = async (db: D1Database, apiKey: string | undefined, s: Series): Promise<string | null> => {
  const saved = await db.prepare('SELECT haiku FROM series_haiku WHERE recipe_id = ?1').bind(s.id).first<{ haiku: string }>();
  if (saved) return saved.haiku;
  if (!apiKey) { console.warn('No ANTHROPIC_API_KEY secret set, so no haiku for', s.id); return null; }
  let haiku: string | null = null;
  try {
    haiku = await write(apiKey, s);
  } catch (err) {
    console.error('Could not write a haiku for', s.id, err);
    return null;
  }
  if (!haiku) return null;
  // OR IGNORE: if two visitors asked at once, the first poem saved is the one everyone keeps.
  await db.prepare('INSERT OR IGNORE INTO series_haiku (recipe_id, haiku, created_at) VALUES (?1, ?2, ?3)')
    .bind(s.id, haiku, new Date().toISOString()).run();
  const kept = await db.prepare('SELECT haiku FROM series_haiku WHERE recipe_id = ?1').bind(s.id).first<{ haiku: string }>();
  return kept?.haiku ?? haiku;
};
