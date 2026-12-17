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
  private stemCache = new Map<string, Float32Array>();
  private plans = new Map<string, Plan>();
  /** Every render this session has made, in order: the marginal cost of the work. */
  readonly made: { key: string; id: string; seconds: number; ms: number }[] = [];
  constructor(readonly pack: SongPack, renderers: Renderers = {}) { this.renderers = { 'fold-synth': foldSynth, ...renderers }; }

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
  stem(part: string, version = this.pack.head): Float32Array {
    const P = this.planOf(version), node = P.stems.find(s => s.part === part); if (!node) throw new Error(`no part ${part}`);
    const key = node.key + '|' + P.length, hit = this.stemCache.get(key); if (hit) return hit;
    const out = new Float32Array(P.length);
    for (const r of P.renders) if (r.part === part && r.key !== 'silence') {
      const x = this.cache.get(r.key); if (!x) throw new Error(`${r.id} hasn't been rendered`);
      for (let i = Math.max(0, -r.start); i < x.length && r.start + i < out.length; i++) out[r.start + i] += x[i] / 32768;
    }
    if (this.stemCache.size > 60) this.stemCache.delete(this.stemCache.keys().next().value!);
    this.stemCache.set(key, out); return out;
  }
  /** The stereo mix. The same gain and pan law as Web Audio's GainNode and StereoPannerNode, so a page plays exactly this. */
  mix(version = this.pack.head, { solo = [] as string[], useMix = true } = {}): [Float32Array, Float32Array] {
    const P = this.planOf(version), d = this.pack.docAt(version), L = new Float32Array(P.length), R = new Float32Array(P.length);
    for (const p of d.parts) {
      const [l, r] = useMix ? levels(p, solo) : levels({ ...p, mute: false }, solo); if (!l && !r) continue;
      const x = this.stem(p.id, version); for (let i = 0; i < x.length; i++) { L[i] += x[i] * l; R[i] += x[i] * r; }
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
          const piece = inst.capabilities.kind === 'kit' ? inst.capabilities.pieces?.[n.pitch] : undefined;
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
    const [L, R] = this.mix(version), M = new Float32Array(L.length); for (let i = 0; i < M.length; i++) M[i] = (L[i] + R[i]) / 2; signals.all = level(M);
    for (const k of Object.keys(onsets)) onsets[k].sort((a, b) => a - b);
    return { duration: r4(P.length / P.sampleRate), fps, tempo: { bpm: d.composition.bpm, beat: b, beats_per_bar: bpb, first_downbeat: d.composition.lead, downbeat_index: 0 }, beats, sections, vocal, words, signals, onsets,
      made: { tool: 'fold song pack', pack: d.id, version, mix: P.mix.key, authored: true } };
  }
}

/** Left and right gain of a part (equal-power pan), as the mixer is set and with whatever is soloed. */
export function levels(p: { id: string; gain: number; pan: number; mute: boolean }, solo: string[] = []): [number, number] {
  if (solo.length ? !solo.includes(p.id) : p.mute) return [0, 0];
  const g = 10 ** (p.gain / 20), x = (p.pan + 1) / 2; return [g * Math.cos(x * Math.PI / 2), g * Math.sin(x * Math.PI / 2)];
}
const now = () => (globalThis.performance?.now?.() ?? 0);
