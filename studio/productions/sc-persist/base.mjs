// Experiment 6: a verbatim copy of ../systematic-cinematic/production.mjs (frozen with Exp5) with variant hooks.
// SYSTEMATIC CINEMATIC — the workshop cut (Experiment 5). A music video for the whole song (220 s), made in the
// Future Radio workshop with existing assets. Creative spec: studio/eval/exp5/CREATIVE.md.
//
// Premise. In the workshop at night a song arrives through the radio from somewhere else ("Somewhere on the
// internet"). Leonardo is building something; the song is somebody else's dream; they haven't met. He goes to the
// radio and turns it up, and the room answers the music: rings on the beat, the abacus counting bars, the gears, and
// his ornithopter, which wakes, flies and circles. Morning comes. He opens the door ("every dream becomes a door"),
// day floods in on "Welcome home to Gitwood", and the machine flies to the open door.
//
// Canon rule kept: the song's singer is a visiting artist from another universe and is never drawn in this world;
// she is present only as her song, through the radio.
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals, compileBoard, onTheMusic, checkEpistemics } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
import { broadcastRings } from '../../lib/effects.mjs';

export const SONG = 'systematic-cinematic';
const DESK = [-1.5, 0.4, 0], RADIO_FRONT = [-0.2, 2.05, 0], BENCH_FRONT = [2.0, -0.3, 0], MID = [0.9, 0.9, 0];
const CENTRE = [0.5, 0.2, 0], DOOR_FRONT = [4.2, 0.6, 0], ASIDE = [3.2, -0.9, 0];
// maquette faces (sin θ, −cos θ); ornithopter's nose points (−sin θ, cos θ)
const FACE = { desk: 180, radioFromDesk: 143, bench: 41, toRadio: 206, radio: 146, radioFromCentre: 165, camera: 0, door: 90, room: 250 };

export async function make({ store }, V = {}) {   // Exp6: V = variant hooks (setup, rows, patch, id, title)
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', SONG, 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  const music = onTheMusic(tempo, 0);
  const world = workshopWorld(store.assets, { production: 'systematic-cinematic', rules: [(S, e, c) => (e.args?.setup ? undefined : music(S, e, c))] });
  const W = (e) => world.emit({ frame: 'workshop', dur: 0, ...e });

  for (const e of [
    { op: 'SKY', args: { setup: true, color: [0.02, 0.025, 0.06], strength: 0.2 } },   // R1: darker night (the gate observer read chorus 1 as dawn)
    { op: 'SET', target: 'room', args: { setup: true, ch: { daylight: 0.0, door: 0 } } },
    { op: 'SET', target: 'writing-desk', args: { setup: true, ch: { flame: 1 } } },
    { op: 'SET', target: 'radio', args: { setup: true, ch: { glow: 0, on_air: 0 } } },
    { op: 'SET', target: 'ledger', args: { setup: true, ch: { tally: 0 } } },
    { op: 'MOVE', target: 'leonardo', args: { setup: true, pos: DESK, rot: [0, 0, FACE.desk] } },
    { op: 'LIGHT', args: { setup: true, id: 'candle', energy: 14 } },
    { op: 'LIGHT', args: { setup: true, id: 'fill', energy: 110, color: [0.45, 0.55, 1.0] } },
    { op: 'LIGHT', args: { setup: true, id: 'sun', energy: 0, pos: [3, 9, 1.6], color: [1, 0.55, 0.3] } },
    { op: 'LIGHT', args: { setup: true, id: 'radio-glow', energy: 0 } },
    { op: 'LIGHT', args: { setup: true, id: 'bench-lamp', pos: [2.6, 0.2, 2.6], target: [2.7, -1.1, 1.0], energy: 90 } },
    { op: 'LIGHT', args: { setup: true, id: 'doorway', kind: 'area', pos: [5.6, 0.6, 1.3], target: [2.5, 0.4, 0.4], color: [1, 0.8, 0.55], energy: 0, size: 1.2 } },
  ]) W({ t: 0, actor: 'gaffer', ...e });
  for (const e of (V.setup || [])) W({ t: 0, actor: 'gaffer', ...e });

  const L = (at, args, beats = 1, extra = {}) => ({ at, op: 'SET', actor: 'leonardo', target: 'leonardo', beats, args: { ch: { reach: args } }, ...extra });
  const M = (at, pos, rot, beats = 4, extra = {}) => ({ at, op: 'MOVE', actor: 'leonardo', target: 'leonardo', beats, args: { pos, rot: [0, 0, rot] }, ...extra });
  const rows = [
    // intro: the song arrives by itself. The radio's dial wakes faintly; Leonardo turns towards it.
    { at: 'intro:3', on: 'bar', op: 'SET', actor: 'signal', target: 'radio', beats: 4, args: { ch: { glow: 0.12 } } },
    { at: 'intro:3', on: 'bar', op: 'LIGHT', actor: 'signal', beats: 4, args: { id: 'radio-glow', energy: 4 } },
    { at: 'intro:5', on: 'bar', op: 'MOVE', actor: 'leonardo', target: 'leonardo', beats: 2, args: { rot: [0, 0, FACE.radioFromDesk] } },
    // verse 1: somebody's building something: he goes to the bench and works
    M('verse1:1', MID, FACE.bench, 4, { on: 'bar' }), M('verse1:2', BENCH_FRONT, FACE.bench, 4, { on: 'bar' }),
    // pre 1: find the spark: he crosses to the radio, and turns it up (his hand, then the radio)
    M('pre1:1', MID, FACE.toRadio, 4, { on: 'bar' }), M('pre1:2', RADIO_FRONT, FACE.radio, 4, { on: 'bar' }),
    L('pre1:7', 0.9, 1, { on: 'bar' }),
    { at: 'pre1:7.3', op: 'SET', actor: 'leonardo', target: 'radio', beats: 2, args: { ch: { glow: 1 } } },
    { at: 'pre1:7.3', op: 'LIGHT', actor: 'leonardo', beats: 2, args: { id: 'radio-glow', energy: 35 } },
    L('pre1:8', 0, 2, { on: 'bar' }),
    { at: 'chorus1:1', on: 'bar', op: 'SET', actor: 'radio', target: 'radio', beats: 0.5, args: { ch: { on_air: 1 } } },
    // chorus 1: every dream becomes a door: the door opens a crack, light behind it
    { at: 'chorus1:5', on: 'bar', op: 'SET', actor: 'song', target: 'room', beats: 2, args: { ch: { door: 0.12 } } },
    { at: 'chorus1:5', on: 'bar', op: 'LIGHT', actor: 'song', beats: 2, args: { id: 'doorway', energy: 60 } },
    // verse 2: back to the bench
    M('verse2:13', MID, FACE.bench, 4, { on: 'bar' }), M('verse2:14', BENCH_FRONT, FACE.bench, 4, { on: 'bar' }),
    // break: the ornithopter comes down from the beams; dawn begins
    { at: 'break:1', on: 'bar', op: 'MOVE', actor: 'ornithopter', target: 'ornithopter', beats: 4, args: { pos: [0.1, -0.6, 2.2], rot: [0, 0, 0] } },
    { at: 'break:1', on: 'bar', op: 'SKY', actor: 'dawn', beats: 32, args: { color: [0.55, 0.4, 0.45], strength: 0.7 } },
    { at: 'break:1', on: 'bar', op: 'SET', actor: 'dawn', target: 'room', beats: 32, args: { ch: { daylight: 0.3 } } },
    { at: 'break:1', on: 'bar', op: 'LIGHT', actor: 'dawn', beats: 32, args: { id: 'sun', energy: 1.2 } },
    // chorus 2: the door opens further
    { at: 'chorus2:5', on: 'bar', op: 'SET', actor: 'song', target: 'room', beats: 2, args: { ch: { door: 0.3 } } },
    { at: 'chorus2:5', on: 'bar', op: 'LIGHT', actor: 'song', beats: 2, args: { id: 'doorway', energy: 160 } },
    // bridge: they have met. He comes to the middle, faces the radio, then us; then walks to the door and opens it
    M('bridge:1', CENTRE, FACE.radioFromCentre, 4, { on: 'bar' }),
    { at: 'bridge:1', on: 'bar', op: 'SKY', actor: 'dawn', beats: 48, args: { color: [0.95, 0.6, 0.35], strength: 1.0 } },
    { at: 'bridge:1', on: 'bar', op: 'SET', actor: 'dawn', target: 'room', beats: 48, args: { ch: { daylight: 0.6 } } },
    { at: 'bridge:1', on: 'bar', op: 'LIGHT', actor: 'dawn', beats: 48, args: { id: 'sun', energy: 2.2 } },
    { at: 'bridge:5', on: 'bar', op: 'MOVE', actor: 'leonardo', target: 'leonardo', beats: 2, args: { rot: [0, 0, FACE.camera] } },
    L('bridge:7', 0.5, 2, { on: 'bar' }), L('bridge:8.3', 0, 2),
    M('bridge:9', [2.5, 0.5, 0], FACE.door, 4, { on: 'bar' }), M('bridge:10', DOOR_FRONT, FACE.door, 4, { on: 'bar' }),
    L('bridge:13', 0.9, 1, { on: 'bar' }),
    { at: 'bridge:13.3', op: 'SET', actor: 'leonardo', target: 'room', beats: 4, args: { ch: { door: 0.45 } } },
    { at: 'bridge:13.3', op: 'LIGHT', actor: 'leonardo', beats: 4, args: { id: 'doorway', energy: 260 } },
    L('bridge:15', 0, 2, { on: 'bar' }),
    // gitwood: the door swings wide and the day comes in
    { at: 'gitwood:1', on: 'bar', op: 'SET', actor: 'leonardo', target: 'room', beats: 4, args: { ch: { door: 1, daylight: 1 } } },
    { at: 'gitwood:1', on: 'bar', op: 'LIGHT', actor: 'dawn', beats: 4, args: { id: 'doorway', energy: 900 } },
    { at: 'gitwood:1', on: 'bar', op: 'SKY', actor: 'dawn', beats: 8, args: { color: [1, 0.8, 0.55], strength: 1.5 } },
    { at: 'gitwood:1', on: 'bar', op: 'LIGHT', actor: 'dawn', beats: 8, args: { id: 'sun', energy: 3.4, pos: [2.5, 9, 3.5], color: [1, 0.75, 0.5] } },
    { at: 'gitwood:1', on: 'bar', op: 'LIGHT', actor: 'dawn', beats: 8, args: { id: 'fill', energy: 50, color: [0.85, 0.8, 0.9] } },
    // final chorus: he steps aside, turns to the room and celebrates; the machine flies to the open door
    M('final:1', ASIDE, FACE.room, 4, { on: 'bar' }),
    L('final:3', 1.2, 1.5, { on: 'bar' }),
    { at: 'final:5', on: 'bar', op: 'MOVE', actor: 'ornithopter', target: 'ornithopter', beats: 8, args: { pos: [3.4, 0.6, 1.9], rot: [0, 0, 270] } },
    { at: 'final:7', on: 'bar', op: 'MOVE', actor: 'ornithopter', target: 'ornithopter', beats: 8, args: { pos: [4.5, 0.6, 1.7], rot: [0, 0, 270] } },
    L('held:1', 0, 2, { on: 'bar' }),
  ];
  // the ornithopter flies: one wingbeat per beat from the break to the end; it circles the room through pre 2 and chorus 2
  const fly0 = tempo.beatOf('break:1'), fly1 = tempo.beatOf('coda:8.4');
  for (let b = fly0, k = 1; b < fly1; b++, k++) {
    const bar = Math.floor(b / 4) + 1, beat = (b % 4) + 1;
    rows.push({ at: `${bar}.${beat}`, op: 'SET', actor: 'ornithopter', target: 'ornithopter', beats: 1, args: { ch: { flap: k }, ease: 'linear' } });
  }
  const C = [0.4, 0.0], R = 1.8, Z = 2.15;
  for (let i = 0; i < 16; i++) {                       // pre2:1 .. chorus2:8, one waypoint per bar, 45° a bar
    const a = Math.PI / 2 + i * Math.PI / 4, x = C[0] + R * Math.cos(a), y = C[1] + R * Math.sin(a);
    const heading = (Math.atan2(-Math.cos(a), -Math.sin(a)) * 180 / Math.PI);   // nose along the tangent (counter-clockwise)
    rows.push({ at: `${tempo.section('pre2').bar + i}.1`, on: 'bar', op: 'MOVE', actor: 'ornithopter', target: 'ornithopter', beats: 4, args: { pos: [x, y, Z], rot: [0, 0, heading + 90] } });
  }
  rows.push({ at: 'bridge:1', on: 'bar', op: 'MOVE', actor: 'ornithopter', target: 'ornithopter', beats: 8, args: { pos: [0.4, 0.0, 2.35], rot: [0, 0, 180] } });
  // the abacus counts a bead a bar through the choruses; the gears turn on the beat while he builds and in the finale
  let bead = 0;
  for (const [sec, n] of [['chorus1', 10], ['chorus2', 8], ['final', 2]])
    for (let i = 1; i <= n; i++) rows.push({ at: `${sec}:${i}`, on: 'bar', op: 'SET', actor: 'agnolo', target: 'ledger', beats: 0.4, args: { ch: { tally: ++bead / 20 }, ease: 'linear' } });
  let turn = 0;
  for (const [sec, b0, nb] of [['verse1', 3, 14], ['verse2', 15, 3], ['final', 1, 13]])
    for (let b = 0; b < nb * 4; b++) rows.push({ at: `${sec}:${b0 + Math.floor(b / 4)}.${(b % 4) + 1}`, op: 'SET', actor: 'bench', target: 'bench', beats: 0.25, args: { ch: { spin: ++turn / 12 } } });
  for (const [sec, b0, nb] of [['verse1', 3, 14], ['verse2', 15, 3]])   // his hands at the bench: a reach on 1 and 3
    for (let b = 0; b < nb; b++) for (const [beat, r] of [[1, 0.55], [2, 0.15], [3, 0.55], [4, 0.15]])
      rows.push(L(`${sec}:${b0 + b}.${beat}`, r, 0.5));

  if (V.rows) rows.push(...V.rows(tempo));
  for (const r of rows) { const [ev] = compileBoard({ rows: [r] }, tempo, { frame: 'workshop' }); W(ev); }
  const denied = world.log.events.filter(e => e.result === 'denied');
  if (denied.length) throw new Error('board refused: ' + denied.map(e => `${e.op} ${e.target ?? ''} at ${e.t.toFixed(2)}: ${e.reason}`).join('; '));

  // shot boundaries snap to the frame grid: a cut between frames put the next shot's first frame at the
  // previous shot's camera (a one-frame flash), which L0 flagged at 18 cuts before anything was rendered.
  const A = a => Math.round(tempo.at(a) * 24) / 24, end = 220.0;
  const radioTop = { node: 'radio', offset: [0.3, 0.08, 2.0] }, radioFace = [0.25, 2.55, 1.05];
  const abacus = { node: 'ledger', offset: [0.55, 0.1, 1.14] }, gears = { node: 'bench', offset: [-0.3, 0.15, 1.15] };
  const door = [4.95, 0.6, 1.2], machine = { node: 'ornithopter', offset: [0, 0, 0] };
  const S = (name, T0, T1, camera, epistemic) => ({ T0: typeof T0 === 'number' ? T0 : A(T0), T1: T1 === 'end' ? end : A(T1), name, camera, epistemic });
  const shots = [
    S('night', 0, 'intro:4', { move: 'establish', subject: [-0.6, 1.2, 1.0], dist: 6.2, az: -28, drift: 6, el: 16, lens: 26 },
      { after: ['a workshop at night', 'a robed figure at a desk by candlelight', 'an old radio by the window'], communicate: ['night', 'the figure', 'the radio'], attention: 'figure at the desk, radio beyond', emotion: 'quiet', expectations: { create: ['something will happen at the radio'] }, evidence: ['observer names night, a figure at a desk, a radio'] }),
    S('signal', 'intro:4', 'verse1:1', { move: 'dolly', subject: radioFace, from: 3.4, to: 2.4, az: -10, el: 8, lens: 32 },
      { after: ['the radio has woken by itself: something is coming in'], communicate: ['the dial glows faintly with no one near'], causes: ['a signal from elsewhere → the radio wakes'], attention: 'the glowing dial', expectations: { resolve: ['something will happen at the radio'], create: ['someone will notice'] }, evidence: ['observer says the radio lights up on its own / receives something'] }),
    S('building', 'verse1:1', 'verse1:5', { move: 'hold', subject: [2.2, -0.7, 1.0], dist: 3.6, az: -35, el: 14, lens: 30 },
      { after: ['he is building something at the bench'], communicate: ['he goes to the bench and works; gears turn'], causes: ['his work → the gears turn'], attention: 'his hands and the gears', expectations: { resolve: ['someone will notice'] }, evidence: ['observer says the figure works at a bench with gears'] }),
    S('dreaming', 'verse1:5', 'verse1:9', { move: 'dolly', subject: radioTop, from: 3.8, to: 2.6, az: 15, el: 10, lens: 30 },
      { after: ['the song is someone else\'s dream, coming through the radio'], communicate: ['the radio, glowing, alone'], attention: 'the radio', evidence: ['observer names the glowing radio'] }),
    S('not-met', 'verse1:9', 'verse1:13', { move: 'establish', subject: [1.3, 1.0, 1.0], dist: 6.6, az: -8, drift: -5, el: 20, lens: 26 },
      { after: ['the figure and the radio are far apart'], communicate: ['wide: him at the bench, the radio across the room'], attention: 'the distance between them', expectations: { create: ['he will go to the radio'] }, evidence: ['observer places the figure and the radio apart'] }),
    S('library', 'verse1:13', 'pre1:1', { move: 'crane', subject: { node: 'library', offset: [0.3, 0, 1.4] }, dist: 3.4, az: 60, el0: 6, el1: 24, lens: 28 },
      { after: ['a library of books: everything written before'], communicate: ['the bookshelves'], attention: 'the shelves', evidence: ['observer names bookshelves / a library'] }),
    S('to-the-radio', 'pre1:1', 'pre1:5', { move: 'track', subject: { node: 'leonardo', offset: [0, 0, 0.9] }, offset: [-2.0, -2.2, 1.0], lens: 30 },
      { after: ['he is going to the radio'], communicate: ['he crosses the room to the radio'], attention: 'the figure, radio ahead', expectations: { resolve: ['he will go to the radio'], create: ['he will use the radio'] }, evidence: ['observer says the figure goes to the radio'] }),
    S('turn-it-up', 'pre1:5', 'chorus1:1', { move: 'hold', subject: [0.1, 2.5, 1.15], dist: 3.1, az: 50, el: 10, lens: 32 },
      { after: ['he turned the radio up'], communicate: ['his hand on the radio', 'it lights up fully'], causes: ['his reach → the radio glows'], attention: 'his hand and the radio, one frame', expectations: { resolve: ['he will use the radio'], create: ['the music will fill the room'] }, evidence: ['observer says the figure switches on / turns up the radio'] }),
    S('rings', 'chorus1:1', 'chorus1:3', { move: 'crane', subject: radioTop, dist: 3.4, az: -14, el0: 10, el1: 22, lens: 28 },
      { after: ['the radio is broadcasting'], communicate: ['rings leave the antenna on the beat'], causes: ['the radio → the rings'], attention: 'the rings', expectations: { resolve: ['the music will fill the room'] }, evidence: ['observer says the radio/antenna sends out rings or waves'] }),
    S('count', 'chorus1:3', 'chorus1:5', { move: 'hold', subject: abacus, dist: 1.8, az: -12, el: 18, lens: 40 },
      { after: ['the abacus counts with the music'], communicate: ['beads move'], attention: 'the beads', evidence: ['observer names an abacus / counting board'] }),
    S('door-crack', 'chorus1:5', 'chorus1:7', { move: 'hold', subject: door, dist: 3.6, az: -90, el: 6, lens: 30 },
      { after: ['the door is opening a little; light behind it'], communicate: ['the door ajar, warm light'], attention: 'the door', expectations: { create: ['the door will open'] }, evidence: ['observer says a door opens or is ajar with light behind it'] }),
    S('machine-wakes', 'chorus1:7', 'chorus1:9', { move: 'hold', subject: machine, dist: 3.2, az: 20, el: -8, lens: 30 },
      { after: ['a flying machine hangs from the beams'], communicate: ['the ornithopter overhead'], attention: 'the machine', expectations: { create: ['the machine will fly'] }, evidence: ['observer names a flying machine / glider overhead'] }),
    S('room-alive', 'chorus1:9', 'verse2:1', { move: 'establish', subject: [0.8, 0.8, 1.2], dist: 6.4, az: -18, drift: 6, el: 14, lens: 24 },
      { after: ['the whole room is alive with the music'], communicate: ['rings, abacus, figure at the radio'], attention: 'the room', evidence: ['observer describes several things moving with the music'] }),
    S('stars', 'verse2:1', 'verse2:5', { move: 'dolly', subject: [-2.6, 3.4, 2.0], from: 5.2, to: 3.6, az: 8, el: 4, lens: 28 },
      { after: ['it is still night outside'], communicate: ['the tall window, dark sky'], attention: 'the window', evidence: ['observer says it is night outside the window'] }),
    S('traces', 'verse2:5', 'verse2:9', { move: 'inspect', subject: { node: 'writing-desk', offset: [-0.45, 0.05, 0.85] }, dist: 1.6, az: -30, el: 30, drift: 6, lens: 45 },
      { after: ['his old work on the desk'], communicate: ['papers and the candle'], attention: 'the desk', evidence: ['observer names a desk with papers and a candle'] }),
    S('signal-in-the-sound', 'verse2:9', 'verse2:13', { move: 'dolly', subject: radioTop, from: 2.8, to: 1.9, az: -25, el: 12, lens: 34 },
      { after: ['the radio keeps broadcasting'], communicate: ['rings on the beat, close'], attention: 'the rings', evidence: ['observer says rings come from the radio'] }),
    S('love-to-do', 'verse2:13', 'break:1', { move: 'track', subject: { node: 'leonardo', offset: [0, 0, 0.9] }, offset: [-1.6, -2.4, 0.9], lens: 30 },
      { after: ['he goes back to building'], communicate: ['he walks to the bench and works'], attention: 'the figure', evidence: ['observer says the figure works at the bench'] }),
    S('lift-off', 'break:1', 'pre2:1', { move: 'hold', subject: [0.2, -0.6, 2.2], dist: 4.2, az: 10, el: -4, lens: 28 },
      { after: ['the machine has come alive'], communicate: ['the ornithopter comes down from the beams, wings beating'], attention: 'the machine', expectations: { resolve: ['the machine will fly'] }, evidence: ['observer says the machine moves / flies'] }),
    S('circling', 'pre2:1', 'chorus2:1', { move: 'establish', subject: [0.4, 0.0, 1.6], dist: 6.4, az: -20, drift: 8, el: 12, lens: 22 },
      { after: ['the machine circles the room; dawn is starting'], communicate: ['the machine flying round', 'windows lighter'], attention: 'the machine', evidence: ['observer says the machine flies around the room'] }),
    S('c2-rings', 'chorus2:1', 'chorus2:3', { move: 'hold', subject: radioTop, dist: 3.0, az: 12, el: 10, lens: 30 },
      { after: ['still broadcasting'], communicate: ['rings'], attention: 'the rings', evidence: ['observer names rings'] }),
    S('c2-flight', 'chorus2:3', 'chorus2:5', { move: 'track', subject: machine, offset: [0, -3.2, -0.4], lens: 28 },
      { after: ['the machine is flying'], communicate: ['the machine in flight'], attention: 'the machine', evidence: ['observer says the machine flies'] }),
    S('c2-door', 'chorus2:5', 'chorus2:7', { move: 'hold', subject: door, dist: 3.8, az: -95, el: 6, lens: 30 },
      { after: ['the door opens further; light comes in'], communicate: ['door wider, more light'], attention: 'the door', expectations: { create: ['the door will open'] }, evidence: ['observer says the door is opening'] }),
    S('c2-room', 'chorus2:7', 'bridge:1', { move: 'establish', subject: [0.8, 0.4, 1.3], dist: 6.4, az: 10, drift: -6, el: 14, lens: 24 },
      { after: ['the room alive, morning coming'], communicate: ['rings, machine, abacus, light'], attention: 'the room', evidence: ['observer describes the room alive at dawn'] }),
    S('met', 'bridge:1', 'bridge:5', { move: 'hold', subject: [0.4, 1.4, 1.1], dist: 4.4, az: 70, el: 10, lens: 30 },
      { after: ['he and the radio face each other: they have met'], communicate: ['two-shot: him and the radio'], attention: 'the two', evidence: ['observer says the figure faces the radio'] }),
    S('all-of-them-are-you', 'bridge:5', 'bridge:9', { move: 'dolly', subject: { node: 'leonardo', offset: [0, 0, 1.1] }, from: 4.0, to: 2.4, az: 0, el: 6, lens: 32 },
      { after: ['he turns to us'], communicate: ['he faces the camera, lifts his arms a little'], attention: 'the figure', evidence: ['observer says the figure turns towards the viewer'] }),
    S('to-the-door', 'bridge:9', 'bridge:13', { move: 'track', subject: { node: 'leonardo', offset: [0, 0, 0.9] }, offset: [-2.6, -1.8, 1.0], lens: 30 },
      { after: ['he goes to the door'], communicate: ['he walks to the door'], attention: 'the figure and the door', expectations: { create: ['he will open the door'] }, evidence: ['observer says the figure walks to the door'] }),
    S('hand-on-door', 'bridge:13', 'gitwood:1', { move: 'hold', subject: [4.6, 0.5, 1.1], dist: 3.0, az: -125, el: 8, lens: 32 },
      { after: ['he opens the door'], communicate: ['his hand on the door', 'it swings open a little more'], causes: ['his reach → the door opens'], attention: 'his hand and the door', expectations: { resolve: ['he will open the door'], create: ['day will come in'] }, evidence: ['observer says the figure opens the door'] }),
    S('welcome-home', 'gitwood:1', 'final:1', { move: 'hold', subject: [4.0, 0.5, 1.2], dist: 6.4, az: -100, el: 10, lens: 26 },
      { after: ['the door is wide open and the day floods in'], communicate: ['door wide open', 'bright light pours in'], causes: ['the open door → the day comes in'], attention: 'the doorway', expectations: { resolve: ['day will come in', 'the door will open'] }, emotion: 'arrival', evidence: ['observer says the door opens onto bright daylight'] }),
    S('f-rings', 'final:1', 'final:3', { move: 'crane', subject: radioTop, dist: 3.4, az: -14, el0: 8, el1: 18, lens: 28 },
      { after: ['the broadcast in daylight'], communicate: ['rings, bright room'], attention: 'the rings', evidence: ['observer names rings in daylight'] }),
    S('celebrate', 'final:3', 'final:5', { move: 'hold', subject: { node: 'leonardo', offset: [0, 0, 1.1] }, dist: 3.4, az: -70, el: 8, lens: 30 },
      { after: ['he is overjoyed'], communicate: ['he raises his arms, the open door behind him'], attention: 'the figure', emotion: 'triumph', evidence: ['observer says the figure raises his arms / celebrates'] }),
    S('to-the-door-machine', 'final:5', 'final:9', { move: 'track', subject: machine, offset: [-3.2, -1.8, -0.3], lens: 28 },
      { after: ['the machine flies to the open door'], communicate: ['the ornithopter heads for the doorway'], attention: 'the machine and the door', evidence: ['observer says the machine flies towards the door / light'] }),
    S('f-count', 'final:9', 'final:11', { move: 'hold', subject: abacus, dist: 1.9, az: -12, el: 18, lens: 40 },
      { after: ['the count is complete'], communicate: ['the abacus full'], attention: 'the beads', evidence: ['observer names the abacus'] }),
    S('f-gears', 'final:11', 'held:1', { move: 'hold', subject: gears, dist: 2.2, az: -30, el: 22, lens: 38 },
      { after: ['the machines keep turning'], communicate: ['gears turn on the beat'], attention: 'the gears', evidence: ['observer names turning gears'] }),
    S('morning-room', 'held:1', 'coda:1', { move: 'crane', subject: [1.2, 0.3, 1.2], dist: 6.4, az: -30, el0: 8, el1: 18, lens: 24 },
      { after: ['the workshop in full morning, door open, machine in the doorway'], communicate: ['wide, bright'], attention: 'the room', emotion: 'calm', evidence: ['observer describes the room in daylight with the door open'] }),
    S('on-air', 'coda:1', 'coda:5', { move: 'dolly', subject: radioFace, from: 3.2, to: 2.4, az: 8, el: 8, lens: 32 },
      { after: ['the radio is still on air'], communicate: ['the radio, glowing in daylight'], attention: 'the radio', evidence: ['observer names the radio'] }),
    S('credits', 'coda:5', 'end', { move: 'establish', subject: [1.0, 0.6, 1.3], dist: 6.4, az: -24, drift: 4, el: 14, lens: 24 },
      { after: ['the end'], communicate: ['wide room, end card'], attention: 'the room and the card', evidence: ['observer reads the end card'] }),
  ];
  if (V.patch) V.patch(shots, A);
  const errs = checkEpistemics(shots); if (errs.length) throw new Error('epistemic specs: ' + errs.join('; '));
  const extras = broadcastRings({ song, signals, tempo, channel: 'low', from: A('chorus1:1') - 0.05, anchor: { node: 'radio', offset: [0.3, 0.08, 2.46] }, gate: St => (St.things.radio?.ch.glow ?? 0) > 0.5, birth: 1.4, grow: 4, life: 1.2 });
  const production = { world, stage: { w: 1280, h: 720 }, duration: () => end, tempo, signals };
  return {
    id: V.id ?? 'systematic-cinematic', title: V.title ?? 'Systematic Cinematic (workshop cut)', fps: 24, production, lens: workshopLens({ shots, extras }), shots, song: SONG, tempo,
    expect: [
      { kind: 'brighter', name: 'Morning: the room is brighter after the door opens', from: [0, 240], to: [Math.ceil(A('final:1') * 24), Math.ceil(A('final:1') * 24) + 240], by: 0.04 },
      { kind: 'pulse', name: 'Rings answer the beat once the radio is up', prefix: 'ring', channel: 'glow', signal: 'low', frames: [Math.ceil(A('chorus1:1') * 24), Math.floor(A('chorus1:9') * 24)] },
    ],
    overlays: { title: { text: 'SYSTEMATIC CINEMATIC', sub: 'Future Radio · the workshop', from: 0.6, to: 5.0 }, end: { text: 'THE FUTURE', sub: 'is a production', from: A('coda:5') + 0.5, to: end }, sections: false },   // R2: the one-line card overflowed the frame; no section captions in a release cut
  };
}
