// Experiment 8, Gate 1 diagnostic: is the flying machine recognizable as an ASSET, away from its ceiling staging?
// The machine at eye level in the middle of the room, daylight, four held views (side, 3/4 above, front, below).
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
export const SONG = 'systematic-cinematic';
const D = 2 / 24, C = [0.6, -0.4, 1.45];
const V = [['side', 90, 5], ['three-quarter-above', 40, 30], ['front', 0, 5], ['below', 30, -30]];
export async function make({ store }) {
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', 'systematic-cinematic', 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  const world = workshopWorld(store.assets, { production: 'v8-machine', rules: [] });
  const E = [], W = (t, op, actor, target, args) => E.push({ t, dur: 0, op, actor, target, args });
  W(0, 'SKY', 'gaffer', undefined, { color: [0.85, 0.82, 0.75], strength: 1.6 }); W(0, 'SET', 'gaffer', 'room', { ch: { daylight: 1 } });
  W(0, 'MOVE', 'gaffer', 'ornithopter', { pos: C, rot: [0, 0, 0] }); W(0, 'MOVE', 'gaffer', 'leonardo', { pos: [-4.0, -2.6, 0], rot: [0, 0, 135] });
  W(0, 'SET', 'gaffer', 'ornithopter', { ch: { flap: 0.25 } });
  for (const [id, a] of [['sun', { energy: 4 }], ['fill', { energy: 160, color: [1, 0.95, 0.88] }]]) W(0, 'LIGHT', 'gaffer', undefined, { id, ...a });
  for (const e of E) world.emit({ frame: 'workshop', ...e, args: { ...e.args } });
  const denied = world.log.events.filter(e => e.result === 'denied'); if (denied.length) throw new Error(JSON.stringify(denied.map(e => [e.op, e.reason])));
  const shots = V.map(([n, az, el], i) => ({ T0: i * D, T1: (i + 1) * D, name: n, camera: { move: 'hold', subject: C, dist: 3.4, az, el, lens: 30 }, epistemic: { after: ['diagnostic'], communicate: ['machine'], attention: 'ornithopter', evidence: ['observer'] } }));
  return { id: 'v8-machine', title: 'Exp8 machine diagnostic', fps: 24, production: { world, stage: { w: 1280, h: 720 }, duration: () => V.length * D, tempo, signals }, lens: workshopLens({ shots }), shots, song: 'systematic-cinematic', tempo, expect: [], overlays: { sections: false } };
}
