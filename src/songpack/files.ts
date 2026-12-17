/** Song packs as files. The pack folder is plain JSON plus standard formats (MusicXML, MIDI, WAV), so it can
 * be read, diffed and used without this code.
 *
 * The layer files (composition, parts, instruments, timeline) are the document, split up for people and other
 * tools. The history is the original plus every edit. Loading replays the history and checks that it arrives
 * at exactly what the layer files say; if a file was changed by hand, it says which. MusicXML and MIDI are
 * written for other software and never read back: they can't hold everything a pack does. */

import { encodeWav } from '../sound.js';
import { SongPack } from './edits.js';
import { canonical, contentId, sha256 } from './hash.js';
import { chordTones, isKit, isRecording, notesOf, playings, SCHEMA, songBeats, type Note, type PackDoc } from './schema.js';
import { Session } from './session.js';
import { SAMPLE_RATE } from './graph.js';
import type { Renderers } from './graph.js';

export type Files = Record<string, Uint8Array>;
const enc = (s: string) => new TextEncoder().encode(s), dec = (b: Uint8Array) => new TextDecoder().decode(b), J = (v: unknown) => enc(JSON.stringify(v, null, 1) + '\n');
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// ---------- audio ----------

/** 16-bit samples as a mono WAV, exactly as they are. */
export function pcmWav(x: Int16Array, sr = SAMPLE_RATE): Uint8Array {
  const out = wav([new Float32Array(x.length)], sr), v = new DataView(out.buffer); for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, x[i], true); return out;
}
export function wav(ch: Float32Array[], sr = SAMPLE_RATE): Uint8Array { return new Uint8Array(encodeWav({ numberOfChannels: ch.length, length: ch[0].length, sampleRate: sr, getChannelData: c => ch[c] }, null).wav); }
/** The channels of a 16-bit WAV, as `wav` writes it. */
function readWav(b: Uint8Array): Float32Array[] { const C = new DataView(b.buffer, b.byteOffset).getUint16(22, true), x = readPcm(b), n = x.length / C; return Array.from({ length: C }, (_, c) => { const y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = x[i * C + c] / 32767; return y; }); }
/** The samples of a 16-bit mono WAV written by `pcmWav`. */
function readPcm(b: Uint8Array): Int16Array { const s = b.slice(44); return new Int16Array(s.buffer, 0, s.length >> 1); }

// ---------- MusicXML ----------

const DIV = 4, TYPES: [number, string, boolean][] = [[16, 'whole', false], [12, 'half', true], [8, 'half', false], [6, 'quarter', true], [4, 'quarter', false], [3, 'eighth', true], [2, 'eighth', false], [1, '16th', false]];
const SHARPS: Record<string, number> = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, 'F#': 6 };
/** The score as MusicXML 4.0. Notation only: expression, instruments and mix have no place in it. */
export function musicXml(d: PackDoc): string {
  const bpb = d.composition.beatsPerBar, P = playings(d), bars = songBeats(d) / bpb, minor = d.composition.key.endsWith('m'), tonic = d.composition.key.replace(/m$/, ''), fifths = (SHARPS[tonic] ?? 0) - (minor ? 3 : 0);
  const spell = (m: number) => { const t = fifths >= 0 ? ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] : ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], n = t[((m % 12) + 12) % 12]; return `<step>${n[0]}</step>${n[1] ? `<alter>${n[1] === '#' ? 1 : -1}</alter>` : ''}<octave>${Math.floor(m / 12) - 1}</octave>`; };
  const out = [`<?xml version="1.0" encoding="UTF-8"?>`, `<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">`,
    `<score-partwise version="4.0"><work><work-title>${esc(d.title)}</work-title></work><identification><rights>${esc(d.rights.license)}</rights><encoding><software>fold song pack ${SCHEMA}</software></encoding></identification><part-list>`,
    ...d.parts.map((p, i) => `<score-part id="P${i + 1}"><part-name>${esc(p.name)}</part-name></score-part>`), `</part-list>`];
  d.parts.forEach((p, pi) => {
    const kit = isKit(d, p), notes = P.flatMap(pl => notesOf(d, p.id, pl.phrase).map(n => ({ ...n, at: n.at + pl.beat })));
    const low = notes.length && !kit ? notes.reduce((s, n) => s + n.pitch, 0) / notes.length < 57 : false; let hyphen = false;
    out.push(`<part id="P${pi + 1}">`);
    for (let b = 0; b < bars; b++) {
      const b0 = b * bpb, b1 = b0 + bpb, pl = P.find(x => b0 >= x.beat && b0 < x.beat + x.beats)!; out.push(`<measure number="${b + 1}">`);
      if (!b) out.push(`<attributes><divisions>${DIV}</divisions><key><fifths>${fifths}</fifths><mode>${minor ? 'minor' : 'major'}</mode></key><time><beats>${bpb}</beats><beat-type>4</beat-type></time><clef>${kit ? '<sign>percussion</sign>' : low ? '<sign>F</sign><line>4</line>' : '<sign>G</sign><line>2</line>'}</clef></attributes>`);
      if (!pi && !b) out.push(`<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${d.composition.bpm}</per-minute></metronome></direction-type><sound tempo="${d.composition.bpm}"/></direction>`);
      if (!pi && pl.beat === b0) out.push(`<direction placement="above"><direction-type><rehearsal>${esc(d.phrases[pl.phrase].name)}</rehearsal></direction-type></direction>`);
      const chords = pi ? [] : d.phrases[pl.phrase].chords.map(c => ({ ...c, at: c.at + pl.beat })).filter(c => c.at >= b0 && c.at < b1 && chordTones(c.symbol));
      const harmonies = (upto: number) => { while (chords.length && chords[0].at < upto) out.push(harmony(chords.shift()!.symbol)); };
      let x = b0; const onsets = [...new Set(notes.filter(n => n.at < b1 && n.at + n.dur > b0).map(n => Math.max(n.at, b0)))].sort((m, n) => m - n);
      const emit = (from: number, to: number, body: (n: number, first: boolean, last: boolean) => string) => { let left = Math.round((to - from) * DIV), first = true; while (left > 0) { const [v, type, dot] = TYPES.find(q => q[0] <= left)!; left -= v; out.push(body(v, first, left === 0).replace('%T', `<duration>${v}</duration>`).replace('%Y', `<type>${type}</type>${dot ? '<dot/>' : ''}`)); first = false; } };
      onsets.forEach((o, oi) => {
        if (o > x) { harmonies(o); emit(x, o, () => `<note><rest/>%T%Y</note>`); } harmonies(o + 1e-6);
        const here = notes.filter(n => Math.max(n.at, b0) === o && n.at < b1 && n.at + n.dur > b0), end = Math.min(b1, onsets[oi + 1] ?? b1, kit ? Infinity : Math.max(...here.map(n => n.at + n.dur))); x = Math.min(end, Math.max(...here.map(n => Math.min(b1, n.at + n.dur))));
        here.forEach((n, hi) => emit(o, x, (_v, first, last) => {
          const starts = first && n.at >= b0, ends = kit || (last && n.at + n.dur <= b1 + 1e-9), ties = kit ? '' : `${starts ? '' : '<tie type="stop"/>'}${ends ? '' : '<tie type="start"/>'}`; let ly = '';
          if (starts && n.lyric && !kit) { const more = n.lyric.endsWith('-'); ly = `<lyric><syllabic>${more ? (hyphen ? 'middle' : 'begin') : hyphen ? 'end' : 'single'}</syllabic><text>${esc(n.lyric.replace(/-$/, ''))}</text></lyric>`; hyphen = more; }
          return `<note>${hi ? '<chord/>' : ''}${kit ? '<unpitched><display-step>' + ({ 36: 'F', 39: 'C', 54: 'A' } as any)[n.pitch] + '</display-step><display-octave>' + (n.pitch === 36 ? 4 : 5) + '</display-octave></unpitched>' : `<pitch>${spell(n.pitch)}</pitch>`}%T${ties}%Y${ties ? `<notations>${ties.replace(/<tie /g, '<tied ')}</notations>` : ''}${ly}</note>`;
        }));
      });
      harmonies(b1); if (x < b1) emit(x, b1, () => `<note><rest/>%T%Y</note>`); out.push('</measure>');
    }
    out.push('</part>');
  });
  return out.join('\n') + '\n</score-partwise>\n';
}
function harmony(s: string): string {
  const m = /^([A-G])([#b♯♭]?)(maj7|m7|m|7|sus4|dim|aug)?(?:\/([A-G])([#b♯♭]?))?$/.exec(s)!, alt = (a: string) => (a ? (a === '#' || a === '♯' ? 1 : -1) : 0);
  const kind = { '': 'major', m: 'minor', '7': 'dominant', m7: 'minor-seventh', maj7: 'major-seventh', sus4: 'suspended-fourth', dim: 'diminished', aug: 'augmented' }[m[3] ?? '']!;
  return `<harmony><root><root-step>${m[1]}</root-step>${m[2] ? `<root-alter>${alt(m[2])}</root-alter>` : ''}</root><kind>${kind}</kind>${m[4] ? `<bass><bass-step>${m[4]}</bass-step>${m[5] ? `<bass-alter>${alt(m[5])}</bass-alter>` : ''}</bass>` : ''}</harmony>`;
}

// ---------- MIDI ----------

/** Standard MIDI file, one track per part, with tempo, lyrics, loudness and the performance's own timing. */
export function midi(d: PackDoc): Uint8Array {
  const Q = 480, bpm = d.composition.bpm, vl = (n: number) => { const o = [n & 127]; while (n >>= 7) o.unshift((n & 127) | 128); return o; }, txt = (t: number, s: string) => { const b = [...enc(s)]; return [255, t, ...vl(b.length), ...b]; };
  const chunk = (id: string, b: number[]) => [...enc(id), b.length >>> 24, b.length >>> 16 & 255, b.length >>> 8 & 255, b.length & 255, ...b];
  const track = (ev: [number, number, number[]][]) => { ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let t = 0; const o: number[] = []; for (const [at, , b] of ev) { o.push(...vl(at - t), ...b); t = at; } o.push(0, 255, 47, 0); return chunk('MTrk', o); };
  const us = Math.round(6e7 / bpm), trks = [track([[0, 0, txt(3, d.title)], [0, 1, [255, 81, 3, us >> 16 & 255, us >> 8 & 255, us & 255]], [0, 2, [255, 88, 4, d.composition.beatsPerBar, 2, 24, 8]]])];
  let free = 0;
  for (const p of d.parts) {
    const kit = isKit(d, p), ch = kit ? 9 : (free === 9 && free++, free++) % 16, ev: [number, number, number[]][] = [[0, 0, txt(3, p.name)]];
    for (const pl of playings(d)) for (const n of notesOf(d, p.id, pl.phrase)) {
      const ex = d.performance[p.id]?.[n.id] ?? {}, a = Math.max(0, Math.round((pl.beat + n.at + (ex.push ?? 0) / 1000 * bpm / 60) * Q)), z = a + Math.max(1, Math.round(n.dur * Q * .97));
      if (n.lyric) ev.push([a, 1, txt(5, n.lyric)]); ev.push([a, 2, [144 | ch, n.pitch, Math.max(1, Math.round((ex.vel ?? .75) * 127))]], [z, 0, [128 | ch, n.pitch, 0]]);
    }
    trks.push(track(ev));
  }
  return new Uint8Array([...chunk('MThd', [0, 1, trks.length >> 8, trks.length & 255, Q >> 8, Q & 255]), ...trks.flat()]);
}
/** The lead's words, one phrase to a line. */
export function lyricSheet(d: PackDoc): string {
  if (d.words) return playings(d).map(p => d.parts.flatMap(q => d.words![q.id]?.[p.phrase] ?? []).sort((a, b) => a.at - b.at).map(w => w.text).join(' ')).filter(Boolean).join('\n') + '\n';
  const lead = d.parts.find(p => p.role === 'lead') ?? d.parts[0];
  return d.form.map(ph => notesOf(d, lead.id, ph).map((n: Note) => n.lyric).filter(Boolean).join(' ').replace(/- /g, '')).join('\n') + '\n';
}

// ---------- the pack folder ----------

/** The document, split into its layers. */
function layers(d: PackDoc): Record<string, unknown> {
  const out: Record<string, unknown> = {
    'composition/tempo.json': d.composition, 'timeline/phrases.json': d.phrases, ...(d.recordings ? { 'recordings/recordings.json': d.recordings } : {}), ...(d.clippedFrom ? { 'history/clipped-from.json': d.clippedFrom } : {}), 'timeline/arrangement.json': { order: d.form, parts: d.parts.map(p => p.id) }, 'instruments/profiles.json': d.instruments,
  };
  for (const p of d.parts) { out[`parts/${p.id}/part.json`] = p; out[`parts/${p.id}/notes.json`] = { notes: d.notes[p.id] ?? {}, gaps: d.gaps[p.id] ?? {}, ...(d.words?.[p.id] ? { words: d.words[p.id] } : {}) }; out[`parts/${p.id}/performance.json`] = d.performance[p.id] ?? {}; }
  return out;
}
/** A pack as files. `audio: false` leaves the sound out and declares it instead: what makes it, and its hash. */
export async function packFiles(s: Session, { audio = true, at }: { audio?: boolean; at?: string } = {}): Promise<Files> {
  const d = s.doc, F: Files = {}; await s.render('base'); await s.render();
  for (const [f, v] of Object.entries(layers(d))) F[f] = J(v);
  F['composition/score.musicxml'] = enc(musicXml(d)); F['composition/score.mid'] = midi(d); F['composition/lyrics.txt'] = enc(lyricSheet(d));
  const A: Files = { 'renders/reference.wav': wav(s.mix('base')), 'renders/mix.wav': wav(s.mix()) }, P = s.planOf(), B = s.planOf('base');
  for (const p of d.parts) A[`parts/${p.id}/stem.wav`] = wav(s.channels(p.id));
  const kept = new Map<string, string>(); for (const r of [...P.renders, ...B.renders]) if (r.key !== 'silence' && !r.slice && !kept.has(r.key)) { kept.set(r.key, r.part); A[`renders/phrases/${r.key}.wav`] = pcmWav(s.cache.get(r.key)!); }
  const here: Record<string, { file: string; from: number; exact: boolean }> = {};
  for (const id of Object.keys(d.recordings ?? {})) { const t = s.recording(id); if (t) { const file = `recordings/${id}.wav`; here[id] = { file, from: t.from, exact: t.exact }; A[file] = wav(t.ch); } }
  if (audio) Object.assign(F, A);
  const sounds = Object.fromEntries(Object.entries(A).map(([f, b]) => [f, { sha256: sha256(b), bytes: b.length, included: audio }])), used = [...new Set(d.parts.filter(p => !isRecording(d, p)).map(p => d.instruments[p.instrument].renderer))];
  F['renders/receipts.json'] = J({
    sampleRate: SAMPLE_RATE, renderers: used.map(id => { const r = s.renderers[id]; return { id, version: r.version, deterministic: r.deterministic, describe: r.describe }; }), sounds,
    ...(audio ? {} : { note: 'The audio is not in this folder. The renderers above remake it exactly from the pack; check the result against these hashes.' }),
    ...(audio && d.recordings ? { recordings: here } : {}),
    plan: { renders: P.renders.map(r => ({ id: r.id, key: r.key, phrase: r.phrase, inputs: r.inputs, ...(r.context ? { context: r.context } : {}) })), stems: P.stems, mix: P.mix },
  });
  F['history/revisions.json'] = J({ original: s.pack.base, by: s.pack.by, edits: s.pack.history(), versions: s.pack.versions().map(({ id, label, doc }) => ({ id, label, doc })) });
  F['history/provenance.json'] = J({ rights: d.rights, instruments: Object.fromEntries(Object.values(d.instruments).map(i => [i.id, i.rights])), notes: census(d) });
  const files = Object.fromEntries(Object.entries(F).sort(([a], [b]) => (a < b ? -1 : 1)).map(([f, b]) => [f, sha256(b)]));
  F['manifest.json'] = J({ format: d.format, schema: d.schema, id: d.id, title: d.title, rights: d.rights, head: s.pack.head, doc: contentId(d), original: contentId(s.pack.base), audio: audio ? 'included' : 'reproducible from the pack', ...(at ? { written: at } : {}), files });
  return F;
}
/** How much of the score was written, how much was worked out by a tool, and how much is missing. */
export function census(d: PackDoc): { authored: number; inferred: number; gaps: number } {
  const all = Object.values(d.notes).flatMap(x => Object.values(x).flat());
  return { authored: all.filter(n => n.origin.status === 'authored').length, inferred: all.filter(n => n.origin.status === 'inferred').length, gaps: Object.values(d.gaps).flatMap(x => Object.values(x).flat()).length };
}

/** Open a pack from its files. Every check that fails stops the load and says what is wrong. */
export function openPack(F: Files, renderers?: Renderers): Session {
  const need = (f: string) => { if (!F[f]) throw new Error(`the pack has no ${f}`); try { return JSON.parse(dec(F[f])); } catch { throw new Error(`${f} isn't readable JSON`); } };
  const man = need('manifest.json'); if (man.format !== 'fold-song-pack') throw new Error('this is not a fold song pack'); if (man.schema !== SCHEMA) throw new Error(`this pack uses schema ${man.schema}; this version reads ${SCHEMA}`);
  const h = need('history/revisions.json'), pack = SongPack.load(h.original, h.edits, h.by), d = pack.doc;
  for (const [f, v] of Object.entries(layers(d))) if (canonical(need(f)) !== canonical(v)) throw new Error(`${f} doesn't match the pack's history. It was changed outside the pack; make the change as an edit instead.`);
  if (contentId(d) !== man.doc) throw new Error('the manifest names a different version of the song than the history arrives at');
  const s = new Session(pack, renderers), rc = need('renders/receipts.json');
  for (const [f, b] of Object.entries(F)) { const m = /^renders\/phrases\/([0-9a-f]+)\.wav$/.exec(f); if (!m) continue; if (rc.sounds?.[f]?.sha256 !== sha256(b)) throw new Error(`${f} isn't the sound the pack says it is`); s.cache.set(m[1], readPcm(b)); }
  for (const [id, r] of Object.entries(rc.recordings ?? {}) as [string, any][]) { const b = F[r.file]; if (!b || rc.sounds?.[r.file]?.sha256 !== sha256(b)) throw new Error(`${r.file} isn't the sound the pack says it is`); s.addRecording(id, readWav(b), r); }
  return s;
}

// ---------- one file ----------

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = (b: Uint8Array) => { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
async function pipe(b: Uint8Array, s: any): Promise<Uint8Array> { return new Uint8Array(await new Response(new Blob([b as any]).stream().pipeThrough(s)).arrayBuffer()); }
/** Files as an ordinary zip, under one folder. */
export async function zip(F: Files, folder: string): Promise<Uint8Array> {
  const parts: Uint8Array[] = [], dir: Uint8Array[] = []; let off = 0, size = 0, count = 0;
  for (const [f, raw] of Object.entries(F)) {
    const name = enc(`${folder}/${f}`), z = await pipe(raw, new (globalThis as any).CompressionStream('deflate-raw')), h = new DataView(new ArrayBuffer(46)), c = crc(raw);
    const common = (o: number) => { h.setUint16(o, 20, true); h.setUint16(o + 2, 0x800, true); h.setUint16(o + 4, 8, true); h.setUint16(o + 6, 0, true); h.setUint16(o + 8, 0x21, true); h.setUint32(o + 10, c, true); h.setUint32(o + 14, z.length, true); h.setUint32(o + 18, raw.length, true); h.setUint16(o + 22, name.length, true); };
    h.setUint32(0, 0x04034b50, true); common(4); const local = new Uint8Array(h.buffer.slice(0, 30)); parts.push(local, name, z);
    const g = new DataView(new ArrayBuffer(46)), src = new Uint8Array(h.buffer, 4, 24), dst = new Uint8Array(g.buffer); g.setUint32(0, 0x02014b50, true); g.setUint16(4, 20, true); dst.set(src, 6); g.setUint16(30, 0, true); g.setUint32(42, off, true);
    dir.push(dst, name); size += 46 + name.length; off += 30 + name.length + z.length; count++;
  }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, count, true); e.setUint16(10, count, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  const all = [...parts, ...dir, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((n, b) => n + b.length, 0)); let o = 0; for (const b of all) { out.set(b, o); o += b.length; } return out;
}
/** Read a pack zip. The folder it sits in, and anything a computer added beside it, is ignored. */
export async function unzip(b: Uint8Array): Promise<Files> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), all: Files = {}; let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error("that file isn't a zip");
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    const how = v.getUint16(p + 10, true), sum = v.getUint32(p + 16, true), csize = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), name = dec(b.subarray(p + 46, p + 46 + n)), at = v.getUint32(p + 42, true); p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (name.endsWith('/')) continue; const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = b.subarray(s, s + csize);
    if (how !== 0 && how !== 8) throw new Error(`${name} is compressed in a way this can't read`);
    const x = how ? await pipe(raw, new (globalThis as any).DecompressionStream('deflate-raw')) : raw.slice(); if (crc(x) !== sum) throw new Error(`${name} is damaged`); all[name] = x;
  }
  const man = Object.keys(all).filter(f => /(^|\/)manifest\.json$/.test(f) && !f.startsWith('__MACOSX')).sort((x, y) => x.length - y.length)[0]; if (!man) throw new Error('there is no song pack in that zip');
  const root = man.slice(0, -'manifest.json'.length); return Object.fromEntries(Object.entries(all).filter(([f]) => f.startsWith(root)).map(([f, x]) => [f.slice(root.length), x]));
}
