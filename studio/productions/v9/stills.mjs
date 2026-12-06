// Experiment 9: matched recognition stills, original vs revised assets. Identical cameras, lights and positions;
// the only difference is the asset version of the flying machine and the ledger station (abacus).
//   night close-front (production look): machine at its ceiling place seen from below (as Exp8), abacus, radio, desk
//   daylight diagnostic: machine alone at eye level mid-room (3/4 and side), abacus in daylight
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
const D = 2 / 24, MID = [0.6, -0.4, 1.45];
export const PLAN = [
  ['night', 'machine', { subject: [0.1, -0.6, 2.7], dist: 3.4, az: 0, el: -38, lens: 30 }],
  ['night', 'abacus', { subject: [3.92, 1.88, 1.3], dist: 2.2, az: -20, el: 10, lens: 32 }],
  ['night', 'radio', { subject: [0.45, 2.85, 1.25], dist: 2.4, az: 0, el: 8, lens: 32 }],
  ['night', 'desk', { subject: [-1.6, 1.25, 0.95], dist: 2.2, az: 6, el: 18, lens: 32 }],
  ['day', 'machine-34', { subject: MID, dist: 3.8, az: 40, el: 25, lens: 30 }],
  ['day', 'machine-side', { subject: MID, dist: 3.8, az: 90, el: 6, lens: 30 }],
  ['day', 'abacus', { subject: [3.92, 1.88, 1.3], dist: 2.2, az: -20, el: 10, lens: 32 }],
];
export async function make({ store }, version) {
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', 'systematic-cinematic', 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  let text = fs.readFileSync(path.join(STUDIO, 'worlds', 'workshop', 'canon.json'), 'utf8');
  if (version === 'rev') text = text.replaceAll('"prop/ornithopter"', '"prop/ornithopter-v2"').replaceAll('"prop/ledger-station"', '"prop/ledger-station-v2"');
  const world = workshopWorld(store.assets, { production: `v9-${version}`, rules: [], canon: JSON.parse(text) });
  const E = [], W = (t, op, actor, target, args) => E.push({ t, dur: 0, op, actor, target, args });
  W(0, 'SKY', 'gaffer', undefined, { color: [0.02, 0.025, 0.06], strength: 0.2 }); W(0, 'SET', 'gaffer', 'room', { ch: { daylight: 0, door: 0 } });
  W(0, 'SET', 'gaffer', 'writing-desk', { ch: { flame: 1 } }); W(0, 'SET', 'gaffer', 'radio', { ch: { glow: 0.5 } }); W(0, 'SET', 'gaffer', 'ledger', { ch: { tally: 0.25 } });
  W(0, 'MOVE', 'gaffer', 'ornithopter', { pos: [0.1, -0.6, 2.75], rot: [0, 0, 0] }); W(0, 'SET', 'gaffer', 'ornithopter', { ch: { build: 1, flap: 0 } });
  W(0, 'MOVE', 'gaffer', 'leonardo', { pos: [-4.0, -2.6, 0], rot: [0, 0, 135] });
  for (const [id, a] of [['candle', { energy: 14 }], ['fill', { energy: 110, color: [0.45, 0.55, 1.0] }], ['sun', { energy: 0 }], ['radio-glow', { energy: 12 }]]) W(0, 'LIGHT', 'gaffer', undefined, { id, ...a });
  const tDay = PLAN.findIndex(p => p[0] === 'day') * D;
  W(tDay, 'SKY', 'gaffer', undefined, { color: [0.85, 0.82, 0.75], strength: 1.6 }); W(tDay, 'SET', 'gaffer', 'room', { ch: { daylight: 1 } });
  W(tDay, 'LIGHT', 'gaffer', undefined, { id: 'sun', energy: 4 }); W(tDay, 'LIGHT', 'gaffer', undefined, { id: 'fill', energy: 160, color: [1, 0.95, 0.88] });
  W(tDay, 'MOVE', 'gaffer', 'ornithopter', { pos: MID }); W(tDay, 'SET', 'gaffer', 'ornithopter', { ch: { flap: 0 } });   // resting pose, both versions
  for (const e of E) world.emit({ frame: 'workshop', ...e, args: { ...e.args } });
  const denied = world.log.events.filter(e => e.result === 'denied'); if (denied.length) throw new Error(JSON.stringify(denied.map(e => [e.op, e.target, e.reason])));
  const shots = PLAN.map(([l, n, c], i) => ({ T0: i * D, T1: (i + 1) * D, name: `${l}-${n}`, camera: { move: 'hold', ...c }, epistemic: { after: ['recognition still'], communicate: [n], attention: n, evidence: ['observer'] } }));
  return { id: `v9-${version}`, title: `Exp9 stills (${version})`, fps: 24, production: { world, stage: { w: 1280, h: 720 }, duration: () => PLAN.length * D, tempo, signals }, lens: workshopLens({ shots }), shots, song: 'systematic-cinematic', tempo, expect: [], overlays: { sections: false } };
}
