// Experiment 8, Gate 1: object identification stills. Each shot is a held camera for 2 frames (one is used).
// Night block, then day block (the world switches lighting at the cut). Close shots frame one object; wide shots
// frame the room. Objects: radio, invention bench (gears), ornithopter (flying machine), ledger station (abacus),
// writing desk (candle). Rendered in two looks/resolutions: pixel7 @ mv (320x180) and lowpoly @ draft (640x360).
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
export const SONG = 'systematic-cinematic';
const D = 2 / 24;
const OBJ = {
  radio: { subject: [0.45, 2.85, 1.25], dist: 2.4, el: 8, lens: 32 },
  bench: { subject: [2.55, -1.0, 1.05], dist: 2.4, el: 22, lens: 32 },
  ornithopter: { subject: [0.1, -0.6, 2.7], dist: 3.2, el: -38, lens: 30 },   // from below at 38 deg: the wing planform, not the edge
  ledger: { subject: [3.84, 1.94, 1.25], dist: 1.8, el: 14, lens: 32, az0: -20 },   // the abacus end of the station
  desk: { subject: [-1.6, 1.25, 0.95], dist: 2.2, el: 18, lens: 32, az0: 6 },
};
export const PLAN = [];
for (const light of ['night', 'day']) {
  for (const [o, c] of Object.entries(OBJ)) PLAN.push({ light, kind: 'close-front', obj: o, cam: { move: 'hold', subject: c.subject, dist: c.dist, az: c.az0 ?? 0, el: c.el, lens: c.lens } });
  if (light === 'night') for (const o of ['radio', 'bench', 'ornithopter']) { const c = OBJ[o]; PLAN.push({ light, kind: 'close-side', obj: o, cam: { move: 'hold', subject: c.subject, dist: c.dist, az: 60, el: c.el, lens: c.lens } }); }
  PLAN.push({ light, kind: 'wide', obj: 'room', cam: { move: 'hold', subject: [0.8, 0.9, 1.5], dist: 7.4, az: -8, el: 15, lens: 20 } });
}
export async function make({ store }) {
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', 'systematic-cinematic', 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  const world = workshopWorld(store.assets, { production: 'v8-objects', rules: [] });
  const E = [], W = (t, op, actor, target, args, dur = 0) => E.push({ t, dur, op, actor, target, args });
  W(0, 'SKY', 'gaffer', undefined, { color: [0.02, 0.025, 0.06], strength: 0.2 });
  W(0, 'SET', 'gaffer', 'room', { ch: { daylight: 0, door: 0 } });
  W(0, 'SET', 'gaffer', 'writing-desk', { ch: { flame: 1 } }); W(0, 'SET', 'gaffer', 'radio', { ch: { glow: 0.5 } });
  W(0, 'MOVE', 'gaffer', 'ornithopter', { pos: [0.1, -0.6, 2.75], rot: [0, 0, 0] });
  W(0, 'MOVE', 'gaffer', 'leonardo', { pos: [-4.0, -2.6, 0], rot: [0, 0, 135] });   // out of the way, in a corner
  for (const [id, a] of [['candle', { energy: 14 }], ['fill', { energy: 110, color: [0.45, 0.55, 1.0] }], ['sun', { energy: 0 }], ['radio-glow', { energy: 12 }]]) W(0, 'LIGHT', 'gaffer', undefined, { id, ...a });
  const tDay = PLAN.findIndex(p => p.light === 'day') * D;
  W(tDay, 'SKY', 'gaffer', undefined, { color: [0.85, 0.82, 0.75], strength: 1.6 });
  W(tDay, 'SET', 'gaffer', 'room', { ch: { daylight: 1 } }); W(tDay, 'LIGHT', 'gaffer', undefined, { id: 'sun', energy: 4 });
  W(tDay, 'LIGHT', 'gaffer', undefined, { id: 'fill', energy: 160, color: [1, 0.95, 0.88] });
  for (const e of E) world.emit({ frame: 'workshop', ...e, args: { ...e.args } });
  const denied = world.log.events.filter(e => e.result === 'denied'); if (denied.length) throw new Error('refused: ' + JSON.stringify(denied.map(e => [e.op, e.reason])));
  const shots = PLAN.map((p, i) => ({ T0: i * D, T1: (i + 1) * D, name: `${p.light}-${p.kind}-${p.obj}`, camera: p.cam, epistemic: { after: ['identification still'], communicate: ['an object'], attention: p.obj, evidence: ['observer'] } }));
  const dur = PLAN.length * D;
  return { id: 'v8-objects', title: 'Exp8 Gate 1 object stills', fps: 24, production: { world, stage: { w: 1280, h: 720 }, duration: () => dur, tempo, signals }, lens: workshopLens({ shots }), shots, song: 'systematic-cinematic', tempo, expect: [], overlays: { sections: false } };
}
