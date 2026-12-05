// FIRST LIGHT — CAUSAL VARIANTS (Experiment 3, part C). The Director's Cut with only the cause of the radio waking
// varied; every camera, cut, light, asset and other event is identical across variants.
//
//   A  dawn → radio:            a beam of morning sun reaches the radio and it wakes; Leonardo stays at his desk.
//   B  Leonardo → radio:        the Director's Cut exactly (he crosses, reaches, it wakes). No beam.
//   C  dawn → Leonardo → radio: B plus the same beam as A, already on the radio as he walks to it.
//
// A and C share the beam (same light, same timing); B and C share his action. Predictions were registered
// before any variant was evaluated: studio/eval/exp3/causal.prereg.json.
//
// (Below: the Director's Cut's own notes, unchanged.)
//
// Each shot states why it exists (`epistemic`) before how it is shot (`camera`). Changes C1–C7 and the
// diagnosis behind them: studio/eval/experiments/directors-cut.json (registered before any evaluation).
//
// Bars (96 BPM, 2.5 s): dawn 1–2 · signal 3–6 · broadcast 7–8. Every event is on the music.
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals, compileBoard, onTheMusic, checkEpistemics } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
import { broadcastRings } from '../../lib/effects.mjs';

export const SONG = 'first-light';
const RADIO_FRONT = [-0.2, 2.05, 0];          // where Leonardo stands to use the radio
const SUNBEAM = { pos: [2.7, 4.0, 2.7], target: [0.15, 2.45, 1.0] };   // through the right-hand window onto the radio
export const BEAM_POWER = 6000;

export async function make({ store, variant = "B" }) {
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', SONG, 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  const music = onTheMusic(tempo, 0);
  const world = workshopWorld(store.assets, { production: 'first-light', rules: [(S, e, c) => (e.args?.setup ? undefined : music(S, e, c))] });
  const W = (e) => world.emit({ frame: 'workshop', dur: 0, ...e });
  if (!['A', 'B', 'C'].includes(variant)) throw new Error(`variant ${variant}: A, B or C`);
  const BEAM = variant !== 'B', AGENT = variant !== 'A';

  // setup: night, as in First Light, with a little more fill so the night is readable
  for (const e of [
    { op: 'SKY', args: { setup: true, color: [0.03, 0.04, 0.09], strength: 0.35 } },
    { op: 'SET', target: 'room', args: { setup: true, ch: { daylight: 0.03 } } },
    { op: 'SET', target: 'writing-desk', args: { setup: true, ch: { flame: 1 } } },
    { op: 'LIGHT', args: { setup: true, id: 'candle', energy: 14 } },
    { op: 'LIGHT', args: { setup: true, id: 'fill', energy: 110, color: [0.45, 0.55, 1.0] } },
    { op: 'LIGHT', args: { setup: true, id: 'sun', energy: 0, pos: [3, 9, 1.6], color: [1, 0.55, 0.3] } },
    // the bench lamp is re-aimed at Agnolo's abacus (an existing light, not a new asset); off until the count
    ...(BEAM ? [{ op: 'LIGHT', args: { setup: true, id: 'sunbeam', kind: 'spot', pos: SUNBEAM.pos, target: SUNBEAM.target, color: [1, 0.74, 0.42], energy: 0, spot: 20, size: 0.1 } }] : []),
    { op: 'LIGHT', args: { setup: true, id: 'bench-lamp', pos: [2.6, 1.0, 2.4], target: [3.62, 2.2, 1.15], energy: 0 } },
  ]) W({ t: 0, actor: 'gaffer', ...e });

  const rows = [
    // dawn: unchanged from First Light
    { at: 'dawn:1', on: 'bar', op: 'SKY', actor: 'dawn', beats: 8, args: { color: [0.95, 0.55, 0.3], strength: 1.0 } },
    { at: 'dawn:1', on: 'bar', op: 'SET', actor: 'dawn', target: 'room', beats: 8, args: { ch: { daylight: 0.55 } } },
    { at: 'dawn:1', on: 'bar', op: 'LIGHT', actor: 'dawn', beats: 8, args: { id: 'sun', energy: 2.2 } },
    { at: 'dawn:2', on: 'bar', op: 'LIGHT', actor: 'dawn', beats: 4, args: { id: 'fill', energy: 50, color: [0.8, 0.75, 0.9] } },
    { at: 'signal:1', on: 'bar', op: 'SKY', actor: 'dawn', beats: 16, args: { color: [1, 0.78, 0.5], strength: 1.4 } },
    { at: 'signal:1', on: 'bar', op: 'SET', actor: 'dawn', target: 'room', beats: 16, args: { ch: { daylight: 1 } } },
    { at: 'signal:1', on: 'bar', op: 'LIGHT', actor: 'dawn', beats: 16, args: { id: 'sun', energy: 3.2, pos: [2.5, 9, 3.5], color: [1, 0.72, 0.45] } },
    // C2: daylight reaches the desk, so Leonardo puts the candle out, on screen
    { at: 'dawn:2.2', op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 1, args: { ch: { reach: 0.6 } } },
    { at: 'dawn:2.3', op: 'SET', actor: 'leonardo', target: 'writing-desk', beats: 0.5, args: { ch: { flame: 0 } } },
    { at: 'dawn:2.3', op: 'LIGHT', actor: 'leonardo', beats: 0.5, args: { id: 'candle', energy: 0 } },
    { at: 'dawn:2.4', op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 1, args: { ch: { reach: 0 } } },
    // C3: he crosses to the radio (around the desk), reaches, and only then does it wake
    ...(AGENT ? [
      { at: 'signal:1', on: 'bar', op: 'MOVE', actor: 'leonardo', target: 'leonardo', beats: 2, args: { pos: [-0.4, 0.6, 0], rot: [0, 0, 150] } },
      { at: 'signal:1.3', op: 'MOVE', actor: 'leonardo', target: 'leonardo', beats: 2, args: { pos: RADIO_FRONT, rot: [0, 0, 145] } },
      { at: 'signal:2', on: 'bar', op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 1, args: { ch: { reach: 0.9 } } },
    ] : []),
    // A, C: the morning sun finds the radio: from just after the candle goes out until the radio wakes
    ...(BEAM ? [{ at: 'dawn:2.4', op: 'LIGHT', actor: 'dawn', beats: 7, args: { id: 'sunbeam', energy: BEAM_POWER } }] : []),
    { at: 'signal:2.2', op: 'SET', actor: 'radio', target: 'radio', beats: 4, args: { ch: { glow: 1 } } },
    { at: 'signal:2.2', op: 'LIGHT', actor: 'radio', beats: 4, args: { id: 'radio-glow', energy: 35 } },
    ...(AGENT ? [{ at: 'signal:3', on: 'bar', op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 2, args: { ch: { reach: 0 } } }] : []),
    // C4: the abacus is lit when the count starts
    { at: 'signal:2.2', op: 'LIGHT', actor: 'agnolo', beats: 2, args: { id: 'bench-lamp', energy: 180 } },
    // broadcast: ON AIR on the downbeat
    { at: 'broadcast:1', on: 'bar', op: 'SET', actor: 'agnolo', target: 'radio', beats: 0.5, args: { ch: { on_air: 1 } } },
    // C7: he turns to the room and raises his arms
    { at: 'broadcast:2', on: 'bar', op: 'MOVE', actor: 'leonardo', target: 'leonardo', beats: 1, args: { rot: [0, 0, 20] } },
    { at: 'broadcast:2', on: 'bar', op: 'SET', actor: 'leonardo', target: 'leonardo', beats: 1.5, args: { ch: { reach: 1.2 } } },
  ];
  // the count: one bead per beat from the moment the radio wakes to the broadcast (12 beats)
  for (let k = 0; k < 12; k++) { const b = 5 + k; rows.push({ at: `signal:${1 + Math.floor(b / 4)}.${1 + (b % 4)}`, op: 'SET', actor: 'agnolo', target: 'ledger', beats: 0.4, args: { ch: { tally: (k + 1) / 20 }, ease: 'linear' } }); }
  // the gears tick one tooth per beat through the broadcast, as in First Light
  for (let k = 0; k < 8; k++) rows.push({ at: `broadcast:${1 + Math.floor(k / 4)}.${1 + (k % 4)}`, op: 'SET', actor: 'bench', target: 'bench', beats: 0.25, args: { ch: { spin: (k + 1) / 12 } } });
  for (const r of rows) { const [ev] = compileBoard({ rows: [r] }, tempo, { frame: 'workshop' }); W(ev); }
  const denied = world.log.events.filter(e => e.result === 'denied');
  if (denied.length) throw new Error('board refused: ' + denied.map(e => `${e.op} ${e.target ?? ''} at ${e.t.toFixed(2)}: ${e.reason}`).join('; '));

  const A = a => tempo.at(a), end = 21;
  const shots = [
    { T0: 0, T1: A('dawn:2'), name: 'night-room', epistemic: {
        after: ['a workshop at night', 'a robed figure works at a desk by candlelight', 'there is an old radio by the window'],
        communicate: ['setting', 'night', 'the figure', 'the radio'], attention: 'figure at the desk, radio beyond', emotion: 'quiet',
        expectations: { create: ['morning is coming'] }, withhold: ['the workbench: shown only when it pays off (C1)'],
        evidence: ['observer names a figure at a desk, a candle, and a radio, at night'] },
      camera: { move: 'establish', subject: [-0.9, 1.8, 1.0], dist: 5.6, az: -32, drift: 6, el: 15, lens: 26 } },
    { T0: A('dawn:2'), T1: A('signal:1'), name: 'candle-out', epistemic: {
        before: ['night', 'a figure at a desk'], after: ['day has come', 'the figure no longer needs the candle'],
        communicate: ['daylight reaches the desk', 'he puts the candle out'], causes: ['daylight → he puts out the candle'], attention: 'the candle and his hand',
        emotion: 'a small turn', expectations: { resolve: ['morning is coming'], create: ['now his day begins'] },
        evidence: ['observer says the candle is put out because it is morning'] },
      camera: { move: 'hold', subject: { node: 'writing-desk', offset: [-0.45, 0.05, 0.95] }, dist: 2.2, az: -58, el: 18, lens: 38 } },
    { T0: A('signal:1'), T1: A('signal:2'), name: 'to-the-radio', epistemic: {
        after: ['he is going to the radio'], communicate: ['he crosses the room to the radio'], attention: 'the figure, with the radio ahead of him',
        emotion: 'purpose', expectations: { create: ['he will use the radio'] }, evidence: ['observer says the figure walks or goes to the radio'] },
      camera: { move: 'track', subject: { node: 'leonardo', offset: [0, 0, 0.9] }, offset: [2.0, -1.9, 0.9], lens: 30 } },
    { T0: A('signal:2'), T1: A('signal:3'), name: 'switch-on', epistemic: {
        before: ['he is at the radio'], after: ['he turned the radio on'], communicate: ['he reaches to the radio', 'it lights up'],
        causes: ['his reach → the radio wakes'], attention: 'his hand and the radio, in one frame', emotion: 'anticipation',
        expectations: { resolve: ['he will use the radio'], create: ['the radio will send something'] },
        evidence: ['observer says the figure switches the radio on'] },
      camera: { move: 'hold', subject: [0.1, 2.5, 1.15], dist: 3.1, az: 50, el: 10, lens: 32 } },
    { T0: A('signal:3'), T1: A('signal:4'), name: 'the-count', epistemic: {
        before: ['the radio is on'], after: ['someone is counting what the radio does'], communicate: ['an abacus near the radio', 'beads move one by one'],
        causes: ['the radio signal → the count'], attention: 'the abacus beads', emotion: 'steady rhythm', withhold: ['who counts (Agnolo is never seen)'],
        evidence: ['observer names an abacus or counting, and places it near the radio'] },
      camera: { move: 'reveal', subject: { node: 'ledger', offset: [0.55, 0.1, 1.14] }, from: { node: 'radio', offset: [0, 0, 1.2] }, dist: 1.8, az: -12, el: 18, turn: 0.85, lens: 40 } },
    { T0: A('signal:4'), T1: A('broadcast:1'), name: 'waiting', epistemic: {
        before: ['the radio is on and counting'], after: ['something is about to come from the antenna'], communicate: ['the antenna, the glowing valves'],
        attention: 'the antenna tip', emotion: 'anticipation, rising', expectations: { create: ['a signal will leave the antenna'] },
        evidence: ['observer predicts something will come from the antenna'] },
      camera: { move: 'dolly', subject: { node: 'radio', offset: [0.3, 0.08, 1.9] }, from: 3.6, to: 2.1, az: -20, el: 8, lens: 32 } },
    { T0: A('broadcast:1'), T1: A('broadcast:2'), name: 'broadcast', epistemic: {
        after: ['the radio is broadcasting'], communicate: ['ON AIR', 'rings leave the antenna on the beat'], causes: ['the radio → the rings'],
        attention: 'the rings', emotion: 'release', expectations: { resolve: ['a signal will leave the antenna', 'the radio will send something'] },
        evidence: ['observer says the radio/antenna sends out waves'] },
      camera: { move: 'crane', subject: { node: 'radio', offset: [0.3, 0.08, 2.0] }, dist: 3.4, az: -14, el0: 10, el1: 22, lens: 28 } },
    { T0: A('broadcast:2'), T1: end, name: 'everyone-wakes', epistemic: {
        before: ['the broadcast has begun'], after: ['he is overjoyed', 'the whole workshop is awake, even the machines'], communicate: ['he faces the room and raises his arms', 'the gears turn on the beat'],
        causes: ['the broadcast → his joy'], attention: 'the figure, then the room', emotion: 'triumph', expectations: { resolve: ['now his day begins'] },
        evidence: ['observer says the figure raises his arms / celebrates; mentions the gears turning'] },
      camera: { move: 'dolly', subject: { node: 'leonardo', offset: [0.6, -0.4, 1.0] }, from: 2.6, to: 7.2, az: 12, el: 14, lens: 26 } },
  ];
  const EPI = {
    A: { 'to-the-radio': { after: ['he works on at his desk'], communicate: ['he stays at his desk'], causes: [], expectations: { create: ['something will happen at the radio'] }, evidence: ['observer says the figure stays at the desk'] },
         'switch-on': { before: ['morning light is growing'], after: ['the sun woke the radio'], communicate: ['a beam of sun reaches the radio', 'it lights up'], causes: ['morning sun → the radio wakes'], attention: 'the sunlit radio', expectations: { resolve: ['something will happen at the radio'], create: ['the radio will send something'] }, evidence: ['observer says the light/morning turned the radio on'] } },
    C: { 'to-the-radio': { after: ['the sun is on the radio and he is going to it'], communicate: ['he crosses toward the sunlit radio'], causes: ['the morning sun on the radio → he goes to it'], evidence: ['observer says he goes to the radio because of the light/morning'] },
         'switch-on': { causes: ['morning → he switches the radio on → it wakes'], evidence: ['observer says the figure switches on the radio, and links it to the morning'] } },
  }[variant] || {};
  for (const s of shots) if (EPI[s.name]) s.epistemic = { ...s.epistemic, ...EPI[s.name] };
  const errs = checkEpistemics(shots); if (errs.length) throw new Error('epistemic specs: ' + errs.join('; '));
  // C6: rings are born large and bright on the kick, so the picture answers the beat at once
  const extras = broadcastRings({ song, signals, tempo, from: A('broadcast:1') - 0.05, anchor: { node: 'radio', offset: [0.3, 0.08, 2.46] }, gate: S => (S.things.radio?.ch.glow ?? 0) > 0.5, birth: 1.4, grow: 4, life: 1.2 });
  const production = { world, stage: { w: 1280, h: 720 }, duration: () => end, tempo, signals };
  return {
    id: 'first-light-c' + variant.toLowerCase(), title: `First Light (causal variant ${variant})`, variant, fps: 24, production, lens: workshopLens({ shots, extras }), shots, song: SONG, tempo,
    expect: [
      { kind: 'brighter', name: 'Dawn: the room gets brighter through the opening', from: [0, 12], to: [118, 130], by: 0.04 },
      { kind: 'pulse', name: 'Broadcast rings answer every kick once the radio is on', prefix: 'ring', channel: 'glow', signal: 'kick', frames: [Math.ceil(A('broadcast:1') * 24), Math.floor(end * 24)] },
    ],
    overlays: { title: { text: 'FUTURE RADIO', sub: 'First Light', from: 0.6, to: 4.6 }, end: { text: 'ON AIR', from: 19.2, to: 21 } },
  };
}
