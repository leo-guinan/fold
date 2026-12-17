/** A suggested harmony: for each note of the lead, the nearest chord tone under it that no other part is
 * singing. A rule, not an ear, so its notes are marked `inferred` until someone changes or keeps them. */
import { chordAt, chordTones, notesOf, type Note, type PackDoc } from './schema.js';

export function suggestHarmony(d: PackDoc, leadId: string, instrument: string): Record<string, Note[]> {
  const [lo, hi] = d.instruments[instrument].capabilities.range, out: Record<string, Note[]> = {}; let k = 0, prev: number | undefined;
  for (const ph of [...new Set(d.form)]) out[ph] = notesOf(d, leadId, ph).flatMap(n => {
    const c = chordAt(d.phrases[ph], n.at), tones = c && chordTones(c.symbol); if (!tones) return [];
    const taken = new Set(d.parts.flatMap(p => (d.instruments[p.instrument].capabilities.kind === 'kit' ? [] : notesOf(d, p.id, ph).filter(m => m.at <= n.at && m.at + m.dur > n.at).map(m => m.pitch))));
    const cand: number[] = []; for (let m = n.pitch - 1; m >= Math.max(lo, n.pitch - 19) && m <= hi; m--) if (tones.includes(((m % 12) + 12) % 12)) cand.push(m);
    // stay close to the note before (smooth lines), and prefer a pitch nobody has
    const cost = (m: number) => (taken.has(m) ? 5 : 0) + Math.abs(m - (prev ?? n.pitch - 10)); const pitch = cand.sort((a, b) => cost(a) - cost(b))[0]; if (pitch === undefined) return [];
    prev = pitch; return [{ id: `h${++k}`, at: n.at, dur: n.dur, pitch, ...(n.lyric ? { lyric: n.lyric } : {}), origin: { status: 'inferred' as const, method: 'nearest free chord tone under the lead' } }];
  });
  return out;
}
