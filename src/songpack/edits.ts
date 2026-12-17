/** Editing is a log. Every change to a pack is an event in an ordinary fold World, checked against the
 * music before it counts. The document at any version is the fold of the log up to there, so the original is
 * never overwritten, a restored version is a new event, and a refused edit stays on record with its reason. */

import { World } from '../world.js';
import type { EngineEvent } from '../log.js';
import { canonical, contentId } from './hash.js';
import { chordTones, isKit, isRecording, noteProblem, notesOf, partOf, phraseBeats, pitchName, pitchProblem, validate, type Expression, type Gap, type Note, type PackDoc, type Part, type Instrument } from './schema.js';

export interface EditArgs {
  'NOTE.SET': { part: string; phrase: string; note: string; set: Partial<Pick<Note, 'at' | 'dur' | 'pitch' | 'lyric'>> };
  'NOTE.ADD': { part: string; phrase: string; note: Note };
  'NOTE.DELETE': { part: string; phrase: string; note: string };
  'PERFORM': { part: string; note: string; set: Expression };
  'INSTRUMENT': { part: string; instrument: string };
  'MIX': { part: string; set: Partial<Pick<Part, 'gain' | 'pan' | 'mute'>> };
  'TEMPO': { bpm: number };
  'CHORD': { phrase: string; at: number; symbol: string };
  'FORM': { order: string[] };
  'PART.ADD': { part: Part; notes: Record<string, Note[]>; gaps?: Record<string, Gap[]>; instrument?: Instrument };
  'PART.REMOVE': { part: string };
  'RESTORE': { to: string };
}
export type EditOp = keyof EditArgs;
export interface Version { /** 'base' or the event's id. */ id: string; n: number; op: EditOp | 'BASE'; label: string; doc: string; by: string; at?: string }
export interface Refusal { id: string; op: string; label: string; reason: string }
interface S { doc: PackDoc }
type Ev = EngineEvent;

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const find = (d: PackDoc, a: { part: string; phrase: string; note: string }) => notesOf(d, a.part, a.phrase).find(n => n.id === a.note);
const order = (ns: Note[]) => ns.sort((a, b) => a.at - b.at || a.pitch - b.pitch);
const pieceOr = (d: PackDoc, part: string, p: number) => { const i = d.instruments[partOf(d, part)?.instrument ?? '']; return i?.capabilities.pieces?.[p] ?? (i?.capabilities.kind === 'kit' ? String(p) : pitchName(p)); };

/** What an edit did, in words, read against the document it was applied to. */
export function describe(op: string, a: any, d: PackDoc): string {
  const P = (id: string) => partOf(d, id)?.name ?? id, H = (id: string) => d.phrases[id]?.name ?? id;
  switch (op) {
    case 'NOTE.SET': {
      const n = find(d, a), s = a.set, who = `${P(a.part)}, ${H(a.phrase)}`; if (!n) return `${who}: change a note that isn't there`;
      const w: string[] = [];
      if (s.pitch !== undefined && s.pitch !== n.pitch) w.push(`${pieceOr(d, a.part, n.pitch)} to ${pieceOr(d, a.part, s.pitch)}`);
      if (s.at !== undefined && s.at !== n.at) w.push(`beat ${n.at + 1} to ${s.at + 1}`);
      if (s.dur !== undefined && s.dur !== n.dur) w.push(`length ${n.dur} to ${s.dur}`);
      if (s.lyric !== undefined && s.lyric !== (n.lyric ?? '')) w.push(`“${n.lyric ?? ''}” to “${s.lyric}”`);
      return `${who}: ${w.join(', ') || 'no change'}`;
    }
    case 'NOTE.ADD': return `${P(a.part)}, ${H(a.phrase)}: add ${pieceOr(d, a.part, a.note.pitch)} at beat ${a.note.at + 1}`;
    case 'NOTE.DELETE': { const n = find(d, a); return `${P(a.part)}, ${H(a.phrase)}: delete ${n ? pieceOr(d, a.part, n.pitch) : 'a note'}`; }
    case 'PERFORM': return `${P(a.part)}: play ${a.note} ${[a.set.vel !== undefined && `at ${Math.round(a.set.vel * 100)}% loudness`, a.set.push !== undefined && (a.set.push ? `${Math.abs(a.set.push)} ms ${a.set.push > 0 ? 'late' : 'early'}` : 'on the beat')].filter(Boolean).join(', ')}`;
    case 'INSTRUMENT': return `${P(a.part)}: ${d.instruments[partOf(d, a.part)?.instrument ?? '']?.name ?? '?'} to ${d.instruments[a.instrument]?.name ?? a.instrument}`;
    case 'MIX': return `${P(a.part)}: ${Object.entries(a.set).map(([k, v]) => k === 'gain' ? `gain ${(+(v as number)).toFixed(1)} dB` : k === 'pan' ? `pan ${(+(v as number)).toFixed(2)}` : v ? 'mute' : 'unmute').join(', ')}`;
    case 'TEMPO': return `Tempo ${d.composition.bpm} to ${a.bpm}`;
    case 'CHORD': return `${H(a.phrase)}: chord at beat ${a.at + 1} to ${a.symbol}`;
    case 'FORM': return `Order: ${a.order.map(H).join(', ')}`;
    case 'PART.ADD': return `Add part ${a.part.name}`;
    case 'PART.REMOVE': return `Remove part ${P(a.part)}`;
    case 'RESTORE': return a.to === 'base' ? 'Restore the original' : `Restore ${a.to}`;
    default: return op;
  }
}

/** A pack being worked on: the immutable original plus the log of edits. */
export class SongPack {
  readonly world: World<S, Ev>;
  readonly base: PackDoc;
  private n = 0;
  constructor(base: PackDoc, readonly by = 'artist') {
    const bad = validate(base); if (bad.length) throw new Error('song pack invalid:\n  ' + bad.join('\n  '));
    this.base = clone(base);
    this.world = makeWorld(this.base);
  }
  /** Try an edit. Returns the event: 'ok' and the document has moved on, or 'denied' with a reason and it hasn't. */
  edit<K extends EditOp>(op: K, args: EditArgs[K], { by = this.by, at }: { by?: string; at?: string } = {}): Ev {
    const label = describe(op, args, this.doc);
    return this.world.emit({ t: ++this.n, dur: 0, op, actor: by, frame: 'song', args: clone(args), label, at });
  }
  /** The document now, or as it stood at a version. Treat it as read-only. */
  get doc(): PackDoc { return this.world.stateAt(this.n).doc; }
  docAt(version: string): PackDoc {
    if (version === 'base') return this.world.stateAt(0).doc;
    const e = this.world.log.find(version); if (!e || e.result === 'denied') throw new Error(`no version ${version}`);
    return this.world.stateAt(e.t).doc;
  }
  /** Every version, oldest first, starting with the original. */
  versions(): Version[] {
    const out: Version[] = [{ id: 'base', n: 0, op: 'BASE', label: 'Original', doc: contentId(this.base), by: this.by }];
    for (const e of this.world.log.events) if (e.result !== 'denied') out.push({ id: e.id, n: out.length, op: e.op as EditOp, label: String(e.label ?? e.op), doc: contentId(this.docAt(e.id)), by: e.actor, at: e.at as string | undefined });
    return out;
  }
  get head(): string { return this.world.log.events.filter(e => e.result !== 'denied').at(-1)?.id ?? 'base'; }
  refusals(): Refusal[] { return this.world.log.events.filter(e => e.result === 'denied').map(e => ({ id: e.id, op: e.op, label: String(e.label ?? e.op), reason: e.reason ?? '' })); }
  /** The log as plain data, and back. Loading replays every edit through the same checks. */
  history(): object[] { return this.world.log.inserted.map(e => ({ id: e.id, op: e.op, by: e.actor, label: e.label, args: e.args, result: e.result, ...(e.reason ? { reason: e.reason } : {}), ...(e.at ? { at: e.at } : {}) })); }
  static load(base: PackDoc, history: any[], by?: string): SongPack {
    const p = new SongPack(base, by);
    for (const h of history) {
      const e = p.edit(h.op, h.args, { by: h.by, at: h.at });
      if (e.id !== h.id || e.result !== h.result) throw new Error(`the history doesn't replay: edit ${h.id} (${h.label}) was recorded as ${h.result} but comes out ${e.result}${e.reason ? ` (${e.reason})` : ''}`);
    }
    return p;
  }
}

function makeWorld(base: PackDoc): World<S, Ev> {
  type Spec = { check?: (d: PackDoc, a: any, e: Ev) => string | null; apply: (s: S, a: any, e: Ev) => void };
  let W: World<S, Ev>;
  const needPart = (d: PackDoc, id: string) => (partOf(d, id) ? null : `there is no part "${id}"`);
  const needPhrase = (d: PackDoc, id: string) => (d.phrases[id] ? null : `there is no phrase "${id}"`);
  const specs: Record<EditOp, Spec> = {
    'NOTE.SET': {
      check: (d, a) => {
        const r = needPart(d, a.part) ?? needPhrase(d, a.phrase); if (r) return r;
        const n = find(d, a); if (!n) return `there is no note ${a.note} in that phrase`;
        if (Object.keys(a.set).some(k => !['at', 'dur', 'pitch', 'lyric'].includes(k))) return 'only position, length, pitch and lyric can be set on a note';
        if (canonical({ ...n, ...a.set }) === canonical(n)) return 'that is already how it is';
        return noteProblem(d, partOf(d, a.part)!, a.phrase, { ...n, ...a.set }, notesOf(d, a.part, a.phrase));
      },
      // a note a person has corrected is theirs: it stops being a guess
      apply: (s, a) => { const n = find(s.doc, a)!; Object.assign(n, a.set); if (n.lyric === '') delete n.lyric; n.origin = { status: 'authored' }; order(s.doc.notes[a.part][a.phrase]); },
    },
    'NOTE.ADD': {
      check: (d, a) => needPart(d, a.part) ?? needPhrase(d, a.phrase) ?? (Object.values(d.notes[a.part] ?? {}).flat().some(n => n.id === a.note.id) ? `note id ${a.note.id} is taken` : noteProblem(d, partOf(d, a.part)!, a.phrase, a.note, notesOf(d, a.part, a.phrase))),
      apply: (s, a) => { const L = ((s.doc.notes[a.part] ??= {})[a.phrase] ??= []); L.push(clone(a.note)); order(L); },
    },
    'NOTE.DELETE': {
      check: (d, a) => needPart(d, a.part) ?? needPhrase(d, a.phrase) ?? (find(d, a) ? null : `there is no note ${a.note} in that phrase`),
      apply: (s, a) => { const L = s.doc.notes[a.part][a.phrase]; L.splice(L.findIndex(n => n.id === a.note), 1); if (s.doc.performance[a.part]) delete s.doc.performance[a.part][a.note]; },
    },
    'PERFORM': {
      check: (d, a) => needPart(d, a.part) ?? (!Object.values(d.notes[a.part] ?? {}).flat().some(n => n.id === a.note) ? `there is no note ${a.note}`
        : a.set.vel !== undefined && !(a.set.vel >= 0 && a.set.vel <= 1) ? 'loudness runs from 0 to 1' : a.set.push !== undefined && !(Math.abs(a.set.push) <= 60) ? 'timing can move a note by at most 60 ms; more than that is a different rhythm' : null),
      apply: (s, a) => { const P = (s.doc.performance[a.part] ??= {}); P[a.note] = { ...P[a.note], ...a.set }; },
    },
    'INSTRUMENT': {
      check: (d, a) => {
        const r = needPart(d, a.part); if (r) return r;
        const p = partOf(d, a.part)!, from = d.instruments[p.instrument], to = d.instruments[a.instrument]; if (!to) return `there is no instrument "${a.instrument}" in the pack`;
        if (p.instrument === a.instrument) return 'that is already how it is';
        if (to.capabilities.kind === 'recording') return to.params.part === a.part ? null : `${to.name} is a recording of another part`;
        const was = isKit(d, p) ? 'kit' : 'pitched'; void from;
        if (was !== to.capabilities.kind) return `${to.name} is a ${to.capabilities.kind} instrument and ${p.name} is a ${was} part`;
        for (const n of Object.values(d.notes[a.part] ?? {}).flat()) { const x = pitchProblem(to, n.pitch); if (x) return x; }
        return null;
      },
      apply: (s, a) => { partOf(s.doc, a.part)!.instrument = a.instrument; },
    },
    'MIX': {
      check: (d, a) => needPart(d, a.part) ?? (a.set.gain !== undefined && !(a.set.gain >= -60 && a.set.gain <= 12) ? 'gain runs from −60 to +12 dB' : a.set.pan !== undefined && !(Math.abs(a.set.pan) <= 1) ? 'pan runs from −1 to 1' : null),
      apply: (s, a) => { const p = partOf(s.doc, a.part)!; for (const k of ['gain', 'pan', 'mute'] as const) if (a.set[k] !== undefined) (p as any)[k] = a.set[k]; },
    },
    'TEMPO': { check: (d, a) => { const r = d.parts.find(p => isRecording(d, p)); return r ? `${r.name} is a recording, sung at ${d.composition.bpm} BPM. Give it an instrument first, or keep the tempo` : a.bpm >= 30 && a.bpm <= 260 ? null : 'tempo runs from 30 to 260'; }, apply: (s, a) => { s.doc.composition.bpm = a.bpm; } },
    'CHORD': {
      check: (d, a) => needPhrase(d, a.phrase) ?? (!chordTones(a.symbol) ? `can't read "${a.symbol}" as a chord (try G, Em, D7, C/E)` : !(a.at >= 0 && a.at < phraseBeats(d, a.phrase)) ? 'that beat is outside the phrase' : null),
      apply: (s, a) => { const C = s.doc.phrases[a.phrase].chords, c = C.find(c => c.at === a.at); if (c) c.symbol = a.symbol; else { C.push({ at: a.at, symbol: a.symbol }); C.sort((x, y) => x.at - y.at); } },
    },
    'FORM': { check: (d, a) => (!a.order.length ? 'the song needs at least one phrase' : a.order.map((p: string) => needPhrase(d, p)).find(Boolean) ?? null), apply: (s, a) => { s.doc.form = [...a.order]; } },
    'PART.ADD': {
      check: (d, a) => {
        if (partOf(d, a.part.id)) return `there is already a part "${a.part.id}"`;
        const t = clone(d); put(t, a); return validate(t)[0] ?? null;
      },
      apply: (s, a) => put(s.doc, clone(a)),
    },
    'PART.REMOVE': {
      check: (d, a) => needPart(d, a.part) ?? (d.parts.length < 2 ? 'a song needs at least one part' : null),
      apply: (s, a) => { s.doc.parts = s.doc.parts.filter(p => p.id !== a.part); delete s.doc.notes[a.part]; delete s.doc.gaps[a.part]; delete s.doc.performance[a.part]; },
    },
    'RESTORE': {
      check: (_d, a, e) => { if (a.to === 'base') return null; const v = W.log.find(a.to); return v && v.result !== 'denied' && v.t < e.t ? null : `there is no version ${a.to}`; },
      apply: (s, a) => { s.doc = clone(W.stateAt(a.to === 'base' ? 0 : W.log.find(a.to)!.t).doc); },
    },
  };
  const put = (d: PackDoc, a: EditArgs['PART.ADD']) => {
    d.parts.push(a.part); d.notes[a.part.id] = a.notes; if (a.gaps) d.gaps[a.part.id] = a.gaps;
    if (a.instrument && !d.instruments[a.instrument.id]) d.instruments[a.instrument.id] = a.instrument;
  };
  W = new World<S, Ev>({
    initial: () => ({ doc: clone(base) }), root: { id: 'song', parent: null, x: 0, y: 0, w: 1, h: 1, lw: 1, lh: 1 } as any,
    ops: Object.fromEntries(Object.entries(specs).map(([op, sp]) => [op, {
      check: (s: S, e: Ev) => sp.check?.(s.doc, e.args, e) ?? null,
      apply: (s: S, e: Ev) => sp.apply(s, e.args, e),
    }])),
    rules: [(_s, e) => (e.op in specs ? undefined : `nobody knows how to ${e.op}`)],
  });
  return W;
}
