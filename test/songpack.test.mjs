// Fold Music: song packs, checked edits, the dependency graph, the built-in renderer, files, and the studio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
import { songpack as SP, TempoMap, compileBoard } from '../dist/esm/index.js';
import { compose } from '../studio/music/more-than-enough/score.mjs';
import { REPO, STUDIO, loadStore } from '../studio/lib/store.mjs';
import { pictureImpact } from '../studio/lib/music.mjs';
import { make } from '../studio/productions/more-than-enough/production.mjs';

const fresh = R => new SP.Session(new SP.SongPack(compose(), 'test'), R);
const base = fresh(); await base.render();
const warm = () => { const s = fresh(); for (const [k, v] of base.cache) s.cache.set(k, v); return s; };
const same = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)) === 0;
const rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
const set = (part, phrase, n, s) => ['NOTE.SET', { part, phrase, note: `${phrase}-${n}`, set: s }];

test('content ids are SHA-256 of sorted JSON', () => {
  for (const x of ['', 'abc', 'é'.repeat(99), 'a'.repeat(55), 'a'.repeat(64)]) assert.equal(SP.sha256(x), crypto.createHash('sha256').update(x).digest('hex'));
  assert.equal(SP.contentId({ a: 1, b: [2] }), SP.contentId({ b: [2], a: 1 }));
});

test('independent parts add up to the reference, and rendering again gives the same samples', async () => {
  const again = fresh(); await again.render(); for (const [k, v] of base.cache) assert.ok(same(v, again.cache.get(k)), k);
  const [L, R] = base.mix(), d = base.doc; let worst = 0;
  const G = d.parts.map(p => [base.stem(p.id), ...SP.levels(p)]);
  for (let i = 0; i < L.length; i++) { let l = 0, r = 0; for (const [x, a, b] of G) { l += x[i] * a; r += x[i] * b; } worst = Math.max(worst, Math.abs(l - L[i]), Math.abs(r - R[i])); }
  assert.ok(worst < 1 / 32768, `stems add up to the mix within one 16-bit step (worst ${worst})`);
  let peak = 0; for (const v of [...L, ...R]) peak = Math.max(peak, Math.abs(v)); assert.ok(peak > .3 && peak < 1, `peak ${peak}`);
});

test('every onset sounds where it is written', () => { // the plucked string has the sharpest attack, so it shows timing best
  const s = warm(); s.edit('INSTRUMENT', { part: 'bass', instrument: 'harp' });
  return s.render().then(() => {
    const x = s.stem('bass'), d = s.doc; for (const pl of SP.playings(d)) for (const n of d.notes.bass[pl.phrase]) {
      const i = Math.round(SP.secondsAt(d, pl.beat + n.at) * 48000), w = 960; assert.ok(rms(x.subarray(i, i + w)) > rms(x.subarray(i - w, i)) * 1.05, `${pl.phrase} ${n.id}`);
    }
  });
});

test('one note edit changes one note, and the sound only where that note is', async () => {
  const s = warm(), before = s.doc, r = s.edit(...set('tenor', 'have', 2, { pitch: 59 })), after = s.doc; assert.ok(r.ok);
  const flat = d => Object.entries(d.notes).flatMap(([p, x]) => Object.entries(x).flatMap(([ph, ns]) => ns.map(n => [`${p}/${ph}/${n.id}`, SP.canonical(n)]))), b = new Map(flat(before));
  assert.deepEqual(flat(after).filter(([k, v]) => b.get(k) !== v).map(x => x[0]), ['tenor/have/have-2']);
  assert.deepEqual(r.report.renders, { total: 20, reused: 19, rerender: 1, fromCache: 0 });
  const st = await s.render(); assert.equal(st.rendered, 1);
  for (const p of ['lead', 'alto', 'bass', 'kit']) assert.ok(same(s.stem(p), s.stem(p, 'base')), `${p} is untouched`);
  const x = s.stem('tenor'), y = s.stem('tenor', 'base'); let first = -1, end = -1; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { if (first < 0) first = i; end = i; }
  const t = SP.secondsAt(after, 16 + 1.5); assert.ok(Math.abs(first / 48000 - t) < .03, `first difference at ${first / 48000}, note at ${t}`);
  const i = Math.round((t + .1) * 48000); assert.ok(rms(x.subarray(i, i + 4800).map((v, j) => v - y[i + j])) > .02, 'the change is audible');
  assert.ok(end / 48000 < SP.secondsAt(after, 24) + SP.foldSynth.tail(after.instruments['choir-mid']) + .01);
});

test('an edit reaches across a phrase only where the instrument does', () => {
  const s = warm(), r = s.edit(...set('bass', 'leave', 8, { pitch: 45 })); // the low voice slides into the next phrase
  assert.deepEqual(r.report.nodes.filter(n => n.kind === 'render' && n.fate !== 'reused').map(n => [n.id, n.why[0]]), [['bass:leave', 'its notes changed'], ['bass:song', 'the note it slides in from changed']]);
  const q = warm(), r2 = q.edit(...set('alto', 'leave', 7, { pitch: 64 })); assert.equal(r2.report.renders.rerender, 1, 'the middle voice does not slide');
});

test('each layer is edited on its own', () => {
  const s = warm(), xml = SP.musicXml(s.doc);
  assert.equal(s.edit('PERFORM', { part: 'lead', note: 'leave-1', set: { vel: .4, push: 20 } }).report.renders.rerender, 1); assert.equal(SP.musicXml(s.doc), xml, 'playing it differently leaves the score alone');
  assert.equal(s.edit('MIX', { part: 'alto', set: { gain: -9 } }).report.renders.rerender, 0);
  assert.equal(s.edit(...set('lead', 'leave', 3, { lyric: 'night' })).report.renders.rerender, 0, 'same vowel, nothing to render');
  assert.equal(s.edit(...set('lead', 'leave', 3, { lyric: 'glow' })).report.renders.rerender, 1, 'new vowel');
  const notes = SP.canonical(s.doc.notes), r = s.edit('INSTRUMENT', { part: 'tenor', instrument: 'cello' }); assert.ok(r.ok); assert.equal(SP.canonical(s.doc.notes), notes, 'a new instrument keeps every note');
  assert.equal(s.edit(...set('tenor', 'leave', 3, { lyric: 'moon' })).report.renders.rerender, 0, 'a bowed string has no use for the lyric');
});

test('a phrase played twice is rendered once', async () => {
  const s = warm(), r = s.edit('FORM', { order: ['leave', 'song', 'have', 'have', 'enough'] }); assert.ok(r.ok); const st = await s.render();
  assert.ok(st.rendered <= 2, `${st.rendered} renders for a bar-for-bar repeat`); // only voices that slide hear a new neighbour
  assert.equal(s.songMap().sections[3].name, 'have-2');
  assert.deepEqual(r.report.nodes.filter(n => n.kind === 'render' && n.fate !== 'reused' && !n.cached).map(n => n.id), ['lead:have#2', 'bass:have#2'], 'the phrases that only moved are not called changed');
});

test('what the music refuses stays on record and changes nothing', () => {
  const s = warm(), id = SP.contentId(s.doc);
  for (const [op, a, why] of [
    [...set('lead', 'leave', 3, { dur: 2 }), /overlaps B4/], [...set('lead', 'leave', 7, { dur: 4 }), /doesn't fit/], [...set('bass', 'leave', 1, { pitch: 20 }), /below Low choir tone's lowest note/],
    [...set('lead', 'leave', 1, { dur: 1.3 }), /multiples of 0.25/], ['INSTRUMENT', { part: 'bass', instrument: 'glass-bells' }, /below Glass bells's lowest note/], ['INSTRUMENT', { part: 'bass', instrument: 'workshop-kit' }, /kit instrument/],
    ['CHORD', { phrase: 'leave', at: 0, symbol: 'H9' }, /can't read/], ['PERFORM', { part: 'lead', note: 'leave-1', set: { push: 200 } }, /60 ms/], ['RESTORE', { to: 'e99' }, /no version/], ['NOTE.SET', { part: 'lead', phrase: 'leave', note: 'leave-1', set: { id: 'x' } }, /can be set/],
  ]) { const r = s.edit(op, a); assert.equal(r.ok, false, op); assert.match(r.reason, why); }
  assert.equal(SP.contentId(s.doc), id); assert.equal(s.pack.refusals().length, 10); assert.equal(s.pack.versions().length, 1);
});

test('any version can be brought back, and bringing it back renders nothing', async () => {
  const s = warm(); s.edit(...set('lead', 'enough', 1, { pitch: 74 })); await s.render(); const v1 = s.pack.head; s.edit('TEMPO', { bpm: 100 }); await s.render();
  s.edit('RESTORE', { to: 'base' }); assert.equal(SP.contentId(s.doc), SP.contentId(s.pack.base)); assert.equal((await s.render()).rendered, 0); assert.ok(same(s.mix()[0], base.mix()[0]));
  assert.equal(s.pack.docAt(v1).notes.lead.enough[0].pitch, 74, 'the edited version is still there'); assert.equal(s.pack.versions().length, 4);
});

test('a pack goes out and comes back whole: score, sound, versions, refusals', async () => {
  const s = warm(); s.edit(...set('alto', 'song', 5, { pitch: 67 })); s.edit(...set('alto', 'song', 5, { dur: 4 })); s.edit('INSTRUMENT', { part: 'tenor', instrument: 'reed-organ' });
  for (const audio of [true, false]) {
    const F = await SP.packFiles(s, { audio }), r = SP.openPack(await SP.unzip(await SP.zip(F, 'x.fold')));
    assert.equal(SP.contentId(r.doc), SP.contentId(s.doc)); assert.deepEqual(r.pack.versions(), s.pack.versions()); assert.deepEqual(r.pack.refusals(), s.pack.refusals());
    const st = await r.render(); if (audio) assert.equal(st.rendered, 0, 'its sounds came with it'); assert.ok(same(SP.wav(r.mix()), SP.wav(s.mix()))); await r.render('base'); assert.ok(same(SP.wav(r.mix('base')), SP.wav(s.mix('base'))));
    r.edit('TEMPO', { bpm: 80 }); assert.equal(r.pack.head, 'e4', 'and it can go on being edited');
  }
});

test('a pack that was tampered with says so instead of opening', async () => {
  const F = await SP.packFiles(warm()), enc = x => new TextEncoder().encode(x), dec = x => new TextDecoder().decode(x);
  const notes = { ...F, 'parts/lead/notes.json': enc(dec(F['parts/lead/notes.json']).replace('"pitch": 71', '"pitch": 70')) }; assert.throws(() => SP.openPack(notes), /parts\/lead\/notes.json doesn't match/);
  const k = Object.keys(F).find(f => f.startsWith('renders/phrases/')), wav = F[k].slice(); wav[5000] ^= 1; assert.throws(() => SP.openPack({ ...F, [k]: wav }), /isn't the sound/);
});

test('written, inferred and missing notes are told apart, and correcting a guess makes it yours', async () => {
  const s = warm(); assert.deepEqual(SP.census(s.doc), { authored: 196, inferred: 0, gaps: 0 });
  assert.ok(s.edit('PART.ADD', { part: { id: 'h', name: 'H', role: 'harmony', instrument: 'choir-mid', gain: -4, pan: 0, mute: false }, notes: SP.suggestHarmony(s.doc, 'lead', 'choir-mid') }).ok);
  const d = s.doc; assert.equal(SP.census(d).inferred, 27); for (const ph of d.form) for (const n of d.notes.h[ph]) assert.ok(SP.chordTones(SP.chordAt(d.phrases[ph], n.at).symbol).includes(n.pitch % 12));
  const n = d.notes.h.leave[0]; s.edit('NOTE.SET', { part: 'h', phrase: 'leave', note: n.id, set: { pitch: n.pitch - 1 } }); assert.equal(SP.census(s.doc).inferred, 26);
});

test('unfolding reads a plucked line back, and marks everything it says as inferred', async () => {
  const s = warm(); s.edit('INSTRUMENT', { part: 'lead', instrument: 'harp' }); await s.render();
  const d = s.doc, u = SP.unfold(s.stem('lead'), { sampleRate: 48000, bpm: 92, lead: .5, beats: 32 }), truth = SP.playings(d).flatMap(p => d.notes.lead[p.phrase].map(n => `${n.at + p.beat}:${n.pitch}`));
  assert.ok(u.notes.filter(n => truth.includes(`${n.at}:${n.pitch}`)).length >= 25, 'pitch and onset of at least 25 of 27'); assert.ok(u.notes.every(n => n.origin.status === 'inferred' && n.origin.confidence > 0));
  const noise = Float32Array.from({ length: 48000 * 4 }, (_, i) => Math.sin(i * i * 1.7) * .3), z = SP.unfold(noise, { sampleRate: 48000, bpm: 120, lead: 0, beats: 8 }); assert.equal(z.notes.length, 0); assert.ok(z.gaps.length > 0, 'noise is a gap, not a guess');
});

test('a different renderer plugs in without changing the pack, and only its parts are sent to it', async () => {
  const calls = [], singer = { id: 'other', version: '7', describe: 'test', deterministic: false, tail: () => .2, async render(r) { calls.push(r.notes.map(n => n.lyric)); return new Int16Array(r.length).fill(100); } };
  const doc = compose(); doc.instruments.singer = { ...doc.instruments['choir-high'], id: 'singer', name: 'Singer', renderer: 'other', capabilities: { kind: 'pitched', vowels: false, words: true, range: [55, 84] } };
  const s = new SP.Session(new SP.SongPack(doc), { other: singer }); await s.render(); s.edit('INSTRUMENT', { part: 'lead', instrument: 'singer' }); await s.render();
  assert.equal(calls.length, 4); assert.deepEqual(calls[3], ['and', "it's", 'more', 'than', 'e-', 'nough.']);
  assert.equal(s.edit(...set('lead', 'leave', 3, { lyric: 'night' })).report.renders.rerender, 1, 'for an instrument that sings words, a word is a reason to render');
  assert.throws(() => SP.openPack({}), /no manifest/); const t = new SP.Session(new SP.SongPack(doc)); t.edit; assert.ok(t.planOf(), 'an unused instrument needs no renderer');
});

test('the song map is the score: exact beats, every word, levels that stay put', async () => {
  const m = base.songMap(), T = new TempoMap(m), d = base.doc; assert.equal(m.words.length, 26); assert.deepEqual(m.words.at(-1)[0], 'enough.');
  assert.ok(Math.abs(T.at('have:1') - SP.secondsAt(d, 16)) < 1e-5); assert.deepEqual(m.onsets.kick.length, 15);
  const ev = compileBoard({ rows: [], lyrics: [{ from: 'leave:1', to: 'enough:3', op: 'X', actor: 'a' }] }, T); assert.equal(ev.length, 26);
  const s = warm(); s.edit(...set('lead', 'have', 1, { pitch: 72 })); await s.render(); const n = s.songMap(), f = Math.floor(SP.secondsAt(d, 16) * 30) - 3;
  for (const ch of Object.keys(m.signals)) assert.deepEqual(n.signals[ch].slice(0, f), m.signals[ch].slice(0, f), `${ch} before the edit`);
});

test('the pack in the repository opens, is up to date with its score, and its audio can be remade exactly', async () => {
  const dir = path.join(STUDIO, 'music/more-than-enough/more-than-enough.fold'), F = {}; const walk = p => { for (const f of fs.readdirSync(p, { withFileTypes: true })) { const q = path.join(p, f.name); if (f.isDirectory()) walk(q); else F[path.relative(dir, q)] = new Uint8Array(fs.readFileSync(q)); } }; walk(dir);
  const s = SP.openPack(F); assert.equal(SP.contentId(s.pack.base), SP.contentId(compose())); await s.render(); const rc = JSON.parse(new TextDecoder().decode(F['renders/receipts.json']));
  assert.equal(SP.sha256(SP.wav(s.mix())), rc.sounds['renders/mix.wav'].sha256); assert.equal(SP.contentId(s.songMap()), SP.contentId(JSON.parse(fs.readFileSync(path.join(dir, '../song.map.json'), 'utf8'))));
});

test('a note in the song changes one shot of the picture; a mixer move changes none', async () => {
  const store = loadStore(), shots = async (op, a) => { const s = warm(); s.edit(op, a); return (await pictureImpact(song => make({ store, song }), s, 'base', s.pack.head)).filter(x => x.changed).map(x => x.shot); };
  assert.deepEqual(await shots(...set('tenor', 'song', 5, { pitch: 67 })), [2]); assert.deepEqual(await shots('MIX', { part: 'alto', set: { gain: -6 } }), []);
});

// ---------- songs that began as a recording ----------
const tape = () => { // two "stems" with known content: 4 bars at 120 BPM after a quarter-second lead
  const n = 48000 * 9, a = Float32Array.from({ length: n }, (_, i) => Math.sin(i * .03) * .3), b = Float32Array.from({ length: n }, (_, i) => Math.sin(i * .011) * .4), rights = { license: 'x', source: 'x', redistributable: false };
  const rec = id => ({ id, sha256: id.repeat(64), sampleRate: 48000, channels: 2, length: n, bpm: 120, lead: .25, from: 'test' }), I = id => ({ id: `rec-${id}`, name: 'The recording', renderer: 'recording', params: { recording: id, part: id }, capabilities: { kind: 'recording', vowels: false, words: false, range: [0, 127] }, rights });
  const P = (id, role) => ({ id, name: id, role, instrument: `rec-${id}`, gain: 0, pan: 0, mute: false, poly: true }), ph = k => ({ id: `p${k}`, name: `P${k}`, bars: 1, chords: [], source: k * 4 });
  const doc = { format: SP.FORMAT, schema: SP.SCHEMA, id: 'tape', title: 'Tape', composition: { key: 'C', bpm: 120, beatsPerBar: 4, lead: .25 }, phrases: { p0: ph(0), p1: ph(1), p2: ph(2), p3: ph(3) }, form: ['p0', 'p1', 'p2', 'p3'], parts: [P('a', 'lead'), P('b', 'other')], notes: { a: { p1: [{ id: 'n1', at: 0, dur: 1, pitch: 60, origin: { status: 'inferred', method: 'ear' } }] }, b: {} }, gaps: {}, performance: {}, words: { a: { p1: [{ at: .1, dur: .4, text: 'hey', how: 'heard' }] } }, instruments: { ...compose().instruments, 'rec-a': I('a'), 'rec-b': I('b') }, recordings: { a: rec('a'), b: rec('b') }, rights: { composition: 'x', lyrics: 'x', license: 'x' } };
  const s = new SP.Session(new SP.SongPack(doc)); s.addRecording('a', [a, a.map(v => -v)]); s.addRecording('b', [b, b]); return { s, a, b, doc };
};
test('a recorded song plays back as itself, in stereo, however it is cut into phrases', async () => {
  const { s, a, b } = tape(); await s.render(); const [L, R] = s.mix(); let w = 0; for (let i = 0; i < 48000 * 8.2; i++) w = Math.max(w, Math.abs(L[i] - a[i] - b[i]), Math.abs(R[i] + a[i] - b[i])); assert.ok(w < 4 / 32768, `worst ${w * 32768} steps`);
  assert.equal(s.songMap().words[0][0], 'hey'); assert.ok(Math.abs(s.songMap().words[0][1] - 2.3) < 1e-3);
});
test('phrases of a recording can be moved and repeated; it can be handed to an instrument and back; its tempo is its own', async () => {
  const { s, a } = tape(); assert.ok(s.edit('FORM', { order: ['p0', 'p2', 'p2'] }).ok); assert.equal((await s.render()).rendered, 0); const x = s.channels('a')[0], at = Math.round(3.5 * 48000), src = Math.round(5.5 * 48000); for (let i = 0; i < 9600; i += 97) assert.ok(Math.abs(x[at + i] - a[src + i]) < 2 / 32768);
  assert.match(s.edit('TEMPO', { bpm: 100 }).reason, /is a recording, sung at 120 BPM/); assert.match(s.edit('INSTRUMENT', { part: 'a', instrument: 'workshop-kit' }).reason, /kit instrument/); assert.match(s.edit('INSTRUMENT', { part: 'a', instrument: 'rec-b' }).reason, /another part/);
  s.edit('RESTORE', { to: 'base' }); const r = s.edit('INSTRUMENT', { part: 'a', instrument: 'harp' }); assert.deepEqual([r.ok, r.report.renders.rerender], [true, 1]); assert.ok(s.edit('INSTRUMENT', { part: 'a', instrument: 'rec-a' }).ok);
});
test('a section clipped out of a recorded song stands alone, sounds the same, keeps its pickup and says where it came from', async () => {
  const { s, a, b, doc } = tape(), c = SP.clip(doc, ['p1', 'p2'], { id: 'clip', title: 'Clip' }); c.composition.lead = .5; assert.deepEqual(c.clippedFrom.phrases, ['p1', 'p2']); assert.equal(c.clippedFrom.doc, SP.contentId(doc));
  const q = new SP.Session(new SP.SongPack(c)), from = 48000; for (const [id, x] of [['a', a], ['b', b]]) q.addRecording(id, [x.slice(from), id === 'a' ? x.slice(from).map(v => -v) : x.slice(from)], { from, exact: false });
  await q.render(); const L = q.mix()[0], off = Math.round(1.75 * 48000); for (let i = 1000; i < 48000 * 4.4; i += 53) assert.ok(Math.abs(L[i] - a[off + i] - b[off + i]) < 4 / 32768, `at ${i}`);
  const r = SP.openPack(await SP.unzip(await SP.zip(await SP.packFiles(q), 'x.fold'))); await r.render(); let w = 0; const M = r.mix()[0]; for (let i = 0; i < L.length; i++) w = Math.max(w, Math.abs(M[i] - L[i])); assert.ok(w < 4 / 32768, 'and round-trips with its recordings');
  const bare = SP.openPack(await SP.packFiles(q, { audio: false })); await assert.rejects(bare.render(), /isn't here/); void s;
});
