// FIRST LIGHT — the workshop's first broadcast. ~21 s, on the song "First Light" (96 BPM, 8 bars).
//
// Dawn: night in the workshop, a candle on Leonardo's desk; the sky outside warms and the sun comes up.
// Signal: the radio's tubes warm up on the downbeat; Leonardo snuffs the candle; Agnolo's abacus counts
//         one bead per beat.
// Broadcast: ON AIR. Rings leave the antenna on every kick; the invention bench's gears tick on the beat;
//            Leonardo lifts his arms. The camera pulls out to the whole room.
//
// Everything that happens is an event at a musical address with its cause (fold's music module refuses
// anything else); the rings are a pulse read from the kick stem, not events. The only persistent change
// is the abacus: the count stays in the ledger for the next episode.
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals, compileBoard, onTheMusic } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
import { broadcastRings } from '../../lib/effects.mjs';

export const SONG = 'first-light';

// revision 1 (evaluation-driven, 2026-12-04): evaluation v0.1 found shot 4 repeats the radio with no new
// information (6 of 13 observers) and that the figure never visibly does anything (causal clarity ≤ 2 for 8).
// r1 gives shot 4 a new event (Leonardo reaches toward the radio, and lowers his arms before shot 5) and a
// side-on two-shot that holds him and the radio together. Nothing changes outside shot 4.
export async function make({ store, revision = 0 }) {
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', SONG, 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  const music = onTheMusic(tempo, 0);
  const world = workshopWorld(store.assets, { production: 'first-light', rules: [(S, e, c) => (e.args?.setup ? undefined : music(S, e, c))] });
  const W = (e) => world.emit({ frame: 'workshop', dur: 0, ...e });

  // setup at t = 0: night (exempt from the music rule, marked setup)
  const setup = [
    { op: 'SKY', args: { setup: true, color: [0.03, 0.04, 0.09], strength: 0.35 } },
    { op: 'SET', target: 'room', args: { setup: true, ch: { daylight: 0.03 } } },
    { op: 'SET', target: 'writing-desk', args: { setup: true, ch: { flame: 1 } } },
    { op: 'LIGHT', args: { setup: true, id: 'candle', energy: 14 } },
    { op: 'LIGHT', args: { setup: true, id: 'fill', energy: 70, color: [0.45, 0.55, 1.0] } },
    { op: 'LIGHT', args: { setup: true, id: 'sun', energy: 0, pos: [3, 9, 1.6], color: [1, 0.55, 0.3] } },
  ];
  for (const e of setup) W({ t: 0, actor: 'gaffer', ...e });

  // the board: what happens, where in the music
  const rows = [
    // dawn: the sky warms over the first two bars, the sun comes up
    { at: 'dawn:1', on: 'bar', op: 'SKY', actor: 'dawn', beats: 8, args: { color: [0.95, 0.55, 0.3], strength: 1.0 } },
    { at: 'dawn:1', on: 'bar', op: 'SET', actor: 'dawn', target: 'room', beats: 8, args: { ch: { daylight: 0.55 } } },
    { at: 'dawn:1', on: 'bar', op: 'LIGHT', actor: 'dawn', beats: 8, args: { id: 'sun', energy: 2.2 } },
    { at: 'dawn:2', on: 'bar', op: 'LIGHT', actor: 'dawn', beats: 4, args: { id: 'fill', energy: 40, color: [0.8, 0.75, 0.9] } },
    // signal: the radio warms up on the downbeat, the candle goes out
    { at: 'signal:1', on: 'bar', op: 'SET', actor: 'agnolo', target: 'radio', beats: 4, args: { ch: { glow: 1 } } },
    { at: 'signal:1', on: 'bar', op: 'LIGHT', actor: 'agnolo', beats: 4, args: { id: 'radio-glow', energy: 35 } },
    { at: 'signal:2', on: 'bar', op: 'SET', actor: 'leonardo', target: 'writing-desk', beats: 1, args: { ch: { flame: 0 } } },
    { at: 'signal:2', on: 'bar', op: 'LIGHT', actor: 'leonardo', beats: 1, args: { id: 'candle', energy: 0 } },
    { at: 'signal:1', on: 'bar', op: 'SKY', actor: 'dawn', beats: 16, args: { color: [1, 0.78, 0.5], strength: 1.4 } },
    { at: 'signal:1', on: 'bar', op: 'SET', actor: 'dawn', target: 'room', beats: 16, args: { ch: { daylight: 1 } } },
    { at: 'signal:1', on: 'bar', op: 'LIGHT', actor: 'dawn', beats: 16, args: { id: 'sun', energy: 3.2, pos: [2.5, 9, 3.5], color: [1, 0.72, 0.45] } },
    // broadcast: ON AIR, Leonardo's arms go up
    { at: 'broadcast:1', on: 'bar', op: 'SET', actor: 'agnolo', target: 'radio', beats: 0.5, args: { ch: { on_air: 1 } } },
    { at: 'broadcast:1', on: 'bar', op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 2, args: { ch: { reach: 1 } } },
    { at: 'broadcast:2', on: 'bar', op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 2, args: { ch: { reach: 0.3 } } },
  ];
  // Agnolo counts the signal: one bead per beat (16 beats, 20 beads on the abacus). The last count persists.
  for (let k = 0; k < 16; k++) rows.push({ at: `signal:${1 + Math.floor(k / 4)}.${1 + (k % 4)}`, op: 'SET', actor: 'agnolo', target: 'ledger', beats: 0.4, args: { ch: { tally: (k + 1) / 20 }, ease: 'linear' }, persist: k === 15 });
  // the gears tick one tooth per beat through the broadcast (12 teeth on the big gear)
  for (let k = 0; k < 8; k++) rows.push({ at: `broadcast:${1 + Math.floor(k / 4)}.${1 + (k % 4)}`, op: 'SET', actor: 'bench', target: 'bench', beats: 0.25, args: { ch: { spin: (k + 1) / 12 } } });

  if (revision >= 1) rows.push(
    { at: 'signal:4.1', op: 'MOVE', actor: 'leonardo', target: 'leonardo', beats: 0.75, args: { rot: [0, 0, 143] } },   // turns to face the radio
    { at: 'signal:4.2', op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 1, args: { ch: { reach: 0.9 } } },      // reaches for it
    { at: 'signal:4.4', op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 0.75, args: { ch: { reach: 0 } } },     // and back, before shot 5
    { at: 'signal:4.4', op: 'MOVE', actor: 'leonardo', target: 'leonardo', beats: 0.75, args: { rot: [0, 0, 180] } },
  );
  for (const r of rows) {
    const [ev] = compileBoard({ rows: [r] }, tempo, { frame: 'workshop' });
    W({ ...ev, persist: r.persist === true });
  }
  const denied = world.log.events.filter(e => e.result === 'denied');
  if (denied.length) throw new Error('board refused: ' + denied.map(e => `${e.op} ${e.target ?? ''} at ${e.t.toFixed(2)}: ${e.reason}`).join('; '));

  const A = a => tempo.at(a), end = 21;
  const shots = [
    { T0: 0, T1: A('signal:1'), name: 'dawn-wide', camera: { move: 'establish', subject: [0, 0.8, 1.1], dist: 7.4, az: -18, drift: 10, el: 16, lens: 22 } },
    { T0: A('signal:1'), T1: A('signal:3'), name: 'radio-push', camera: { move: 'dolly', subject: { node: 'radio', offset: [0, 0, 1.25] }, from: 4.2, to: 2.0, az: 8, el: 8, lens: 32 } },
    { T0: A('signal:3'), T1: A('signal:4'), name: 'abacus', camera: { move: 'inspect', subject: { node: 'ledger', offset: [0.55, 0.1, 1.14] }, dist: 1.9, az: -10, el: 24, drift: 10, lens: 42 } },
    revision >= 1
      ? { T0: A('signal:4'), T1: A('broadcast:1'), name: 'leonardo-and-radio', camera: { move: 'hold', subject: [-0.55, 1.67, 1.15], dist: 3.6, az: 53, el: 12, lens: 30 } }
      : { T0: A('signal:4'), T1: A('broadcast:1'), name: 'over-leonardo', camera: { move: 'overShoulder', subject: { node: 'radio', offset: [0, 0, 1.3] }, over: { node: 'leonardo', offset: [0, 0, 1.3] }, back: 1.0, up: 0.35, side: 0.45, lens: 40 } },
    { T0: A('broadcast:1'), T1: A('broadcast:2'), name: 'antenna-crane', camera: { move: 'crane', subject: { node: 'radio', offset: [0.3, 0.08, 2.0] }, dist: 3.0, az: -14, el0: 4, el1: 30, lens: 28 } },
    { T0: A('broadcast:2'), T1: end, name: 'pull-out', camera: { move: 'dolly', subject: [0.2, 1.2, 1.3], from: 3.2, to: 8.0, az: 10, el: 18, lens: 24 } },
  ];
  const extras = broadcastRings({ song, signals, tempo, from: A('signal:1'), anchor: { node: 'radio', offset: [0.3, 0.08, 2.46] }, gate: S => (S.things.radio?.ch.glow ?? 0) > 0.5 });
  const production = { world, stage: { w: 1280, h: 720 }, duration: () => end, tempo, signals };
  return {
    id: 'first-light', title: 'First Light', fps: 24, production, lens: workshopLens({ shots, extras }), shots, song: SONG, tempo,
    // what the evaluator should see in the pixels and the spec
    expect: [
      { kind: 'brighter', name: 'Dawn: the room gets brighter through the first shot', from: [0, 12], to: [118, 130], by: 0.04 },
      { kind: 'pulse', name: 'Broadcast rings answer every kick once the radio is on', prefix: 'ring', channel: 'glow', signal: 'kick', frames: [Math.ceil(A('signal:2') * 24), Math.floor(end * 24)] },
    ],
    overlays: { title: { text: 'FUTURE RADIO', sub: 'First Light', from: 0.6, to: 4.6 }, end: { text: 'ON AIR', from: 19.2, to: 21 } },
  };
}
