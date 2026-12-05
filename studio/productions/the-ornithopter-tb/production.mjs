// THE ORNITHOPTER — revision by the matched baseline (no studio knowledge) director (Experiment 3, part E). Implemented exactly as planned in
// studio/eval/exp3/transfer/base.plan.json; deviations are listed there under implementation_notes.
// THE ORNITHOPTER — a night in the workshop, ~25 s, on the song "The Ornithopter" (120 BPM, 12 bars).
//
// Night: the candle is lit; Agnolo's abacus still shows the count from First Light (canon). Leonardo
//        leaves his desk for the bench; the bench lamp comes on.
// Build: the machine assembles itself one part per beat in the middle of the floor; the gears turn.
// Flight: the radio comes on, the wings beat on the beat, the machine rises to the beams and stays there.
//
// Reuses everything First Light built: the workshop canon, every prop, the camera vocabulary, the ring
// effect, the composition page and the evaluator. New: one asset (prop/ornithopter) and this board.
// What persists: the machine, built and hanging from the beams, and where Leonardo now stands.
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals, compileBoard, onTheMusic } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
import { broadcastRings } from '../../lib/effects.mjs';

export const SONG = 'the-ornithopter';

export async function make({ store }) {
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', SONG, 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  const music = onTheMusic(tempo, 0);
  const world = workshopWorld(store.assets, { production: 'the-ornithopter', rules: [(S, e, c) => (e.args?.setup ? undefined : music(S, e, c))] });
  const W = (e) => world.emit({ frame: 'workshop', dur: 0, ...e });
  for (const e of [
    { op: 'SKY', args: { setup: true, color: [0.02, 0.03, 0.07], strength: 0.3 } },
    { op: 'SET', target: 'room', args: { setup: true, ch: { daylight: 0.02 } } },
    { op: 'SET', target: 'writing-desk', args: { setup: true, ch: { flame: 1 } } },
    { op: 'LIGHT', args: { setup: true, id: 'candle', energy: 16 } },
    { op: 'LIGHT', args: { setup: true, id: 'fill', energy: 55, color: [0.4, 0.5, 1.0] } },
    { op: 'LIGHT', args: { setup: true, id: 'sun', energy: 0 } },
  ]) W({ t: 0, actor: 'gaffer', ...e });

  const MACHINE = { id: 'ornithopter', asset: 'prop/ornithopter', pos: [0.1, -1.4, 0.55], rot: [0, 0, 15], floating: true };
  const FLAPS = 14; // plan: flight:1.1 .. flight:4.2
  const PARTS = 24; // one step per beat across the six build bars
  const rows = [
    { at: 'night:3', on: 'bar', op: 'MOVE', actor: 'leonardo', target: 'leonardo', beats: 4, args: { pos: [1.3, -0.55, 0], rot: [0, 0, 300] }, persist: true },
    { at: 'night:3.3', op: 'LIGHT', actor: 'leonardo', beats: 1, args: { id: 'bench-lamp', energy: 400 } },
    { at: 'build:1', on: 'bar', op: 'BUILD', actor: 'leonardo', beats: 0.5, args: { ...MACHINE, to: 1 / PARTS }, persist: true },
    { at: 'flight:1', on: 'bar', op: 'SET', actor: 'agnolo', target: 'radio', beats: 2, args: { ch: { glow: 1, on_air: 1 } } },
    { at: 'flight:1', on: 'bar', op: 'LIGHT', actor: 'agnolo', beats: 2, args: { id: 'radio-glow', energy: 35 } },
    { at: 'flight:1', on: 'bar', op: 'MOVE', actor: 'ornithopter', target: 'ornithopter', beats: 10, args: { pos: [0.1, -0.6, 2.75], rot: [0, 0, 0] }, persist: true },
    { at: 'flight:1', on: 'bar', op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 2, args: { ch: { reach: 1 } } },
    { at: 'flight:3.3', op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 2, args: { ch: { reach: 0 } }, persist: true },
  ];
  for (let b = 1; b <= 6; b++) rows.push({ at: `build:${b}`, on: 'bar', op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 1, args: { ch: { reach: 0.7 } } }, { at: `build:${b}.3`, op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 1, args: { ch: { reach: 0.3 } } });
  for (let k = 1; k < PARTS; k++) rows.push({ at: `build:${1 + Math.floor(k / 4)}.${1 + (k % 4)}`, op: 'SET', actor: 'leonardo', target: 'ornithopter', beats: 0.5, args: { ch: { build: (k + 1) / PARTS }, ease: 'linear' }, persist: k === PARTS - 1 });
  for (let k = 0; k < PARTS; k++) rows.push({ at: `build:${1 + Math.floor(k / 4)}.${1 + (k % 4)}`, op: 'SET', actor: 'bench', target: 'bench', beats: 0.25, args: { ch: { spin: (k + 1) / 12 } } });
  for (let k = 0; k < FLAPS; k++) rows.push({ at: `flight:${1 + Math.floor(k / 4)}.${1 + (k % 4)}`, op: 'SET', actor: 'ornithopter', target: 'ornithopter', beats: 1, args: { ch: { flap: (k + 1) * 0.5 }, ease: 'linear' } });

  for (const r of rows) { const [ev] = compileBoard({ rows: [r] }, tempo, { frame: 'workshop' }); W({ ...ev, persist: r.persist === true }); }
  const denied = world.log.events.filter(e => e.result === 'denied');
  if (denied.length) throw new Error('board refused: ' + denied.map(e => `${e.op} ${e.target ?? e.args?.id ?? ''} at ${e.t.toFixed(2)}: ${e.reason}`).join('; '));

  const A = a => tempo.at(a), end = 25;
  const shots = [
    { T0: 0, T1: A('night:3'), name: 'night-reveal', camera: { move: 'dolly', subject: { node: 'writing-desk', offset: [0, 0, 1.0] }, from: 5.0, to: 3.2, az: -30, el: 16, lens: 30 } },
    { T0: A('night:3'), T1: A('build:1'), name: 'to-the-bench', camera: { move: 'hold', subject: { node: 'bench', offset: [0, 0, 1.0] }, dist: 4.2, az: -35, el: 14, lens: 28 } },
    { T0: A('build:1'), T1: A('build:3'), name: 'first-parts', camera: { move: 'orbit', subject: [0.7, -1.0, 0.6], dist: 3.6, az0: -40, az1: -25, el: 34, lens: 30 } },
    { T0: A('build:3'), T1: A('build:4'), name: 'gears', camera: { move: 'inspect', subject: { node: 'bench', offset: [-0.3, 0.15, 1.15] }, dist: 2.4, az: -25, el: 24, drift: 8, lens: 35 } },
    { T0: A('build:4'), T1: A('flight:1'), name: 'machine-whole', camera: { move: 'orbit', subject: { node: 'ornithopter', offset: [0, 0, 0.3] }, dist: 4.0, az0: 20, az1: 45, el: 24, lens: 28 } },
    { T0: A('flight:1'), T1: A('flight:3'), name: 'lift-off', camera: { move: 'crane', subject: [0.6, -1.0, 1.4], dist: 5.6, az: -20, el0: 4, el1: 16, lens: 24 } },
    { T0: A('flight:3'), T1: end, name: 'the-room-now', camera: { move: 'establish', subject: [0.3, -0.5, 1.8], dist: 6.2, az: 18, drift: -6, el: 10, lens: 24 } },
  ];
  const extras = broadcastRings({ song, signals, tempo, from: A('flight:1'), anchor: { node: 'radio', offset: [0.3, 0.08, 2.46] }, gate: S => (S.things.radio?.ch.glow ?? 0) > 0.5 });
  const production = { world, stage: { w: 1280, h: 720 }, duration: () => end, tempo, signals };
  return {
    id: 'the-ornithopter-tb', title: 'The Ornithopter (revision, baseline director)', fps: 24, production, lens: workshopLens({ shots, extras }), shots, song: SONG, tempo,
    expect: [
      { kind: 'pulse', name: 'Broadcast rings answer every kick once the radio is on', prefix: 'ring', channel: 'glow', signal: 'kick', frames: [Math.ceil((A('flight:1') + 1) * 24), Math.floor(end * 24)] },
    ],
    overlays: { title: { text: 'FUTURE RADIO', sub: 'The Ornithopter', from: 0.5, to: 4.0 }, end: { text: 'IT STAYS', sub: 'in the workshop, from now on', from: 22.6, to: 25 } },
  };
}
