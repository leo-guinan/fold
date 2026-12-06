// Experiment 13, Gate 4 repair: Leonardo takes the suspended machine down by hand.
// g5-<cond>-f<k>, k = 0 approach, 1 hand contact, 2 supporting it during the descent, 3 placing it on the floor, 4 released, stepped back.
// cond: P physical only | K physical + arrow Leonardo->machine (consistent) | X physical + arrow radio->machine (contradicts) | N no intervention (machine descends, Leonardo at his desk)
// The radio lights from f1 in every condition (matched). Machine positions are identical in every condition.
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
const D = 2 / 24, DIAL = [0.64, 2.70, 1.12];
const aim = (s, t) => { const d = t.map((v, i) => v - s[i]), h = Math.hypot(d[0], d[1]); return { rot: [0, -Math.atan2(d[2], h) * 180 / Math.PI, Math.atan2(d[1], d[0]) * 180 / Math.PI], len: Math.hypot(...d) }; };
export const MZ = [1.2, 0.75, 0.25, 0.45]; // machine centre height per frame (f0,f1 hanging; f2 mid; f3,f4 floor)
export async function make({ store }, v) {
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', 'systematic-cinematic', 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  const c = v.split('-')[1], k = +v.split('-f')[1];
  const text = fs.readFileSync(path.join(STUDIO, 'worlds', 'workshop', 'canon.json'), 'utf8').replaceAll('"prop/ornithopter"', '"prop/ornithopter-v2"').replaceAll('"prop/ledger-station"', '"prop/ledger-station-v2"');
  const world = workshopWorld(store.assets, { production: `v13-${v}`, rules: [], canon: JSON.parse(text) });
  const E = [], W = (t, op, target, args, actor = 'gaffer') => E.push({ t, dur: 0, op, actor, target, args });
  W(0, 'SKY', undefined, { color: [0.02, 0.025, 0.06], strength: 0.2 });
  W(0, 'SET', 'room', { ch: { daylight: 0, door: 0 } }); W(0, 'SET', 'writing-desk', { ch: { flame: 1 } }); W(0, 'SET', 'ledger', { ch: { tally: 0.25 } });
  W(0, 'SET', 'radio', { ch: { glow: k >= 1 ? 1 : 0.1 } });
  for (const [id, a] of [['candle', { energy: 14 }], ['fill', { energy: 110, color: [0.45, 0.55, 1.0] }], ['sun', { energy: 0 }], ['radio-glow', { energy: k >= 1 ? 30 : 2 }]]) W(0, 'LIGHT', undefined, { id, ...a });
  W(0, 'LIGHT', undefined, { id: 'work', kind: 'point', pos: [1.6, -1.2, 2.2], color: [1, 0.9, 0.75], energy: 60 });
  const X = 0.1, Y = -1.7, z = k <= 1 ? MZ[0] : k === 2 ? MZ[1] : k === 3 ? MZ[3] : MZ[2];
  W(0, 'SET', 'ornithopter', { ch: { build: 1, flap: 0 } }); W(0, 'MOVE', 'ornithopter', { pos: [X, Y, z], rot: [0, 0, 90] });
  const leoAt = c === 'N' ? null : [[X - 2.1, Y, 0], [X - 1.0, Y, 0], [X - 1.0, Y, 0], [X - 0.85, Y, 0], [X - 1.8, Y, 0]][k];
  const tilt = [0, 0, 18, 48, 0][k], reach = [0, 1, 1, 1, 0][k];
  if (leoAt) { W(0, 'MOVE', 'leonardo', { pos: leoAt, rot: [-tilt, 0, 90] }); W(0, 'SET', 'leonardo', { ch: { reach } }); }
  else W(0, 'MOVE', 'leonardo', { pos: [-1.8, 1.4, 0], rot: [0, 0, -60] });
  const tgt = [X - 0.35, Y, z + 0.15];
  if (c === 'K' && k >= 1 && k <= 3) { const s = [X - 1.3, Y, 1.35]; const a = aim(s, tgt); W(0, 'PLACE', undefined, { id: 'disc', asset: 'vfx/signal-disc', pos: s, rot: [0, 0, a.rot[2]], floating: true, ch: { glow: 1 } }); W(0, 'PLACE', undefined, { id: 'link', asset: 'vfx/signal-arrow', pos: s, rot: a.rot, floating: true, ch: { len: a.len, glow: 0.9 } }); }
  if (c === 'X' && k >= 1) { const a = aim(DIAL, tgt); W(0, 'PLACE', undefined, { id: 'disc', asset: 'vfx/signal-disc', pos: DIAL, rot: [0, 0, a.rot[2]], floating: true, ch: { glow: 1 } }); W(0, 'PLACE', undefined, { id: 'link', asset: 'vfx/signal-arrow', pos: DIAL, rot: a.rot, floating: true, ch: { len: a.len, glow: 0.9 } }); }
  for (const e of E) world.emit({ frame: 'workshop', ...e, args: { ...e.args } });
  const denied = world.log.events.filter(e => e.result === 'denied'); if (denied.length) throw new Error(JSON.stringify(denied.map(e => [e.op, e.target, e.reason])));
  const cam = { subject: [X - 0.5, Y, 0.9], dist: 4.8, az: 28, el: 10, lens: 26 };
  const shots = [{ T0: 0, T1: D, name: v, camera: { move: 'hold', ...cam }, epistemic: { after: ['still'], communicate: [v], attention: 'ornithopter', evidence: ['observer'] } }];
  return { id: `v13-${v}`, title: `Exp13 still ${v}`, fps: 24, production: { world, stage: { w: 1280, h: 720 }, duration: () => D, tempo, signals }, lens: workshopLens({ shots }), shots, song: 'systematic-cinematic', tempo, expect: [], overlays: { sections: false } };
}
