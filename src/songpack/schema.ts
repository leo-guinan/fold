/** The song pack: a song kept as its parts and the relationships between them, not as one recording.
 *
 *   composition   tempo, key, chords, lyrics, phrases and their order
 *   arrangement   named parts, their roles and instruments
 *   performance   how each note is played: loudness, and timing against the beat
 *   instrument    what realises a part: a renderer, its settings, and what it can and can't do
 *   audio         derived; never stored in the document, only named by content id (graph.ts)
 *   provenance    where things came from, and what may be done with them
 *
 * A document is plain JSON. Times are in beats from the start of a phrase, so a phrase can move, repeat or
 * be lifted out without being rewritten. */

export const FORMAT = 'fold-song-pack';
export const SCHEMA = 1;
/** Score positions and lengths are whole multiples of this many beats. Anything finer is performance, not score. */
export const GRID = 0.25;

/** Where a note came from. `inferred` notes were worked out by a tool, and say which one and how sure it was. */
export type Origin = { status: 'authored' } | { status: 'inferred'; method: string; confidence?: number };

export interface Note {
  id: string;
  /** Beats from the start of the phrase, and length in beats. */
  at: number; dur: number;
  /** MIDI note number (a kit part uses it to pick a piece). */
  pitch: number;
  /** One syllable. A trailing hyphen joins it to the next ("e-", "nough"). */
  lyric?: string;
  origin: Origin;
}
/** A word as it was sung, timed by listening: beats from the start of the phrase, not rounded to the score's grid.
 * `how`: the recording plainly says it, says something close to it, or its time was filled in from its neighbours. */
export interface Word { at: number; dur: number; text: string; how: 'heard' | 'close' | 'filled' }
/** A stretch where something sounds in the source but no note could be given for it. */
export interface Gap { at: number; dur: number; reason: string }

/** How one note is played. Kept apart from the score: changing it never changes the notation. */
export interface Expression { /** Loudness, 0..1. */ vel?: number; /** Milliseconds late (+) or early (−). */ push?: number }

export interface Chord { at: number; symbol: string }
export interface Phrase {
  id: string; name: string; bars: number; chords: Chord[];
  /** For a song that began as a recording: the beat of the recording this phrase was sung at. It keeps it wherever the phrase is moved to. */
  source?: number;
}
/** Sound that was recorded rather than written. The pack holds it as it is; nothing here can change what was sung. */
export interface Recording {
  id: string; sha256: string; sampleRate: number; channels: number; /** Samples per channel. */ length: number;
  bpm: number; /** Seconds from the start of the file to beat 0. */ lead: number;
  /** How it was made, e.g. the source file and the tool that separated it. */
  from: string;
}

/** What a renderer can do with an instrument. Only these things reach the render, so only these invalidate it. */
export interface Capabilities {
  /** `recording`: plays a stretch of a recording. Its notes are a description of the sound, not its cause. */
  kind: 'pitched' | 'kit' | 'recording';
  /** Follows the vowel of each syllable. */
  vowels: boolean;
  /** Sings words a listener can understand. Nothing in fold-synth does. */
  words: boolean;
  /** Lowest and highest playable note. */
  range: [number, number];
  /** Kit pieces by pitch. */
  pieces?: Record<string, string>;
}
export interface Instrument {
  id: string; name: string;
  /** Which renderer plays it (an adapter registered with the session). */
  renderer: string;
  params: Record<string, any>;
  capabilities: Capabilities;
  rights: { license: string; source: string; consent?: string; redistributable: boolean };
}
export interface Part {
  id: string; name: string; role: 'lead' | 'harmony' | 'bass' | 'percussion' | 'other';
  instrument: string;
  /** Mix: gain in dB, pan −1..1. Solo is a way of listening, not part of the song, so it isn't here. */
  gain: number; pan: number; mute: boolean;
  /** More than one singer on one line of the mixer, so notes may overlap. */
  poly?: boolean;
}

export interface PackDoc {
  format: typeof FORMAT; schema: number;
  id: string; title: string;
  composition: { key: string; bpm: number; beatsPerBar: number; /** Seconds before bar 1. */ lead: number };
  phrases: Record<string, Phrase>;
  /** Phrase ids in playing order. A phrase may appear more than once; it is the same phrase each time. */
  form: string[];
  parts: Part[];
  /** notes[part][phrase] */
  notes: Record<string, Record<string, Note[]>>;
  gaps: Record<string, Record<string, Gap[]>>;
  /** words[part][phrase], for songs that began as a recording. */
  words?: Record<string, Record<string, Word[]>>;
  /** performance[part][note id] */
  performance: Record<string, Record<string, Expression>>;
  instruments: Record<string, Instrument>;
  recordings?: Record<string, Recording>;
  /** Set when this pack was lifted out of another: which one, at which version, and which phrases. */
  clippedFrom?: { pack: string; doc: string; phrases: string[] };
  rights: { composition: string; lyrics: string; license: string; notes?: string };
}

// ---------- pitch and harmony ----------

const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const pitchName = (m: number): string => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
export const hz = (m: number): number => 440 * 2 ** ((m - 69) / 12);

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Pitch classes of a chord symbol (major, m, 7, m7, maj7, sus4, dim, aug, with an optional /bass); null if it isn't one. */
export function chordTones(symbol: string): number[] | null {
  const m = /^([A-G])([#b♯♭]?)(maj7|m7|m|7|sus4|dim|aug)?(?:\/([A-G])([#b♯♭]?))?$/.exec(symbol.trim()); if (!m) return null;
  const acc = (a: string) => (a === '#' || a === '♯' ? 1 : a ? -1 : 0), root = STEP[m[1]] + acc(m[2]);
  const iv = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], dim: [0, 3, 6], aug: [0, 4, 8] }[m[3] ?? '']!;
  const out = iv.map(i => (root + i + 12) % 12); if (m[4]) { const b = (STEP[m[4]] + acc(m[5]) + 12) % 12; if (!out.includes(b)) out.push(b); }
  return out;
}
export const chordAt = (p: Phrase, at: number): Chord | undefined => [...p.chords].sort((a, b) => a.at - b.at).filter(c => c.at <= at + 1e-9).pop();

// ---------- reading a document ----------

export const phraseBeats = (d: PackDoc, id: string): number => d.phrases[id].bars * d.composition.beatsPerBar;
/** Every playing of every phrase, in order, with the beat it starts on. */
export function playings(d: PackDoc): { index: number; phrase: string; beat: number; beats: number; bar: number }[] {
  let beat = 0; return d.form.map((phrase, index) => { const beats = phraseBeats(d, phrase), r = { index, phrase, beat, beats, bar: beat / d.composition.beatsPerBar + 1 }; beat += beats; return r; });
}
export const songBeats = (d: PackDoc): number => d.form.reduce((s, p) => s + phraseBeats(d, p), 0);
export const secondsAt = (d: PackDoc, beat: number): number => d.composition.lead + beat * 60 / d.composition.bpm;
export const notesOf = (d: PackDoc, part: string, phrase: string): Note[] => d.notes[part]?.[phrase] ?? [];
/** Is this part percussion, played or recorded? */
export const isKit = (d: PackDoc, p: Part): boolean => { const k = d.instruments[p.instrument].capabilities.kind; return k === 'kit' || (k === 'recording' && p.role === 'percussion'); };
/** Is this part's sound a recording? */
export const isRecording = (d: PackDoc, p: Part): boolean => d.instruments[p.instrument].capabilities.kind === 'recording';
export const partOf = (d: PackDoc, id: string): Part | undefined => d.parts.find(p => p.id === id);

/** Structural problems that would stop a document from being played or edited. Empty when sound. */
export function validate(d: PackDoc): string[] {
  const bad: string[] = [], ids = new Set<string>();
  if (d?.format !== FORMAT) return ['not a fold song pack'];
  if (d.schema !== SCHEMA) return [`schema ${d.schema} is not one this version reads (it reads ${SCHEMA})`];
  const { bpm, beatsPerBar } = d.composition;
  if (!(bpm >= 30 && bpm <= 260)) bad.push(`tempo ${bpm} is outside 30–260`);
  if (!Number.isInteger(beatsPerBar) || beatsPerBar < 2 || beatsPerBar > 12) bad.push(`${beatsPerBar} beats in a bar`);
  if (!d.form.length) bad.push('the song has no phrases in its order');
  for (const f of d.form) if (!d.phrases[f]) bad.push(`the order names phrase "${f}", which isn't in the pack`);
  for (const p of Object.values(d.phrases)) for (const c of p.chords) if (!chordTones(c.symbol)) bad.push(`${p.id}: can't read chord "${c.symbol}"`);
  for (const p of d.parts) {
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(p.id)) bad.push(`part id "${p.id}" must be lower-case letters, digits, - or _`);
    if (ids.has(p.id)) bad.push(`two parts are called "${p.id}"`); ids.add(p.id);
    const inst = d.instruments[p.instrument]; if (!inst) { bad.push(`${p.id} uses instrument "${p.instrument}", which isn't in the pack`); continue; }
    if (inst.capabilities.kind === 'recording') {
      const r = d.recordings?.[inst.params.recording]; if (!r) bad.push(`${p.id} plays recording "${inst.params.recording}", which isn't in the pack`);
      else if (r.bpm !== bpm) bad.push(`${p.id} was recorded at ${r.bpm} BPM and the song is at ${bpm}`);
      for (const f of d.form) if (d.phrases[f] && d.phrases[f].source === undefined) bad.push(`${p.id} is a recording, but phrase "${f}" doesn't say where in it to look`);
    }
    const seen = new Set<string>();
    for (const [ph, notes] of Object.entries(d.notes[p.id] ?? {})) {
      if (!d.phrases[ph]) { bad.push(`${p.id} has notes for unknown phrase "${ph}"`); continue; }
      for (const n of notes) { if (seen.has(n.id)) bad.push(`${p.id}: two notes share id ${n.id}`); seen.add(n.id); const r = noteProblem(d, p, ph, n, notes); if (r) bad.push(`${p.id}/${ph}/${n.id}: ${r}`); }
    }
  }
  return bad;
}

const onGrid = (x: number) => Math.abs(x / GRID - Math.round(x / GRID)) < 1e-6;
/** Why a note can't be where it is, or null. */
export function noteProblem(d: PackDoc, part: Part, phrase: string, n: Note, among: Note[]): string | null {
  const inst = d.instruments[part.instrument], len = phraseBeats(d, phrase);
  if (![n.at, n.dur, n.pitch].every(Number.isFinite)) return 'a note needs a position, a length and a pitch';
  if (!onGrid(n.at) || !onGrid(n.dur)) return `score positions and lengths are multiples of ${GRID} beat; finer timing belongs in the performance`;
  if (n.dur < GRID) return 'a note needs a length';
  if (n.at < 0 || n.at + n.dur > len + 1e-9) return `it doesn't fit in the phrase (${len} beats)`;
  if (!Number.isInteger(n.pitch)) return 'pitch must be a whole semitone';
  return pitchProblem(inst, n.pitch) ?? (part.poly && among.every(m => m.id === n.id || m.pitch !== n.pitch || m.at >= n.at + n.dur - 1e-9 || n.at >= m.at + m.dur - 1e-9) ? null : clash(inst, n, among));
}
export function pitchProblem(inst: Instrument, pitch: number): string | null {
  const c = inst.capabilities, [lo, hi] = c.range; if (c.kind === 'recording') return null;
  if (c.kind === 'kit') return c.pieces?.[pitch] ? null : `${inst.name} has no piece at ${pitch}`;
  return pitch < lo ? `${pitchName(pitch)} is below ${inst.name}'s lowest note, ${pitchName(lo)}` : pitch > hi ? `${pitchName(pitch)} is above ${inst.name}'s highest note, ${pitchName(hi)}` : null;
}
function clash(inst: Instrument, n: Note, among: Note[]): string | null {
  const kit = inst.capabilities.kind !== 'pitched' && (inst.capabilities.kind === 'kit' || !!inst.capabilities.pieces);
  const o = among.find(m => m.id !== n.id && (!kit || m.pitch === n.pitch) && m.at < n.at + n.dur - 1e-9 && n.at < m.at + m.dur - 1e-9);
  return o ? `it overlaps ${kit ? inst.capabilities.pieces?.[o.pitch] : pitchName(o.pitch)}${o.lyric ? ` “${o.lyric}”` : ''} at beat ${o.at + 1}; one performer sings one note at a time` : null;
}
