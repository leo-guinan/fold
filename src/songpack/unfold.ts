/** Unfolding (experimental): from an isolated recording of ONE melodic line back to notes.
 *
 * This is evidence, not recovery. Every note it returns is marked `inferred`, with a confidence measured from
 * the sound, and where something is sounding that it can't put a pitch to it returns a gap instead of a guess.
 * It does not separate mixed audio, hear words, or find chords, and it needs to be told the tempo.
 *
 * Measured against the fixture's own score (test/songpack.test.mjs): a plucked line comes back almost whole;
 * a choir tone, whose detuned voices fade against each other, comes back in pieces. */

import { GRID, playings, type Gap, type Note, type PackDoc } from './schema.js';

export interface UnfoldOptions { sampleRate: number; bpm: number; /** Seconds before beat 0. */ lead: number; beats: number; range?: [number, number]; /** Below this, a stretch becomes a gap. */ minConfidence?: number }
export interface Unfolded { notes: Note[]; gaps: Gap[]; method: string; /** Cents the recording sits from A440, on average. */ tuning: number }

/** Pitch of one window by YIN: the frequency and how periodic it is (1 = perfectly). */
function yin(x: Float32Array, o: number, sr: number, lo: number, hi: number, W: number): [number, number] {
  const t0 = Math.floor(sr / hi), t1 = Math.min(W - 1, Math.ceil(sr / lo)), d = new Float32Array(t1 + 2); let run = 0, best = -1, bv = 1;
  for (let t = 1; t <= t1 + 1; t++) { let s = 0; for (let i = 0; i < W; i++) { const e = x[o + i] - x[o + i + t]; s += e * e; } run += s; d[t] = run ? s * t / run : 1; }
  for (let t = Math.max(2, t0); t <= t1; t++) { if (d[t] < .12 && d[t] <= d[t + 1]) { best = t; bv = d[t]; break; } if (d[t] < bv) { bv = d[t]; best = t; } }
  if (best < 2) return [0, 0];
  const a = d[best - 1], b = d[best], c = d[best + 1], q = a - 2 * b + c, f = best + (q ? .5 * (a - c) / q : 0); return [sr / f, 1 - bv];
}

export function unfold(audio: Float32Array, o: UnfoldOptions): Unfolded {
  const [lo, hi] = o.range ?? [36, 88], dec = Math.max(1, Math.round(o.sampleRate / 12000)), sr = o.sampleRate / dec, n = Math.floor(audio.length / dec), x = new Float32Array(n), minC = o.minConfidence ?? .6;
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < dec; j++) s += audio[i * dec + j]; x[i] = s / dec; }
  const beat = 60 / o.bpm, W = Math.round(sr * .045), hop = Math.round(sr * .01), maxLag = Math.ceil(sr / hzOf(lo - 1)) + 2, F: { t: number; e: number; m: number; c: number }[] = []; let top = 0;
  for (let i = 0; i + W + maxLag < n; i += hop) { let e = 0; for (let j = 0; j < W; j++) e += x[i + j] ** 2; e = Math.sqrt(e / W); top = Math.max(top, e); F.push({ t: (i + W / 2) / sr, e, m: 0, c: 0 }); }
  F.forEach((f, k) => { if (f.e > top * .05) { const [p, c] = yin(x, k * hop, sr, hzOf(lo - 1), hzOf(hi + 1), W); f.c = c; f.m = p ? 69 + 12 * Math.log2(p / 440) : 0; } });
  // frame by frame: the pitch that holds (median of five), then runs of one pitch, split where a new attack comes in
  const LATE = .02, dt = hop / sr, raw = F.map(f => (f.e > top * .1 ? (f.c >= .8 ? Math.round(f.m) : -1) : 0)); // 0 silence, −1 unclear
  const held = raw.map((_, i) => { const w = raw.slice(Math.max(0, i - 2), i + 3).sort((a, b) => a - b); return w[w.length >> 1]; });
  const rise = F.map((f, i) => i > 3 && f.e > 1.35 * Math.min(F[i - 2].e, F[i - 3].e, F[i - 4].e) && f.e > top * .15);
  const runs: { a: number; b: number; m: number }[] = []; const least = .07;
  for (let i = 0; i < held.length;) {
    let j = i + 1; while (j < held.length && held[j] === held[i] && !(held[i] > 0 && (j - i) * dt > .1 && rise[j] && !rise[j - 1])) j++;
    runs.push({ a: i, b: j, m: held[i] }); i = j;
  }
  const kept = runs.filter(r => r.m !== 0 && (r.b - r.a) * dt >= least), snap = (t: number) => Math.max(0, Math.min(o.beats, Math.round((t - o.lead) / beat / GRID) * GRID)), notes: Note[] = [], gaps: Gap[] = [], cents: number[] = []; let k = 0;
  kept.forEach((r, q) => {
    const at = snap(F[r.a].t - LATE), next = kept[q + 1], end = Math.max(at + GRID, Math.min(next ? snap(F[next.a].t - LATE) : o.beats, snap(F[r.b - 1].t + .03))); if (at >= o.beats) return;
    const fr = F.slice(r.a, r.b), on = fr.filter(f => Math.round(f.m) === r.m), off = Math.abs((F[r.a].t - LATE - o.lead) / beat / GRID - at / GRID); // how far the attack was from the step it was put on
    const c = r.m > 0 ? on.reduce((s, f) => s + f.c, 0) / fr.length * (1 - .5 * Math.min(1, off * 2)) : 0;
    const clash = notes.at(-1); if (clash && clash.at + clash.dur > at) clash.dur = Math.max(0, at - clash.at);
    if (r.m < lo || r.m > hi || c < minC) gaps.push({ at, dur: end - at, reason: r.m > 0 ? 'a pitch is heard here, but not surely enough to write down' : 'something sounds here, but its pitch is unclear' });
    else { for (const f of on) cents.push((f.m - r.m) * 100); notes.push({ id: `u${++k}`, at, dur: end - at, pitch: r.m, origin: { status: 'inferred', method: 'unfold@1', confidence: Math.round(c * 100) / 100 } }); }
  });
  for (let i = notes.length - 1; i >= 0; i--) if (notes[i].dur < GRID) notes.splice(i, 1);
  return { notes, gaps, method: 'unfold@1 (single-line pitch tracking)', tuning: cents.length ? Math.round(cents.reduce((a, b) => a + b, 0) / cents.length) : 0 };
}
/** Lay song-long notes and gaps onto a pack's phrases. A phrase that is played twice takes its first playing; a
 * note that runs past the end of its phrase is cut there, because a phrase has to be able to stand on its own. */
export function byPhrase(d: PackDoc, u: Pick<Unfolded, 'notes' | 'gaps'>): { notes: Record<string, Note[]>; gaps: Record<string, Gap[]> } {
  const notes: Record<string, Note[]> = {}, gaps: Record<string, Gap[]> = {};
  for (const p of playings(d)) {
    if (notes[p.phrase]) continue; const fit = <T extends { at: number; dur: number }>(x: T[]) => x.filter(n => n.at >= p.beat && n.at < p.beat + p.beats).map(n => ({ ...n, at: n.at - p.beat, dur: Math.min(n.dur, p.beat + p.beats - n.at) }));
    notes[p.phrase] = fit(u.notes); gaps[p.phrase] = fit(u.gaps);
  }
  return { notes, gaps };
}
const hzOf = (m: number) => 440 * 2 ** ((m - 69) / 12);
