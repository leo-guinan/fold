/** Clipping: lift some phrases out of a song as a pack of their own. It takes what they depend on (chords, parts,
 * instruments, the stretch of recording they were sung in) and says where they came from, so the clip can be
 * played, edited and folded into something else without the rest of the song. */
import { contentId } from './hash.js';
import { validate, type PackDoc } from './schema.js';

export function clip(d: PackDoc, phrases: string[], as: { id: string; title: string }): PackDoc {
  const keep = new Set(phrases), pick = <T>(o: Record<string, T> | undefined) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => keep.has(k)));
  const missing = phrases.filter(p => !d.phrases[p]); if (missing.length) throw new Error(`there is no phrase ${missing.join(', ')}`);
  const c: PackDoc = JSON.parse(JSON.stringify({ ...d, ...as, phrases: pick(d.phrases), form: d.form.filter(p => keep.has(p)), clippedFrom: { pack: d.id, doc: contentId(d), phrases } }));
  for (const p of d.parts) {
    c.notes[p.id] = pick(c.notes[p.id]); c.gaps[p.id] = pick(c.gaps[p.id]); const ids = new Set(Object.values(c.notes[p.id]).flat().map(n => n.id));
    if (c.words?.[p.id]) c.words[p.id] = pick(c.words[p.id]);
    c.performance[p.id] = Object.fromEntries(Object.entries(c.performance[p.id] ?? {}).filter(([k]) => ids.has(k)));
  }
  const bad = validate(c); if (bad.length) throw new Error('that clip would not stand on its own: ' + bad.join('; ')); return c;
}
/** Leave a part out of a document that is being put together (an edit would use PART.REMOVE). */
export function without(d: PackDoc, part: string): PackDoc { const c: PackDoc = JSON.parse(JSON.stringify(d)); c.parts = c.parts.filter(p => p.id !== part); for (const k of [c.notes, c.gaps, c.performance, c.words ?? {}]) delete k[part]; return c; }
