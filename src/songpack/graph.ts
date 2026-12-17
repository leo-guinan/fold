/** The folding engine: a song as a graph of versioned artifacts, each named by what it depends on.
 *
 *   score ─┐
 *   tempo ─┼─▶ performance ─┐
 *   feel  ─┘                ├─▶ render (one part, one phrase) ─▶ stem (one part, whole song) ─▶ mix
 *              instrument ──┘
 *
 * A node's key is a hash of exactly what it is made from, so "has this changed?" and "have I already made
 * this?" are the same question. Two things reach across a phrase boundary, and both are in the graph:
 *   - an instrument that slides needs the last note of the phrase before, so that note is part of the key;
 *   - a note rings on past the phrase, so stems and the mix overlap renders instead of butting them together.
 * Nothing else does: a render's key holds only what its renderer can hear. Changing a word on an instrument
 * that follows only vowels re-renders nothing unless the vowel changes. */

import { contentId } from './hash.js';
import { notesOf, phraseBeats, pitchName, playings, songBeats, type Instrument, type PackDoc, type Part } from './schema.js';
import { vowelOf, type PlayedNote, type Renderer } from './synth.js';

export const SAMPLE_RATE = 48000;
/** Room before each phrase for notes played ahead of the beat (seconds). */
export const PRE = 0.0625;
/** Half the width of the cross-fade where two stretches of a recording meet (seconds). */
export const JOIN = 0.008;
export type Renderers = Record<string, Renderer>;

export interface RenderNode {
  kind: 'render'; /** part:phrase, with #2, #3 … for later playings, so a phrase keeps its name when the song is reordered. */ id: string; key: string; part: string; phrase: string; index: number;
  /** Content id of each thing it depends on. */
  inputs: { score: string; tempo: string; feel: string; instrument: string; before: string; renderer: string };
  /** What reaches in from the phrase before, in words, if anything does. */
  context?: string;
  notes: PlayedNote[];
  /** 2 when the sound is a stereo recording (samples are interleaved). */
  channels: 1 | 2;
  /** For a recording: which one, and the sample this phrase begins at. */
  slice?: { recording: string; at: number; fade: number; /** Samples of the recording heard before the first phrase, filling the song's lead-in (a sung pickup lives there). */ open: number };
  /** Where it goes in the song, and its size, in samples. */
  start: number; length: number; seconds: number;
}
export interface StemNode { kind: 'stem'; id: string; key: string; part: string; renders: string[] }
export interface MixNode { kind: 'mix'; id: string; key: string; stems: string[] }
export interface Plan { renders: RenderNode[]; stems: StemNode[]; mix: MixNode; /** Song length in samples. */ length: number; sampleRate: number }

/** What the performer of a part does in one playing of a phrase, and what reaches in from the one before. */
export function perform(d: PackDoc, part: Part, inst: Instrument, index: number): { notes: PlayedNote[]; context?: string } {
  const beat = 60 / d.composition.bpm, phrase = d.form[index], c = inst.capabilities, slides = c.kind === 'pitched' && (inst.params.glide ?? 0) > 0;
  let prev: { end: number; pitch: number; far: boolean } | undefined;
  if (slides && index > 0) {
    const bp = d.form[index - 1], last = notesOf(d, part.id, bp).at(-1);
    if (last) prev = { end: last.at + last.dur - phraseBeats(d, bp), pitch: last.pitch, far: true };
  }
  let context: string | undefined;
  const notes = notesOf(d, part.id, phrase).map(n => {
    const ex = d.performance[part.id]?.[n.id] ?? {}, t = Math.max(-PRE * .95, n.at * beat + (ex.push ?? 0) / 1000);
    const o: PlayedNote = { t: r6(t), d: r6(n.dur * beat * (c.kind === 'kit' ? 1 : .97)), pitch: n.pitch, vel: ex.vel ?? .75 };
    if (c.vowels) o.vowel = vowelOf(n.lyric); if (c.words && n.lyric) o.lyric = n.lyric;
    if (prev && slides && n.at - prev.end <= .25 + 1e-9 && prev.pitch !== n.pitch) { o.from = prev.pitch; if (prev.far) context = `slides in from ${pitchName(prev.pitch)} at the end of the phrase before`; }
    prev = { end: n.at + n.dur, pitch: n.pitch, far: false }; return o;
  });
  return { notes, context };
}
const r6 = (x: number) => Math.round(x * 1e6) / 1e6;

export function plan(d: PackDoc, renderers: Renderers): Plan {
  const sr = SAMPLE_RATE, pre = Math.round(PRE * sr), beat = 60 / d.composition.bpm, renders: RenderNode[] = [], stems: StemNode[] = [];
  const P = playings(d); let tailMax = 0;
  for (const part of d.parts) {
    const rec = d.instruments[part.instrument].capabilities.kind === 'recording' ? d.recordings![d.instruments[part.instrument].params.recording] : undefined;
    if (rec) { // a recorded part: each phrase is a stretch of the recording, and neighbours cross-fade so that, in their first order, they are the recording again
      const mine: RenderNode[] = [], nth: Record<string, number> = {}, fade = Math.round(JOIN * sr), none = contentId(null);
      for (const pl of P) {
        const seconds = pl.beats * beat, at0 = Math.round((rec.lead + d.phrases[pl.phrase].source! * beat) * sr) - pre, start0 = Math.round((d.composition.lead + pl.beat * beat) * sr) - pre, open = pl.index ? 0 : Math.max(0, Math.min(start0, at0) + pre + fade), at = at0 - open, start = start0 - open;
        const n = Math.round((d.composition.lead + (pl.beat + pl.beats) * beat) * sr) - pre - start; // counted in samples, so joins line up
        mine.push({ kind: 'render', id: `${part.id}:${pl.phrase}${(nth[pl.phrase] = (nth[pl.phrase] ?? 0) + 1) > 1 ? '#' + nth[pl.phrase] : ''}`, part: part.id, phrase: pl.phrase, index: pl.index, notes: [], seconds, channels: rec.channels === 2 ? 2 : 1, start, length: pre + n + fade,
          key: contentId({ recording: rec.sha256, at, n, fade, sr }), slice: { recording: rec.id, at, fade, open }, inputs: { score: none, feel: none, before: none, tempo: contentId([d.composition.bpm, pl.beats]), instrument: rec.sha256.slice(0, 20), renderer: 'recording@1' } });
      }
      renders.push(...mine); stems.push({ kind: 'stem', id: `stem:${part.id}`, part: part.id, renders: mine.map(r => r.id), key: contentId(mine.map(r => [r.key, r.start])) }); continue;
    }
    const inst = d.instruments[part.instrument], R = renderers[inst.renderer]; if (!R) throw new Error(`no renderer "${inst.renderer}" is connected (needed by ${part.name})`);
    const { name: _n, rights: _r, ...sound } = inst, instrument = contentId(sound), tail = R.tail(inst), mine: RenderNode[] = [], nth: Record<string, number> = {}; tailMax = Math.max(tailMax, tail);
    for (const pl of P) {
      const { notes, context } = perform(d, part, inst, pl.index), seconds = pl.beats * beat, score = notesOf(d, part.id, pl.phrase);
      const length = pre + Math.round((seconds + tail) * sr), renderer = `${R.id}@${R.version}`;
      mine.push({
        kind: 'render', id: `${part.id}:${pl.phrase}${(nth[pl.phrase] = (nth[pl.phrase] ?? 0) + 1) > 1 ? '#' + nth[pl.phrase] : ''}`, part: part.id, phrase: pl.phrase, index: pl.index, context, notes, seconds, length, channels: 1,
        key: notes.length ? contentId({ notes, instrument, renderer, length, sr }) : 'silence',
        start: Math.round((d.composition.lead + pl.beat * beat) * sr) - pre,
        inputs: {
          score: contentId(score.map(n => [n.at, n.dur, n.pitch, inst.capabilities.words ? n.lyric : inst.capabilities.vowels ? vowelOf(n.lyric) : null])),
          tempo: contentId([d.composition.bpm, pl.beats]), feel: contentId(score.map(n => d.performance[part.id]?.[n.id] ?? null)),
          instrument, before: contentId(context ?? null), renderer,
        },
      });
    }
    renders.push(...mine); stems.push({ kind: 'stem', id: `stem:${part.id}`, part: part.id, renders: mine.map(r => r.id), key: contentId(mine.map(r => [r.key, r.key === 'silence' ? 0 : r.start])) });
  }
  const length = Math.ceil((d.composition.lead + songBeats(d) * beat + Math.max(.5, tailMax)) * sr);
  return { renders, stems, length, sampleRate: sr, mix: { kind: 'mix', id: 'mix', stems: stems.map(s => s.id), key: contentId([length, d.parts.map((p, i) => (p.mute ? null : [stems[i].key, p.gain, p.pan]))]) } };
}

// ---------- what an edit reaches ----------

export type Fate = 'reused' | 'rerender' | 'new' | 'removed';
export interface NodeFate { id: string; kind: 'render' | 'stem' | 'mix'; part?: string; phrase?: string; index?: number; key: string; was?: string; fate: Fate; /** Already made earlier, so nothing has to be rendered. */ cached: boolean; why: string[] }
export interface Invalidation {
  nodes: NodeFate[];
  renders: { total: number; reused: number; rerender: number; fromCache: number };
  /** Seconds of part audio that had to be made again, out of all of it. */
  seconds: { total: number; rerender: number };
}
const WHY: Record<keyof RenderNode['inputs'], string> = { score: 'its notes changed', tempo: 'the tempo or phrase length changed', feel: 'how it is played changed', instrument: 'the instrument changed', before: 'the note it slides in from changed', renderer: 'the renderer changed' };

/** Compare two plans node by node: what is reused, what has to be made again, and which dependency made it so. */
export function invalidation(before: Plan, after: Plan, cached: (key: string) => boolean = () => false): Invalidation {
  const was = new Map(before.renders.map(r => [r.id, r])), nodes: NodeFate[] = []; let total = 0, redo = 0; const counted = new Set<string>();
  const changed = new Set<string>();
  for (const r of after.renders) {
    const b = was.get(r.id); was.delete(r.id); const same = b?.key === r.key, have = same || r.key === 'silence' || cached(r.key); total += r.seconds;
    if (!same) changed.add(r.part);
    const why = !b ? ['it is new'] : same ? [] : !!b.slice !== !!r.slice ? [r.slice ? 'it is the recording again' : 'an instrument plays it instead of the recording'] : (Object.keys(WHY) as (keyof typeof WHY)[]).filter(k => b.inputs[k] !== r.inputs[k]).map(k => WHY[k]);
    if (!have && !counted.has(r.key)) { redo += r.seconds; counted.add(r.key); }
    nodes.push({ id: r.id, kind: 'render', part: r.part, phrase: r.phrase, index: r.index, key: r.key, was: b?.key, fate: !b ? 'new' : same ? 'reused' : 'rerender', cached: have, why });
  }
  for (const b of was.values()) nodes.push({ id: b.id, kind: 'render', part: b.part, phrase: b.phrase, index: b.index, key: b.key, was: b.key, fate: 'removed', cached: true, why: ['it is no longer in the song'] });
  const R = nodes.filter(n => n.fate !== 'removed'), bs = new Map(before.stems.map(s => [s.id, s.key]));
  for (const s of after.stems) { const b = bs.get(s.id), same = b === s.key; nodes.push({ id: s.id, kind: 'stem', part: s.part, key: s.key, was: b, fate: !b ? 'new' : same ? 'reused' : 'rerender', cached: same, why: same ? [] : changed.has(s.part) ? ['one of its phrases changed'] : ['its phrases moved'] }); }
  const same = before.mix.key === after.mix.key, stemMoved = nodes.some(n => n.kind === 'stem' && n.fate !== 'reused');
  nodes.push({ id: 'mix', kind: 'mix', key: after.mix.key, was: before.mix.key, fate: same ? 'reused' : 'rerender', cached: same, why: same ? [] : [stemMoved || before.stems.length !== after.stems.length ? 'a part changed' : 'the mixer settings changed'] });
  const reused = R.filter(n => n.fate === 'reused').length, redone = R.filter(n => n.fate !== 'reused' && !n.cached).length;
  return { nodes, renders: { total: R.length, reused, rerender: redone, fromCache: R.length - reused - redone }, seconds: { total, rerender: redo } };
}
