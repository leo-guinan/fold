// Experiment 10: three new stills only. Same room, lights and camera conventions as v9/stills.mjs.
//   glider: the control flying machine, daylight, mid-room, 3/4 (same camera as v9 'day machine-34')
//   decoy : the look-alike, night, at the machine's ceiling place, from below (same camera as v9 'night machine')
//   side  : ornithopter-v2 at its ceiling place at night, seen side-on (the camera-change option)
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
const D = 2 / 24, MID = [0.6, -0.4, 1.45], CEIL = [0.1, -0.6, 2.75];
const V = {
  glider: { asset: 'prop/glider', day: true, pos: MID, cam: { subject: MID, dist: 3.8, az: 40, el: 25, lens: 30 } },
  decoy: { asset: 'prop/fan-decoy', day: false, pos: CEIL, cam: { subject: [0.1, -0.6, 2.7], dist: 3.4, az: 0, el: -38, lens: 30 } },
  side: { asset: 'prop/ornithopter-v2', day: false, pos: CEIL, cam: { subject: [0.1, -0.6, 2.7], dist: 4.2, az: 235, el: -22, lens: 30 } },
};
export async function make({ store }, v) {
  const c = V[v];
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', 'systematic-cinematic', 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  const text = fs.readFileSync(path.join(STUDIO, 'worlds', 'workshop', 'canon.json'), 'utf8').replaceAll('"prop/ornithopter"', `"${c.asset}"`).replaceAll('"prop/ledger-station"', '"prop/ledger-station-v2"');
  const world = workshopWorld(store.assets, { production: `v10-${v}`, rules: [], canon: JSON.parse(text) });
  const E = [], W = (op, target, args) => E.push({ t: 0, dur: 0, op, actor: 'gaffer', target, args });
  if (c.day) { W('SKY', undefined, { color: [0.85, 0.82, 0.75], strength: 1.6 }); W('SET', 'room', { ch: { daylight: 1, door: 0 } }); }
  else { W('SKY', undefined, { color: [0.02, 0.025, 0.06], strength: 0.2 }); W('SET', 'room', { ch: { daylight: 0, door: 0 } }); }
  W('SET', 'writing-desk', { ch: { flame: 1 } }); W('SET', 'radio', { ch: { glow: 0.5 } }); W('SET', 'ledger', { ch: { tally: 0.25 } });
  W('MOVE', 'ornithopter', { pos: c.pos, rot: [0, 0, 0] }); W('SET', 'ornithopter', { ch: { build: 1, flap: 0 } }); W('MOVE', 'leonardo', { pos: [-4.0, -2.6, 0], rot: [0, 0, 135] });
  const L = c.day ? [['sun', { energy: 4 }], ['fill', { energy: 160, color: [1, 0.95, 0.88] }], ['candle', { energy: 14 }], ['radio-glow', { energy: 12 }]] : [['candle', { energy: 14 }], ['fill', { energy: 110, color: [0.45, 0.55, 1.0] }], ['sun', { energy: 0 }], ['radio-glow', { energy: 12 }]];
  for (const [id, a] of L) W('LIGHT', undefined, { id, ...a });
  for (const e of E) world.emit({ frame: 'workshop', ...e, args: { ...e.args } });
  const denied = world.log.events.filter(e => e.result === 'denied'); if (denied.length) throw new Error(JSON.stringify(denied.map(e => [e.op, e.target, e.reason])));
  const shots = [{ T0: 0, T1: D, name: v, camera: { move: 'hold', ...c.cam }, epistemic: { after: ['still'], communicate: [v], attention: 'ornithopter', evidence: ['observer'] } }];
  return { id: `v10-${v}`, title: `Exp10 still ${v}`, fps: 24, production: { world, stage: { w: 1280, h: 720 }, duration: () => D, tempo, signals }, lens: workshopLens({ shots }), shots, song: 'systematic-cinematic', tempo, expect: [], overlays: { sections: false } };
}
