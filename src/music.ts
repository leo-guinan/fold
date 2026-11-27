/** Music: a song as the clock. In a music video the picture follows the sound, so the song comes first.
 *
 *   song map ──▶ TempoMap   musical time: bars, beats and sections as a frame for time, with snapping
 *            └─▶ Signals    things that pulse: stem loudness read at time t (mouths, rings, instruments)
 *   board    ──▶ compileBoard ──▶ events   things that happen, placed at musical addresses, each with its cause
 *
 * A song map is plain data (studio/musicvideo/songmap.py writes one from an audio file). The engine never
 * analyses audio; it reads the map. Every event a board compiles carries a `cause` saying which point of the
 * music it lands on, and `onTheMusic()` is a world rule that refuses any event without one, so nothing in a
 * music video moves without a musical reason. */

import type { EngineEvent, EventInput } from './log.js';
import type { Rule } from './world.js';
import type { CheckResult } from './audit.js';

// ---------- the song map ----------

export interface SongSection { name: string; bar: number; bars: number; start: number; end: number }
export interface SongMap {
  duration: number;
  /** Frames per second of every signal. */
  fps: number;
  tempo: { bpm: number; beat: number; beats_per_bar: number; first_downbeat: number; downbeat_index?: number };
  /** Every beat, in seconds. With them, musical time follows a tempo that drifts. */
  beats?: number[];
  /** Optional measured bars; without them bars follow the constant grid from `tempo`. */
  bars?: { n: number; start: number }[];
  sections: SongSection[];
  /** Spans where the vocal is audible. */
  vocal?: [number, number][];
  /** [word, start, end]: labels for where words are sung. Never a lip-sync clock (use a signal for that). */
  words?: [string, number, number][];
  /** Loudness per channel, 0..1, `fps` samples per second from song time 0. */
  signals: Record<string, number[]>;
  onsets?: Record<string, number[]>;
}

// ---------- musical time ----------

export type Unit = 'phrase' | 'bar' | 'half' | 'beat' | 'eighth' | 'sixteenth';

/** A point in the music: section-relative bar and beat (both from 1), plus a fraction of a beat. */
export interface MusicalAddress { section?: string; bar: number; beat?: number; sub?: number }

/** "C1:3" (section C1, bar 3, beat 1), "C1:3.2" (beat 2), "C1:3.2.5" (half way through beat 2), "7.3" (song bar 7, beat 3). */
export function parseAddress(s: string): MusicalAddress {
  const m = /^(?:([A-Za-z][\w-]*):)?(-?\d+)(?:\.(\d+))?(?:\.(\d+))?$/.exec(s.trim());
  if (!m) throw new Error(`not a musical address: "${s}"`);
  return { section: m[1], bar: +m[2], beat: m[3] ? +m[3] : 1, sub: m[4] ? +('0.' + m[4]) : 0 };
}

/** Length of each unit in beats (a bar is beats_per_bar; a phrase is phraseBars bars). */
function unitBeats(u: Unit, bpb: number, phraseBars: number): number {
  return u === 'phrase' ? bpb * phraseBars : u === 'bar' ? bpb : u === 'half' ? bpb / 2 : u === 'beat' ? 1 : u === 'eighth' ? .5 : .25;
}

/** Musical time as a frame for time, the way a surface frame is one for space: events are placed at bars
 * and beats, and the map turns them into seconds. The grid is the song's own beats, so a song that speeds up
 * or drags is followed beat by beat; a map without a beat list uses its constant tempo. */
export class TempoMap {
  readonly beat: number; readonly bpb: number; readonly phraseBars: number;
  /** Beat times and the index of bar 1's downbeat in them. */
  private readonly B: number[]; private readonly d0: number;
  private readonly sections = new Map<string, SongSection>();
  constructor(readonly song: SongMap, opts: { phraseBars?: number } = {}) {
    const tp = song.tempo;
    this.beat = tp.beat; this.bpb = tp.beats_per_bar; this.phraseBars = opts.phraseBars ?? 4;
    if (song.beats && song.beats.length > 1) { this.B = song.beats; this.d0 = tp.downbeat_index ?? 0; }
    else { this.B = [tp.first_downbeat, tp.first_downbeat + tp.beat]; this.d0 = 0; }
    for (const s of song.sections) this.sections.set(s.name, s);
  }
  /** Seconds at fractional beat x, counted from bar 1's downbeat (x = 0). Outside the list, the edge tempo carries on. */
  timeOfBeat(x: number): number {
    const B = this.B, i = x + this.d0, n = B.length;
    if (i <= 0) return B[0] + i * (B[1] - B[0]);
    if (i >= n - 1) return B[n - 1] + (i - n + 1) * (B[n - 1] - B[n - 2]);
    const k = Math.floor(i), f = i - k; return B[k] + (B[k + 1] - B[k]) * f;
  }
  /** Fractional beats since bar 1's downbeat at time t (the inverse of timeOfBeat). */
  beats(t: number): number {
    const B = this.B, n = B.length;
    if (t <= B[0]) return (t - B[0]) / (B[1] - B[0]) - this.d0;
    if (t >= B[n - 1]) return n - 1 + (t - B[n - 1]) / (B[n - 1] - B[n - 2]) - this.d0;
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (B[m] <= t) lo = m; else hi = m; }
    return lo + (t - B[lo]) / (B[lo + 1] - B[lo]) - this.d0;
  }
  get bar(): number { return this.beat * this.bpb; }
  section(name: string): SongSection {
    const s = this.sections.get(name); if (!s) throw new Error(`no section "${name}" in the song map`); return s;
  }
  /** Start of song bar n (bar 1 is the first downbeat). */
  barStart(n: number): number { return this.timeOfBeat((n - 1) * this.bpb); }
  /** Beats from bar 1's downbeat to an address. */
  beatOf(a: MusicalAddress | string): number {
    const m = typeof a === 'string' ? parseAddress(a) : a;
    const n = m.section ? this.section(m.section).bar + m.bar - 1 : m.bar;
    return (n - 1) * this.bpb + (m.beat ?? 1) - 1 + (m.sub ?? 0);
  }
  /** Seconds at an address (or a string address). */
  at(a: MusicalAddress | string): number { return this.timeOfBeat(this.beatOf(a)); }
  /** Length of a unit in beats. */
  unitBeats(u: Unit): number { return unitBeats(u, this.bpb, this.phraseBars); }
  /** Typical length of a unit in seconds (at the median tempo). */
  unit(u: Unit): number { return this.unitBeats(u) * this.beat; }
  /** Seconds from t to `n` beats later, at the song's tempo there. */
  span(t: number, n: number): number { return this.timeOfBeat(this.beats(t) + n) - t; }
  /** The grid point of `unit` nearest t (or the one at or before / at or after). */
  snap(t: number, u: Unit = 'beat', mode: 'nearest' | 'floor' | 'ceil' = 'nearest'): number {
    const d = this.unitBeats(u), k = this.beats(t) / d;
    const r = mode === 'floor' ? Math.floor(k + 1e-9) : mode === 'ceil' ? Math.ceil(k - 1e-9) : Math.round(k);
    return this.timeOfBeat(r * d);
  }
  /** Is t on the grid of `unit`, within tol seconds? */
  onGrid(t: number, u: Unit, tol = 1e-3): boolean { return Math.abs(this.snap(t, u) - t) <= tol; }
  /** How far through the current unit t is, 0..1 (what pulses read). */
  phase(t: number, u: Unit = 'beat'): number { const k = this.beats(t) / this.unitBeats(u); return k - Math.floor(k); }
  /** Where t falls: the section it's in, and the section-relative bar, beat and fraction. */
  where(t: number): { section: string | undefined; bar: number; beat: number; sub: number; songBar: number } {
    const nb = this.beats(t) + 1e-9, songBar = Math.floor(nb / this.bpb) + 1;
    const inBar = nb - (songBar - 1) * this.bpb, beat = Math.floor(inBar) + 1, sub = Math.max(0, inBar - (beat - 1) - 1e-9);
    const sec = this.song.sections.find(s => songBar >= s.bar && songBar < s.bar + s.bars);
    return { section: sec?.name, bar: sec ? songBar - sec.bar + 1 : songBar, beat, sub: Math.round(sub * 1e6) / 1e6, songBar };
  }
  /** "C1 · bar 3 · beat 1", for causes and debug overlays. */
  label(t: number): string {
    const w = this.where(t), sub = w.sub > 1e-3 ? ` +${w.sub.toFixed(2)}` : '';
    return `${w.section ?? 'song'} · bar ${w.bar} · beat ${w.beat}${sub}`;
  }
}

// ---------- signals: things that pulse ----------

/** Song signals at any time, linearly interpolated. `offset` is the song time at scene time 0 (a video that
 * starts mid-song). Muting turns every channel to 0, which is how the motion audit separates what pulses
 * from what happens. */
export class Signals {
  muted = false;
  constructor(readonly song: SongMap, readonly offset = 0) {}
  level(ch: string, t: number): number {
    if (this.muted) return 0;
    const s = this.song.signals[ch]; if (!s) return 0;
    const x = (t + this.offset) * this.song.fps, i = Math.floor(x), f = x - i;
    const a = s[i] ?? 0, b = s[i + 1] ?? 0; return a + (b - a) * f;
  }
  /** Is the vocal audible at t (inside the song map's vocal spans)? */
  vocal(t: number): boolean { const s = t + this.offset; return !!this.song.vocal?.some(([a, b]) => s >= a && s < b); }
}

// ---------- the board: things that happen ----------

/** Where an event's timing comes from. */
export type Cause =
  | { kind: 'grid'; unit: Unit; label: string }
  | { kind: 'word'; word: string; heard?: string; sung: number; unit: Unit; label: string };

/** Spelling-blind form of a word: lower case, letters and digits only. */
export const normWord = (w: string): string => w.toLowerCase().replace(/[^a-z0-9]/g, '');

/** For each word of a known text, the index of the transcript word that sings it. A global alignment (edit
 * distance on words), so extra or missing words in the transcript, at the edges or inside, don't shift the
 * rest. A text word the transcript skipped takes the time of the nearest transcript word before it. */
export function alignWords(text: string[], heard: string[]): number[] {
  const n = text.length, m = heard.length, a = text.map(normWord), b = heard.map(normWord);
  const D: number[][] = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    D[i][j] = Math.min(D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), D[i - 1][j] + 1, D[i][j - 1] + 1);
  const out = new Array(n).fill(-1); let i = n, j = m;
  while (i > 0 && j > 0) {
    if (D[i][j] === D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) { out[i - 1] = j - 1; i--; j--; }
    else if (D[i][j] === D[i][j - 1] + 1) j--;
    else { i--; }
  }
  for (let k = 0; k < n; k++) if (out[k] < 0) out[k] = k > 0 ? out[k - 1] : 0;
  return out;
}

export interface BoardRow {
  /** Musical address ("C1:3.1") or an object. */
  at: string | MusicalAddress;
  /** The grid this row's timing belongs to; the address must fall on it. Default: beat. */
  on?: Unit;
  op: string; actor: string; target?: string; frame?: string; args?: any;
  /** Length in beats (default 0: instantaneous). */
  beats?: number;
  /** Repeat every `unit` (times `step`) until the address `until` (exclusive). */
  every?: { unit: Unit; until: string | MusicalAddress; step?: number };
}

export interface LyricsSpec {
  /** Song-time span to take words from (section names or addresses). */
  from: string | MusicalAddress; to: string | MusicalAddress;
  op: string; actor: string; frame?: string;
  /** Every word is placed on this grid (nearest point). Default: sixteenth. */
  snap?: Unit;
  /** Start a new lyric line when the gap between words is at least this many beats. Default 1. */
  lineGap?: number;
  beats?: number;
  /** The real lyric, one string per line. Its words take the transcript's times in order (the transcript only
   * says when; the text says what), and its lines replace the gap rule. */
  text?: string[];
}

export interface Board { rows: BoardRow[]; lyrics?: LyricsSpec[] }

/** Turn a board into events. Times are scene seconds: song time minus `offset`. Every event gets a `cause`. */
export function compileBoard(board: Board, tempo: TempoMap, opts: { offset?: number; frame?: string } = {}): EventInput[] {
  const off = opts.offset ?? 0, frame = opts.frame ?? 'stage', out: EventInput[] = [];
  const addr = (a: string | MusicalAddress) => tempo.at(a);
  for (const r of board.rows) {
    const unit = r.on ?? 'beat';
    const x0 = tempo.beatOf(r.at), xs = [x0];
    if (r.every) { const d = tempo.unitBeats(r.every.unit) * (r.every.step ?? 1), end = tempo.beatOf(r.every.until); for (let x = x0 + d; x < end - 1e-6; x += d) xs.push(x); }
    xs.map(x => tempo.timeOfBeat(x)).forEach((t, i) => out.push({
      t: t - off, dur: tempo.span(t, r.beats ?? 0), actor: r.actor, op: r.op, target: r.target, frame: r.frame ?? frame,
      args: { ...(r.args || {}), n: i }, cause: { kind: 'grid', unit, label: tempo.label(t) } as Cause,
    }));
  }
  for (const L of board.lyrics || []) {
    const s0 = addr(L.from), s1 = addr(L.to), snap = L.snap ?? 'sixteenth', gap = (L.lineGap ?? 1) * tempo.beat;
    const W = (tempo.song.words || []).filter(w => w[1] >= s0 - 1e-6 && w[1] < s1);
    const place = (word: string, s: number, line: number, k: number, heard?: string) => {
      const t = tempo.snap(s, snap);
      out.push({ t: t - off, dur: tempo.span(t, L.beats ?? .5), actor: L.actor, op: L.op, frame: L.frame ?? frame,
        args: { word, line, k }, cause: { kind: 'word', word, heard: heard ?? word, sung: s, unit: snap, label: tempo.label(t) } as Cause });
    };
    if (L.text) {
      const T = L.text.map(l => l.split(/\s+/).filter(Boolean)), flat = T.flat();
      const idx = alignWords(flat, W.map(w => w[0]));
      let i = 0;
      T.forEach((ws, line) => ws.forEach((word, k) => {
        const j = idx[i++]; place(word, W[j]?.[1] ?? s0, line, k, W[j]?.[0]);
      }));
    } else {
      let line = 0, prevEnd = -Infinity, k = 0;
      W.forEach(([word, s, e]) => { if (k > 0 && s - prevEnd >= gap) { line++; k = 0; } place(word, s, line, k); prevEnd = e; k++; });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

/** A world rule: refuse any event that has no musical cause, or whose start isn't on its cause's grid.
 * `offset` is the song time at scene time 0. Ops in `free` (set dressing at t ≤ 0, say) are exempt. */
export function onTheMusic(tempo: TempoMap, offset = 0, { tol = 1e-3, free = [] as string[] } = {}): Rule<any, EngineEvent> {
  return (_S, e) => {
    if (free.includes(e.op)) return undefined;
    const c = e.cause as Cause | undefined;
    if (!c) return 'no musical cause';
    if (!tempo.onGrid(e.t + offset, c.unit, tol)) return `not on the ${c.unit} grid (${tempo.label(e.t + offset)})`;
    return undefined;
  };
}

// ---------- audits ----------

/** Every cut lands on the grid of `unit` (default: a downbeat) within `tol` seconds (default: one frame at 30 fps). */
export function cutsOnTheGrid(cuts: number[], tempo: TempoMap, { unit = 'bar' as Unit, offset = 0, tol = 1 / 30 } = {}): CheckResult {
  const off = cuts.map(t => ({ t, d: Math.abs(tempo.snap(t + offset, unit) - (t + offset)) })), worst = off.reduce((m, x) => Math.max(m, x.d), 0);
  const bad = off.filter(x => x.d > tol);
  return { name: `Every cut lands on a ${unit === 'bar' ? 'downbeat' : unit} (within ${(tol * 1000).toFixed(0)} ms)`, pass: !bad.length,
    detail: `${cuts.length} cuts, worst ${(worst * 1000).toFixed(1)} ms off` + (bad[0] ? `, first miss at ${bad[0].t.toFixed(2)} s` : '') };
}

/** A level (a mouth, a speaker grille) opens only while its gate is open. */
export function gatedBy(name: string, level: (t: number) => number, gate: (t: number) => boolean, times: number[], eps = .02): CheckResult {
  let open = 0, leaks = 0, first = -1;
  for (const t of times) { const v = level(t); if (v > eps) { if (gate(t)) open++; else { leaks++; if (first < 0) first = t; } } }
  return { name, pass: leaks === 0 && open > 0, detail: `${times.length} samples: open ${open}, open outside the gate ${leaks}` + (first >= 0 ? ` (first at ${first.toFixed(2)} s)` : '') };
}

/** No motion without a cause. With signals muted, a frame may differ from the one before it only while an
 * event is under way (or at the instant one happens). `fingerprint(t)` is whatever the style draws at t,
 * reduced to a comparable string (a hash of the pixels, say). */
export function motionHasCause(fingerprint: (t: number) => string, events: EngineEvent[], times: number[], settle = 0): CheckResult {
  let prev = fingerprint(times[0]), moved = 0, uncaused = 0, first = -1;
  for (let i = 1; i < times.length; i++) {
    const t0 = times[i - 1], t = times[i], f = fingerprint(t);
    if (f !== prev) {
      moved++;
      const caused = events.some(e => e.result !== 'denied' && e.t <= t + 1e-9 && e.t + e.dur + settle >= t0 - 1e-9);
      if (!caused) { uncaused++; if (first < 0) first = t; }
    }
    prev = f;
  }
  return { name: 'No motion without a musical cause (signals muted: frames change only during events)', pass: uncaused === 0,
    detail: `${times.length} frames, ${moved} changed, ${uncaused} with no event under way` + (first >= 0 ? ` (first at ${first.toFixed(2)} s)` : '') };
}

/** Cuts per minute inside a range. */
export function cutDensity(cuts: number[], duration: number, [lo, hi]: [number, number]): CheckResult {
  const pm = cuts.length / (duration / 60);
  return { name: `Cut density between ${lo} and ${hi} a minute`, pass: pm >= lo && pm <= hi, detail: `${cuts.length} cuts in ${duration.toFixed(1)} s = ${pm.toFixed(1)} a minute` };
}

// ---------- sound: the song itself ----------

/** Plays a stretch of an audio file in sync with scene time: scene 0 is song time `offset`. Fades at the edges. */
export class SongSound {
  private buf: AudioBuffer | null = null;
  constructor(readonly url: string, readonly opts: { offset?: number; duration?: number; fadeIn?: number; fadeOut?: number; gain?: number } = {}) {}
  async load(ctx: BaseAudioContext): Promise<void> {
    const r = await fetch(this.url); this.buf = await ctx.decodeAudioData(await r.arrayBuffer());
  }
  create(ctx: BaseAudioContext, dest: AudioNode) {
    let src: AudioBufferSourceNode | null = null; const o = this.opts;
    return {
      schedule: (t0: number, t1: number, at: (s: number) => number, rate: number) => {
        if (!this.buf || src) return;
        const off = o.offset ?? 0, dur = o.duration ?? (this.buf.duration - off), fi = o.fadeIn ?? .02, fo = o.fadeOut ?? .5, gn = o.gain ?? 1;
        if (t0 >= dur) return;
        const g = ctx.createGain(); g.connect(dest);
        const a = at(t0), end = at(dur);
        g.gain.setValueAtTime(t0 < fi ? 0 : gn, a);
        if (t0 < fi) g.gain.linearRampToValueAtTime(gn, at(fi));
        g.gain.setValueAtTime(gn, Math.max(a, at(dur - fo))); g.gain.linearRampToValueAtTime(0, end);
        src = ctx.createBufferSource(); src.buffer = this.buf; src.playbackRate.value = rate; src.connect(g);
        src.start(Math.max(0, a), off + t0, dur - t0);
        void t1;
      },
      silence: () => { try { src?.stop(); } catch { /* not started */ } src = null; },
    };
  }
}
