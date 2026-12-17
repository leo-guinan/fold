/** A working session: a pack, the renderers it can call, and everything rendered so far.
 * Renders are kept by content id and never thrown away, so going back to an earlier version costs nothing. */

import { SongPack, type EditArgs, type EditOp } from './edits.js';
import { invalidation, perform, plan, PRE, SAMPLE_RATE, type Invalidation, type Plan, type RenderNode, type Renderers } from './graph.js';
import { partOf, playings, secondsAt, songBeats, type PackDoc } from './schema.js';
import { foldSynth } from './synth.js';
import type { SongMap } from '../music.js';

export interface RenderStats { /** Phrase renders made / found already made. */ rendered: number; reused: number; ms: number; audioSeconds: number }
export interface EditResult { ok: boolean; reason?: string; event: string; report?: Invalidation }

export class Session {
  readonly cache = new Map<string, Int16Array>();
  readonly renderers: Renderers;
  private stemCache = new Map<string, Float32Array[]>();
  private tapes = new Map<string, { ch: Float32Array[]; from: number; exact: boolean }>();
  private plans = new Map<string, Plan>();
  /** Every render this session has made, in order: the marginal cost of the work. */
  readonly made: { key: string; id: string; seconds: number; ms: number }[] = [];
  constructor(readonly pack: SongPack, renderers: Renderers = {}) { this.renderers = { 'fold-synth': foldSynth, ...renderers }; }

  /** Hand the session a recording the pack names. `from` is the sample of the whole recording that `ch` starts at,
   * for when only a stretch of it is to hand; `exact: false` says this is a listening copy, not the sound the pack hashed. */
  addRecording(id: string, ch: Float32Array[], { from = 0, exact = true } = {}): void { this.tapes.set(id, { ch, from, exact }); }
  recording(id: string): { ch: Float32Array[]; from: number; exact: boolean } | undefined { return this.tapes.get(id); }
  /** Take over recordings another session has to hand, where this pack names the very same ones. */
  borrow(o: Session): void { for (const [id, t] of o.tapes) { const r = this.pack.base.recordings?.[id]; if (r && !this.tapes.has(id) && r.sha256 === o.pack.base.recordings?.[id]?.sha256) this.tapes.set(id, t); } }
  hasRecording(id: string): boolean { return this.tapes.has(id); }
  /** Cut one phrase out of a recording. */
  private cut(r: RenderNode): Int16Array {
    const s = r.slice!, t = this.tapes.get(s.recording); if (!t) throw new Error(`the recording “${s.recording}” isn't here, so ${r.id} can't be played`);
    const C = r.channels, out = new Int16Array(r.length * C), pre = Math.round(PRE * SAMPLE_RATE), end = r.length - s.fade, w = (i: number) => Math.max(0, Math.min(1, (i - pre + s.fade) / (2 * s.fade), (end + s.fade - i) / (2 * s.fade)));
    for (let c = 0; c < C; c++) { const x = t.ch[Math.min(c, t.ch.length - 1)]; for (let i = pre - s.fade; i < r.length; i++) { const v = x[s.at + i - t.from]; if (v !== undefined) out[i * C + c] = Math.round(Math.max(-1, Math.min(1, v * w(i))) * 32767); } }
    return out;
  }
  get doc(): PackDoc { return this.pack.doc; }
  planOf(version?: string): Plan {
    const id = version ?? this.pack.head; let p = this.plans.get(id);
    if (!p) this.plans.set(id, p = plan(version === undefined ? this.doc : this.pack.docAt(version), this.renderers)); return p;
  }
  /** Make an edit and say what it reaches. Nothing is rendered yet. */
  edit<K extends EditOp>(op: K, args: EditArgs[K], opts?: { by?: string; at?: string }): EditResult {
    const before = this.planOf(this.pack.head), e = this.pack.edit(op, args, opts);
    if (e.result === 'denied') return { ok: false, reason: e.reason, event: e.id };
    return { ok: true, event: e.id, report: invalidation(before, this.planOf(this.pack.head), k => this.cache.has(k)) };
  }
  compare(from: string, to: string): Invalidation { return invalidation(this.planOf(from), this.planOf(to), k => this.cache.has(k)); }

  private async one(r: RenderNode, d: PackDoc): Promise<boolean> {
    if (r.key === 'silence' || this.cache.has(r.key)) return false;
    if (r.slice) { this.cache.set(r.key, this.cut(r)); return false; } // cut, not rendered
    const inst = d.instruments[partOf(d, r.part)!.instrument], t0 = now();
    const pcm = await this.renderers[inst.renderer].render({ notes: r.notes, instrument: inst, sampleRate: SAMPLE_RATE, pre: Math.round(PRE * SAMPLE_RATE), length: r.length });
    if (!(pcm instanceof Int16Array) || pcm.length !== r.length) throw new Error(`renderer ${inst.renderer} returned ${pcm?.length} samples for ${r.id}, not ${r.length}`);
    this.cache.set(r.key, pcm); this.made.push({ key: r.key, id: r.id, seconds: r.seconds, ms: now() - t0 }); return true;
  }
  /** Render whatever a version still needs. `pause` lets a page breathe between renders. */
  async render(version = this.pack.head, pause?: () => Promise<void>): Promise<RenderStats> {
    const P = this.planOf(version), d = this.pack.docAt(version), t0 = now(), s: RenderStats = { rendered: 0, reused: 0, ms: 0, audioSeconds: 0 };
    for (const r of P.renders) if (await this.one(r, d)) { s.rendered++; s.audioSeconds += r.seconds; if (pause) await pause(); } else s.reused++;
    s.ms = now() - t0; return s;
  }
  /** One part over the whole song, −1..1, before the mixer. Phrase renders are overlapped, so nothing that rings is cut. */
  stem(part: string, version = this.pack.head): Float32Array { const c = this.channels(part, version); if (c.length === 1) return c[0]; const m = new Float32Array(c[0].length); for (let i = 0; i < m.length; i++) m[i] = (c[0][i] + c[1][i]) / 2; return m; }
  /** The same, as it goes into the mixer: one channel, or two for a stereo recording. */
  channels(part: string, version = this.pack.head): Float32Array[] {
    const P = this.planOf(version), node = P.stems.find(s => s.part === part); if (!node) throw new Error(`no part ${part}`);
    const key = node.key + '|' + P.length, hit = this.stemCache.get(key); if (hit) return hit;
    const C = P.renders.find(r => r.part === part)?.channels ?? 1, all = Array.from({ length: C }, () => new Float32Array(P.length));
    for (let c = 0; c < C; c++) { const out = all[c]; for (const r of P.renders) if (r.part === part && r.key !== 'silence') {
      const x = this.cache.get(r.key); if (!x) throw new Error(`${r.id} hasn't been rendered`);
      for (let i = Math.max(0, -r.start); i < r.length && r.start + i < out.length; i++) out[r.start + i] += x[i * C + c] / 32768;
    } }
    if (this.stemCache.size > 60) this.stemCache.delete(this.stemCache.keys().next().value!);
    this.stemCache.set(key, all); return all;
  }
  /** The stereo mix. The same gain and pan law as Web Audio's GainNode and StereoPannerNode, so a page plays exactly this. */
  mix(version = this.pack.head, { solo = [] as string[], useMix = true } = {}): [Float32Array, Float32Array] {
    const P = this.planOf(version), d = this.pack.docAt(version), L = new Float32Array(P.length), R = new Float32Array(P.length);
    for (const p of d.parts) {
      const q = useMix ? p : { ...p, mute: false }, [l, r] = levels(q, solo); if (!l && !r) continue;
      const [x, y] = this.channels(p.id, version); if (!y) { for (let i = 0; i < x.length; i++) { L[i] += x[i] * l; R[i] += x[i] * r; } continue; }
      const [ll, rl, lr, rr] = stereoLevels(q, solo); for (let i = 0; i < x.length; i++) { L[i] += x[i] * ll + y[i] * rl; R[i] += x[i] * lr + y[i] * rr; }
    }
    return [L, R];
  }
  /** The song map Fold Studio reads. Nothing here is analysed or guessed: every beat, word and onset is the authored one. */
  songMap(version = this.pack.head, fps = 30): SongMap & { made: object } {
    const d = this.pack.docAt(version), P = this.planOf(version), b = 60 / d.composition.bpm, bpb = d.composition.beatsPerBar, r4 = (x: number) => Math.round(x * 1e4) / 1e4, seen: Record<string, number> = {};
    const beats = Array.from({ length: songBeats(d) + 1 }, (_, i) => Math.round(secondsAt(d, i) * 1e6) / 1e6), PL = playings(d);
    const sections = PL.map(p => { const n = (seen[p.phrase] = (seen[p.phrase] ?? 0) + 1); return { name: n > 1 ? `${p.phrase}-${n}` : p.phrase, bar: p.bar, bars: p.beats / bpb, start: r4(secondsAt(d, p.beat)), end: r4(secondsAt(d, p.beat + p.beats)) }; });
    const signals: Record<string, number[]> = {}, onsets: Record<string, number[]> = {}, words: [string, number, number][] = [], vocal: [number, number][] = [];
    const level = (x: Float32Array) => { // against a fixed reference, not the song's own loudest moment, so an edit in one phrase can't move the level of another
      const hop = P.sampleRate / fps, n = Math.ceil(x.length / hop), o = new Array<number>(n);
      for (let i = 0; i < n; i++) { let s = 0; const a = Math.floor(i * hop), e = Math.min(x.length, Math.floor(a + 2 * hop)); for (let j = a; j < e; j++) s += x[j] * x[j]; o[i] = Math.round(Math.min(1, Math.sqrt(s / Math.max(1, e - a)) / .2) * 1000) / 1000; } return o;
    };
    for (const p of d.parts) {
      const inst = d.instruments[p.instrument], on: number[] = []; signals[p.id] = level(this.stem(p.id, version));
      for (const pl of PL) {
        const t0 = secondsAt(d, pl.beat), { notes } = perform(d, p, inst, pl.index), score = d.notes[p.id]?.[pl.phrase] ?? [];
        notes.forEach((n, i) => {
          on.push(r4(t0 + n.t));
          const piece = inst.capabilities.pieces?.[n.pitch];
          if (piece) { (onsets[piece] ??= []).push(r4(t0 + n.t)); const S = (signals[piece] ??= new Array(signals[p.id].length).fill(0)); for (let f = Math.max(0, Math.ceil((t0 + n.t) * fps)); f < S.length; f++) { const v = n.vel * Math.exp(-(f / fps - t0 - n.t) / .18); if (v < .01) break; S[f] = Math.round(Math.max(S[f], v) * 1000) / 1000; } }
          const ly = score[i]?.lyric;
          if (p.role === 'lead' && ly) {
            // where the word is written, not how early or late it was sung, so a board finds it on its beat
            const a = r4(t0 + score[i].at * b), z = r4(t0 + (score[i].at + score[i].dur) * b), last = words.at(-1);
            if (last && last[0].endsWith('-')) { last[0] = last[0].slice(0, -1) + ly; last[2] = z; } else words.push([ly, a, z]);
            const v = vocal.at(-1); if (v && a - v[1] < .15) v[1] = z; else vocal.push([a, z]);
          }
        });
      }
      onsets[p.id] = [...new Set(on)].sort((a, b) => a - b);
    }
    if (d.words) { // a song that was listened to: its words were timed where they were sung
      words.length = vocal.length = 0;
      for (const pl of PL) for (const p of d.parts) for (const w of d.words[p.id]?.[pl.phrase] ?? []) words.push([w.text, r4(secondsAt(d, pl.beat + w.at)), r4(secondsAt(d, pl.beat + w.at + w.dur))]);
      words.sort((x, y) => x[1] - y[1]); for (const [, a, z] of words) { const v = vocal.at(-1); if (v && a - v[1] < .15) v[1] = Math.max(v[1], z); else vocal.push([a, z]); }
    }
    const [L, R] = this.mix(version), M = new Float32Array(L.length); for (let i = 0; i < M.length; i++) M[i] = (L[i] + R[i]) / 2; signals.all = level(M);
    for (const k of Object.keys(onsets)) onsets[k].sort((a, b) => a - b);
    return { duration: r4(P.length / P.sampleRate), fps, tempo: { bpm: d.composition.bpm, beat: b, beats_per_bar: bpb, first_downbeat: d.composition.lead, downbeat_index: 0 }, beats, sections, vocal, words, signals, onsets,
      made: { tool: 'fold song pack', pack: d.id, version, mix: P.mix.key, authored: !d.recordings } };
  }
}

/** Left and right gain of a part (equal-power pan), as the mixer is set and with whatever is soloed. */
export function levels(p: { id: string; gain: number; pan: number; mute: boolean }, solo: string[] = []): [number, number] {
  if (solo.length ? !solo.includes(p.id) : p.mute) return [0, 0];
  const g = 10 ** (p.gain / 20), x = (p.pan + 1) / 2; return [g * Math.cos(x * Math.PI / 2), g * Math.sin(x * Math.PI / 2)];
}
/** The same for a stereo part: how much of its left and right goes to each side [L→L, R→L, L→R, R→R]. In the middle it passes untouched. */
export function stereoLevels(p: { id: string; gain: number; pan: number; mute: boolean }, solo: string[] = []): [number, number, number, number] {
  if (solo.length ? !solo.includes(p.id) : p.mute) return [0, 0, 0, 0];
  const g = 10 ** (p.gain / 20), x = p.pan <= 0 ? p.pan + 1 : p.pan, c = g * Math.cos(x * Math.PI / 2), s = g * Math.sin(x * Math.PI / 2); return p.pan <= 0 ? [g, c, 0, s] : [c, 0, s, g];
}
const now = () => (globalThis.performance?.now?.() ?? 0);
