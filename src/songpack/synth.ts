/** Renderers turn a performance into audio. A renderer is an adapter: the pack names it, the session looks it
 * up, and the document format knows nothing about how it works. A singing service plugs in here by declaring
 * `words: true` on its instruments and implementing `render`.
 *
 * `foldSynth` is the built-in one. It is deterministic: the same request always gives the same samples, with
 * no clock, no network and only seeded noise. Its choir follows the VOWEL of each syllable and nothing more.
 * It does not sing words, and its instruments say so. */

import { hz, type Instrument } from './schema.js';

/** One note as a performer gets it: seconds from the start of the phrase, not beats. */
export interface PlayedNote {
  t: number; d: number; pitch: number; vel: number;
  /** Present only when the instrument follows vowels / sings words. */
  vowel?: Vowel; lyric?: string;
  /** The pitch this note slides from, when the instrument slides. */
  from?: number;
}
export interface RenderRequest { notes: PlayedNote[]; instrument: Instrument; sampleRate: number; /** Samples before the phrase starts (for notes played early), and in total. */ pre: number; length: number }
export interface Renderer {
  id: string; version: string; describe: string;
  /** Same request, same samples? A renderer that can't promise this is cached but never called reproducible. */
  deterministic: boolean;
  /** How long a note rings after it ends, in seconds. Sizes the render and tells the mix how far an edit can reach. */
  tail(instrument: Instrument): number;
  /** 16-bit mono samples, `length` long. */
  render(req: RenderRequest): Int16Array | Promise<Int16Array>;
}

// ---------- vowels ----------

export type Vowel = 'ah' | 'a' | 'eh' | 'ih' | 'ee' | 'oh' | 'aw' | 'oo' | 'uh';
/** First three formants in Hz (after Peterson and Barney's averages). */
const FORMANTS: Record<Vowel, [number, number, number]> = {
  ah: [800, 1180, 2600], a: [760, 1750, 2500], eh: [600, 1850, 2550], ih: [430, 2050, 2650], ee: [300, 2350, 3050], oh: [480, 900, 2500], aw: [610, 920, 2550], oo: [330, 860, 2350], uh: [660, 1220, 2550],
};
const WORDS: Record<string, Vowel> = { the: 'uh', a: 'uh', and: 'a', is: 'ih', "it's": 'ih', what: 'uh', we: 'ee', have: 'a', love: 'uh', more: 'oh', than: 'a', nough: 'uh', 'e-': 'ih', there: 'eh', "there's": 'eh', to: 'oo', for: 'oh', all: 'aw', on: 'aw', song: 'aw', light: 'ah', night: 'ah', chair: 'eh', share: 'eh', leave: 'ee', you: 'oo', one: 'uh', some: 'uh', home: 'oh', doom: 'oo', i: 'ah', my: 'ah' };
/** The main vowel of a written syllable: a short list of known words, then spelling rules. A guess, and only ever used for tone colour. */
export function vowelOf(syllable: string | undefined): Vowel {
  const s = (syllable ?? '').toLowerCase().replace(/[^a-z'-]/g, ''); if (!s) return 'ah';
  const w = WORDS[s] ?? WORDS[s.replace(/-$/, '')]; if (w) return w;
  const rules: [RegExp, Vowel][] = [[/igh|y$|i[^aeiou]e$/, 'ah'], [/ee|ea|ie|e$(?<=^[^aeiou]*e)/, 'ee'], [/oo|ew|u[^aeiou]e$/, 'oo'], [/air|are|ai|ay|a[^aeiou]e$/, 'eh'], [/ow|oa|o[^aeiou]e$|or/, 'oh'], [/aw|au|ong|al/, 'aw'], [/a/, 'a'], [/e/, 'eh'], [/i/, 'ih'], [/o/, 'ah'], [/u/, 'uh']];
  return rules.find(([r]) => r.test(s))?.[1] ?? 'uh';
}

// ---------- the built-in synth ----------

const TABLE = 2048;
const tables = new Map<string, Float32Array>();
/** One cycle of a tone, with harmonics up to 9 kHz, shaped by a vowel or by the instrument's own list. */
function table(f0: number, p: any, vowel?: Vowel): Float32Array {
  const key = `${f0.toFixed(3)}|${vowel ?? ''}|${JSON.stringify(p.partials ?? null)}|${p.tilt ?? 1}`; const hit = tables.get(key); if (hit) return hit;
  const out = new Float32Array(TABLE), nh = Math.max(1, Math.min(60, Math.floor(9000 / f0))), F = vowel && FORMANTS[vowel]; let sum = 0;
  for (let h = 1; h <= nh; h++) {
    let a = p.partials ? (p.partials[h - 1] ?? 0) : 1 / h ** (p.tilt ?? 1);
    if (F) { const f = h * f0; a *= .05 + 1.0 * res(f, F[0], 110) + .55 * res(f, F[1], 140) + .28 * res(f, F[2], 200); }
    if (a < 1e-5) continue; sum += a * a;
    const ph = h * h * .7; for (let i = 0; i < TABLE; i++) out[i] += a * Math.sin(2 * Math.PI * h * i / TABLE + ph);
  }
  const g = .5 / Math.sqrt(sum || 1); for (let i = 0; i < TABLE; i++) out[i] *= g; // equal power whatever the vowel
  if (tables.size > 400) tables.clear(); tables.set(key, out); return out;
}
const res = (f: number, c: number, bw: number) => 1 / (1 + ((f - c) / bw) ** 2);
/** Seeded noise in −1..1 (mulberry32). */
function noise(seed: number): () => number { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2147483648 - 1; }; }

function voice(out: Float32Array, n: PlayedNote, p: any, sr: number, pre: number): void {
  const f0 = hz(n.pitch), T = table(f0, p, n.vowel), det: number[] = p.detune ?? [0], A = p.attack ?? .02, R = p.release ?? .08, D = p.decay ?? 0, SUS = p.sustain ?? 1;
  const i0 = pre + Math.round(n.t * sr), len = Math.round((n.d + R * 5) * sr), hold = n.d, vd = p.vibrato ?? 0, vr = p.vibratoRate ?? 5.2, breath = p.breath ?? 0;
  const g = (p.level ?? 1) * n.vel ** 1.4 / Math.sqrt(det.length), rnd = noise(n.pitch * 7919 + Math.round(n.d * 1000)); let lp = 0;
  const ph = det.map((_, k) => (k * .37) % 1 * TABLE), r = det.map(c => 2 ** (c / 1200)), glide = n.from !== undefined ? p.glide ?? 0 : 0, semis = n.from !== undefined ? n.from - n.pitch : 0;
  for (let i = 0; i < len; i++) {
    const j = i0 + i; if (j >= out.length) break; const t = i / sr;
    let e = t < A ? t / A : D ? SUS + (1 - SUS) * Math.exp(-(t - A) / D) : 1; if (t < A) e = e * e * (3 - 2 * e); if (t > hold) e *= Math.exp(-(t - hold) / R);
    const bend = glide && t < glide ? semis * (1 - t / glide) ** 2 : 0, vib = vd && t > .25 ? vd * Math.min(1, (t - .25) / .4) * Math.sin(2 * Math.PI * vr * t) : 0;
    const inc = f0 * TABLE / sr * (bend || vib ? 2 ** (bend / 12 + vib / 1200) : 1); let s = 0;
    for (let k = 0; k < ph.length; k++) { const x = ph[k], q = x | 0, f = x - q; s += T[q] + (T[(q + 1) & (TABLE - 1)] - T[q]) * f; ph[k] = (x + inc * r[k]) % TABLE; }
    if (breath) { lp += .25 * (rnd() - lp); s += lp * breath; }
    if (j >= 0) out[j] += s * e * g;
  }
}
function bell(out: Float32Array, n: PlayedNote, p: any, sr: number, pre: number): void {
  const f0 = hz(n.pitch), i0 = pre + Math.round(n.t * sr), ring = p.ring ?? 1.2;
  for (const [ratio, amp, life] of (p.modes ?? [[1, 1, 1], [2.01, .5, .6], [3.02, .25, .4], [5.4, .12, .2]]) as number[][]) {
    const w = 2 * Math.PI * f0 * ratio / sr, dec = ring * life, g = .42 * (p.level ?? 1) * amp * n.vel ** 1.4, len = Math.min(out.length - i0, Math.round(dec * 6 * sr)); if (f0 * ratio > sr * .45) continue;
    for (let i = Math.max(0, -i0); i < len; i++) out[i0 + i] += g * Math.min(1, i / 48) * Math.exp(-i / sr / dec) * Math.sin(w * i);
  }
}
function pluck(out: Float32Array, n: PlayedNote, p: any, sr: number, pre: number): void {
  const period = sr / hz(n.pitch) - .5, N = Math.floor(period), frac = period - N, buf = new Float32Array(N + 1), rnd = noise(n.pitch * 104729); let a = 0;
  for (let i = 0; i <= N; i++) { a += (p.bright ?? .45) * (rnd() - a); buf[i] = a; }
  const i0 = pre + Math.round(n.t * sr), damp = p.damp ?? .996, stop = Math.round(n.d * sr), len = Math.min(out.length - i0, Math.round((n.d + .5) * sr)), g = 1.1 * (p.level ?? 1) * n.vel ** 1.4; let k = 0, e = 1;
  for (let i = 0; i < len; i++) { // Karplus–Strong, with the delay's fraction interpolated so it is in tune
    const x = buf[k], y = buf[(k + 1) % (N + 1)], z = buf[(k + 2) % (N + 1)], v = x * (1 - frac) + y * frac; if (i > stop) e *= .9996;
    buf[k] = damp * .5 * ((1 - frac) * (x + y) + frac * (y + z)); k = (k + 1) % (N + 1); if (i0 + i >= 0) out[i0 + i] += v * e * g;
  }
}
function drum(out: Float32Array, n: PlayedNote, piece: string, p: any, sr: number, pre: number): void {
  const i0 = pre + Math.round(n.t * sr), g = (p.level ?? 1) * n.vel ** 1.4, rnd = noise(n.pitch * 65537), len = Math.min(out.length - i0, sr); let ph = 0, l1 = 0, l2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr; let s = 0;
    if (piece === 'kick') { ph += (46 + 90 * Math.exp(-t / .035)) / sr; s = .95 * Math.sin(2 * Math.PI * ph) * Math.exp(-t / .16); }
    else if (piece === 'snap') { const x = rnd(); l1 += .5 * (x - l1); l2 += .12 * (l1 - l2); s = 1.1 * (l1 - l2) * (Math.exp(-t / .03) + .5 * (t > .012 ? Math.exp(-(t - .012) / .05) : 0)); }
    else { const x = rnd(); l1 += .55 * (x - l1); s = (x - l1) * .3 * Math.exp(-t / .07) + .1 * (Math.sin(2 * Math.PI * 5230 * t) + Math.sin(2 * Math.PI * 7411 * t)) * Math.exp(-t / .11); }
    if (i0 + i >= 0) out[i0 + i] += s * g * Math.min(1, i / 24);
  }
}
/** A small room: four combs and two all-passes. Linear, so a phrase's room is the same whatever sits beside it. */
function room(x: Float32Array, wet: number, sr: number): void {
  const y = new Float32Array(x.length), k = sr / 48000;
  for (const [d0, fb] of [[1687, .79], [1601, .80], [2053, .77], [2251, .76]]) { const d = Math.round(d0 * k), b = new Float32Array(d); let j = 0, lp = 0; for (let i = 0; i < x.length; i++) { const o = b[j]; lp += .6 * (o - lp); b[j] = x[i] + lp * fb; y[i] += o * .25; if (++j === d) j = 0; } }
  for (const d0 of [347, 113]) { const d = Math.round(d0 * k), b = new Float32Array(d); let j = 0; for (let i = 0; i < y.length; i++) { const o = b[j], v = y[i] + o * .6; b[j] = v; y[i] = o - v * .6; if (++j === d) j = 0; } }
  for (let i = 0; i < x.length; i++) x[i] += y[i] * wet;
}

export const foldSynth: Renderer = {
  id: 'fold-synth', version: '1', deterministic: true,
  describe: 'Built-in synthesiser. Follows vowels, never sings words.',
  tail: inst => (inst.params.ring ? Math.min(3, inst.params.ring * 3) : (inst.params.release ?? .1) * 5) + (inst.params.room ? .9 : 0),
  render({ notes, instrument, sampleRate, pre, length }) {
    const x = new Float32Array(length), p = instrument.params;
    for (const n of notes) {
      if (p.engine === 'voice') voice(x, n, p, sampleRate, pre); else if (p.engine === 'bell') bell(x, n, p, sampleRate, pre);
      else if (p.engine === 'pluck') pluck(x, n, p, sampleRate, pre); else if (p.engine === 'kit') drum(x, n, instrument.capabilities.pieces?.[n.pitch] ?? '', p, sampleRate, pre);
      else throw new Error(`fold-synth has no "${p.engine}" engine`);
    }
    if (p.room) room(x, p.room, sampleRate);
    const out = new Int16Array(length), fade = Math.round(.03 * sampleRate);
    for (let i = 0; i < length; i++) { const e = i > length - fade ? (length - i) / fade : 1; out[i] = Math.round(Math.max(-1, Math.min(1, x[i] * .5 * e)) * 32767); }
    return out;
  },
};
