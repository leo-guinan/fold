import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../dist/esm/index.js';

// A synthetic song: 120 BPM (beat 0.5 s, bar 2 s), bar 1 at 1.0 s, an intro of 2 bars and a chorus of 4.
const fps = 30, dur = 14;
const song = {
  duration: dur, fps,
  tempo: { bpm: 120, beat: 0.5, beats_per_bar: 4, first_downbeat: 1.0 },
  sections: [{ name: 'intro', bar: 1, bars: 2, start: 1, end: 5 }, { name: 'C1', bar: 3, bars: 4, start: 5, end: 13 }],
  vocal: [[5.2, 6.8], [7.0, 9.0]],
  words: [['sys', 5.24, 5.5], ['tem', 5.52, 5.7], ['at', 5.74, 5.9], ['ic', 5.94, 6.2], ['cin', 7.03, 7.2], ['e', 7.26, 7.4], ['ma', 7.5, 7.7]],
  signals: { vocals: Array.from({ length: dur * fps }, (_, i) => (i / fps > 5.2 && i / fps < 6.8) || (i / fps > 7 && i / fps < 9) ? 0.8 : 0), kick: Array.from({ length: dur * fps }, (_, i) => ((i / fps - 1) % 0.5 + 0.5) % 0.5 < 0.1 ? 1 : 0) },
};

test('musical addresses become seconds', () => {
  const T = new F.TempoMap(song);
  assert.equal(T.at('1'), 1);
  assert.equal(T.at('C1:1'), 5);
  assert.equal(T.at('C1:2.3'), 8);
  assert.equal(T.at('C1:2.3.5'), 8.25);
  assert.equal(T.at({ section: 'C1', bar: 1, beat: 4 }), 6.5);
  assert.deepEqual(F.parseAddress('V1:3'), { section: 'V1', bar: 3, beat: 1, sub: 0 });
  assert.throws(() => T.at('nope:1'), /no section/);
});

test('snapping, the grid and where a time falls', () => {
  const T = new F.TempoMap(song);
  assert.equal(T.snap(5.1, 'bar'), 5);
  assert.equal(T.snap(5.9, 'bar', 'floor'), 5);
  assert.equal(T.snap(5.1, 'bar', 'ceil'), 7);
  assert.equal(T.snap(5.3, 'sixteenth'), 5.25);
  assert.equal(T.unit('phrase'), 8);
  assert.ok(T.onGrid(9, 'bar') && !T.onGrid(9.5, 'bar') && T.onGrid(9.5, 'beat'));
  assert.deepEqual(T.where(8.25), { section: 'C1', bar: 2, beat: 3, sub: 0.5, songBar: 4 });
  assert.equal(T.label(5), 'C1 · bar 1 · beat 1');
  assert.ok(Math.abs(T.phase(5.25, 'beat') - 0.5) < 1e-9);
});

test('a drifting tempo is followed beat by beat', () => {
  // beats every 0.5 s, then every 0.4 s from beat 8 on (the song speeds up); bar 1 at beat index 2
  const beats = []; let t = 0; for (let i = 0; i < 24; i++) { beats.push(+t.toFixed(4)); t += i < 8 ? 0.5 : 0.4; }
  const T = new F.TempoMap({ ...song, beats, tempo: { ...song.tempo, downbeat_index: 2 }, sections: [{ name: 'A', bar: 1, bars: 4, start: 1, end: 0 }] });
  assert.equal(T.at('1'), 1); assert.equal(T.at('A:2'), 3);
  assert.ok(Math.abs(T.at('A:3') - 4.8) < 1e-9);           // bar 3 starts at beat index 10: 4.0 + 2 × 0.4
  assert.ok(Math.abs(T.snap(4.75, 'beat') - 4.8) < 1e-9);
  assert.ok(Math.abs(T.span(4.8, 1) - 0.4) < 1e-9);
  assert.deepEqual(T.where(5.2), { section: 'A', bar: 3, beat: 2, sub: 0, songBar: 3 });
  assert.ok(Math.abs(T.timeOfBeat(T.beats(6.13)) - 6.13) < 1e-9);
  assert.ok(Math.abs(T.timeOfBeat(-3) + 0.5) < 1e-9);       // before the list: the edge tempo carries on
});

test('signals interpolate, follow the offset, and mute', () => {
  const S = new F.Signals(song, 5);
  assert.equal(S.level('vocals', 0.5), 0.8);
  assert.equal(S.level('vocals', 1.9), 0);
  assert.equal(S.level('missing', 1), 0);
  assert.ok(S.vocal(0.5) && !S.vocal(1.85));
  S.muted = true; assert.equal(S.level('vocals', 0.5), 0);
});

test('a board compiles to events with causes, and words snap to the grid', () => {
  const T = new F.TempoMap(song);
  const ev = F.compileBoard({
    rows: [{ at: 'C1:1', on: 'bar', op: 'SHOT', actor: 'camera', args: { shot: 'wide' } },
           { at: 'C1:1', on: 'bar', op: 'NOD', actor: 'borges', beats: 1, every: { unit: 'bar', until: 'C1:5' } }],
    lyrics: [{ from: 'C1:1', to: 'C1:5', op: 'INK', actor: 'leonardo' }],
  }, T, { offset: 4 });
  const shots = ev.filter(e => e.op === 'SHOT'), nods = ev.filter(e => e.op === 'NOD'), ink = ev.filter(e => e.op === 'INK');
  assert.equal(shots.length, 1); assert.equal(shots[0].t, 1);
  assert.deepEqual(nods.map(e => e.t), [1, 3, 5, 7]); assert.equal(nods[0].dur, 0.5);
  assert.equal(ink.length, 7);
  assert.equal(ink[0].t, 1.25); assert.equal(ink[0].cause.sung, 5.24);
  assert.deepEqual(ink.map(e => e.args.line), [0, 0, 0, 0, 1, 1, 1]);
  const real = F.compileBoard({ rows: [], lyrics: [{ from: 'C1:1', to: 'C1:5', op: 'INK', actor: 'leonardo', text: ['Systematic', 'cinema'] }] }, T, { offset: 4 });
  assert.deepEqual(real.map(e => [e.args.word, e.args.line]), [['Systematic', 0], ['cinema', 1]]);
  assert.ok(ev.every(e => e.cause && T.onGrid(e.t + 4, e.cause.unit)));
});

test('lyric text aligns to a transcript with extra, missing and misheard words', () => {
  assert.deepEqual(F.alignWords(['Every', 'door', 'a', 'thousand', 'more'], ['can', 'be', 'every', 'door', 'a', 'thousand', 'more']), [2, 3, 4, 5, 6]);
  assert.deepEqual(F.alignWords(['make', 'the', 'world', 'today'], ['make', 'the', 'world', 'stay']), [0, 1, 2, 3]);
  assert.deepEqual(F.alignWords(['a', 'b', 'c'], ['a', 'c']), [0, 0, 1]);
});

test('a world with onTheMusic refuses events without a cause or off their grid', () => {
  const T = new F.TempoMap(song);
  const W = new F.World({ initial: () => ({}), root: { id: 'stage', parent: null, x: 0, y: 0, w: 1, h: 1, lw: 1, lh: 1 }, rules: [F.onTheMusic(T, 4)], ops: { SHOT: {} } });
  const ok = W.emit({ t: 1, op: 'SHOT', actor: 'camera', frame: 'stage', cause: { kind: 'grid', unit: 'bar', label: '' } });
  const loose = W.emit({ t: 1.3, op: 'SHOT', actor: 'camera', frame: 'stage', cause: { kind: 'grid', unit: 'bar', label: '' } });
  const none = W.emit({ t: 3, op: 'SHOT', actor: 'camera', frame: 'stage' });
  assert.equal(ok.result, 'ok'); assert.equal(loose.result, 'denied'); assert.match(loose.reason, /bar grid/);
  assert.equal(none.result, 'denied'); assert.equal(none.reason, 'no musical cause');
  assert.equal(F.consistentReplay(W).pass, true);
});

test('music audits: cuts on the grid, gates, caused motion, density', () => {
  const T = new F.TempoMap(song), S = new F.Signals(song, 0);
  assert.equal(F.cutsOnTheGrid([5, 7, 9], T).pass, true);
  assert.equal(F.cutsOnTheGrid([5, 7.2], T).pass, false);
  const times = Array.from({ length: dur * fps }, (_, i) => i / fps);
  assert.equal(F.gatedBy('mouth', t => S.level('vocals', t), t => S.vocal(t), times).pass, true);
  assert.equal(F.gatedBy('mouth', t => S.level('kick', t), t => S.vocal(t), times).pass, false);
  const events = [{ t: 2, dur: 1, result: 'ok' }];
  assert.equal(F.motionHasCause(t => t < 2 ? 'a' : t < 3 ? String(Math.round(t * 30)) : 'b', events, times).pass, true);
  assert.equal(F.motionHasCause(t => t < 4 ? 'a' : 'b', events, times).pass, false);
  assert.equal(F.cutDensity([1, 2, 3, 4], 16, [6, 30]).pass, true);
});
