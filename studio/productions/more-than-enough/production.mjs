// MORE THAN ENOUGH: the chorus fixture, played by the workshop. ~22 s, 92 BPM, 8 bars.
//
// Each performer has one thing in the room, and the thing answers that performer's own part:
//   lead → the radio's dial and its light      tenor → the lamp over Agnolo's ledger
//   alto → the candle on Leonardo's desk       bass  → the ornithopter's wings
//   kick → rings from the antenna              every sung word → a bead on Agnolo's abacus
//
// The song map comes from the song pack, so beats, words and levels are the authored ones. Change a note in
// the pack and only the shots that can tell the difference have a new key: `studio.mjs music impact`.
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals, compileBoard, onTheMusic } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
import { broadcastRings } from '../../lib/effects.mjs';

export const SONG = 'more-than-enough';

export async function make({ store, song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', SONG, 'song.map.json'), 'utf8')) }) {
  const tempo = new TempoMap(song), signals = new Signals(song), music = onTheMusic(tempo, 0);
  const world = workshopWorld(store.assets, { production: 'more-than-enough', rules: [(S, e, c) => (e.args?.setup ? undefined : music(S, e, c))] });
  const W = e => world.emit({ frame: 'workshop', dur: 0, ...e });
  for (const e of [
    { op: 'SKY', args: { setup: true, color: [0.03, 0.05, 0.12], strength: 0.4 } },
    { op: 'SET', target: 'room', args: { setup: true, ch: { daylight: 0.04 } } },
    { op: 'SET', target: 'ledger', args: { setup: true, ch: { tally: 0 } } },
    { op: 'LIGHT', args: { setup: true, id: 'sun', energy: 0 } },
    { op: 'LIGHT', args: { setup: true, id: 'fill', energy: 60, color: [0.5, 0.6, 1.0] } },
    { op: 'LIGHT', args: { setup: true, id: 'bench-lamp', pos: [2.75, 0.75, 2.5], target: [3.45, 2.2, 1.15], energy: 170 } },
    { op: 'SET', target: 'radio', args: { setup: true, ch: { on_air: 1 } } },
  ]) W({ t: 0, actor: 'gaffer', ...e });

  // every sung word moves one bead, on the sixteenth it was written on
  const words = compileBoard({ rows: [], lyrics: [{ from: 'leave:1', to: 'enough:3', op: 'SET', actor: 'agnolo', beats: 0.35 }] }, tempo, { frame: 'workshop' });
  words.forEach((e, k) => W({ ...e, target: 'ledger', args: { ch: { tally: (k + 1) / words.length }, ease: 'linear', word: e.args.word } }));
  // the room warms as the last line arrives
  for (const e of compileBoard({ rows: [{ at: 'enough:1', on: 'bar', op: 'LIGHT', actor: 'gaffer', beats: 4, args: { id: 'fill', energy: 110, color: [1.0, 0.82, 0.6] } }] }, tempo, { frame: 'workshop' })) W(e);
  const denied = world.log.events.filter(e => e.result === 'denied');
  if (denied.length) throw new Error('board refused: ' + denied.map(e => `${e.op} ${e.target ?? ''} at ${e.t.toFixed(2)}: ${e.reason}`).join('; '));

  const fps = 24, A = a => Math.round(tempo.at(a) * fps) / fps; // cuts sit on whole frames, or the first frame of a shot shows the one before
  const end = Math.min(song.duration, A('enough:1') + 8 * tempo.beat + 0.9);
  const shots = [
    { T0: 0, T1: A('song:1'), name: 'candle', camera: { move: 'dolly', subject: { node: 'writing-desk', offset: [0, 0, 1.0] }, from: 3.6, to: 2.5, az: -20, el: 16, lens: 34 } },
    { T0: A('song:1'), T1: A('have:1'), name: 'radio', camera: { move: 'dolly', subject: { node: 'radio', offset: [0, 0, 1.35] }, from: 3.8, to: 2.5, az: 10, el: 8, lens: 30 } },
    { T0: A('have:1'), T1: A('enough:1'), name: 'abacus', camera: { move: 'inspect', subject: { node: 'ledger', offset: [0.45, 0.1, 1.14] }, dist: 2.0, az: -14, el: 22, drift: 12, lens: 40 } },
    { T0: A('enough:1'), T1: end, name: 'everyone', camera: { move: 'dolly', subject: [0.1, 1.0, 1.35], from: 4.4, to: 7.6, az: -6, el: 15, lens: 23 } },
  ];
  const rings = broadcastRings({ song, signals, tempo, anchor: { node: 'radio', offset: [0.3, 0.08, 2.46] }, grow: 2.2, life: 1.1, rise: 0.6 });
  const extras = (T, t, F, S) => {
    const node = id => F.nodes.find(n => n.id === id), light = id => F.lights.find(l => l.id === id), L = ch => (signals.level(ch, t) + signals.level(ch, t - .05) + signals.level(ch, t - .1) + signals.level(ch, t - .15)) / 4, // lamps and wings have some weight
      set = (id, ch) => { const n = node(id); if (n) n.ch = { ...n.ch, ...ch }; };
    set('radio', { glow: .15 + .85 * L('lead') }); light('radio-glow').energy = 4 + 34 * L('lead');
    set('writing-desk', { flame: .35 + .65 * L('alto') }); light('candle').energy = 3 + 22 * L('alto');
    light('bench-lamp').energy *= .25 + 1.5 * L('tenor');
    set('ornithopter', { flap: .22 * L('bass') });
    rings(T, t, F, S);
  };
  return {
    id: 'more-than-enough', title: 'More Than Enough', fps, shots, song: SONG, tempo,
    production: { world, stage: { w: 1280, h: 720 }, duration: () => end, tempo, signals }, lens: workshopLens({ shots, extras }),
    expect: [{ kind: 'pulse', name: 'A ring leaves the antenna on every kick', prefix: 'ring', channel: 'glow', signal: 'kick', frames: [0, Math.floor(end * 24)] }],
    overlays: { sections: false },
  };
}
