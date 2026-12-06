// Experiment 12 stills. Observation menu, identical for both targets (t = decoy | real), target at its ceiling place:
//  o2 hires (L0 night, rendered at full resolution without the pixel look)   o3 hub close-up   o4 side view
//  o5 straight up from below (body or its absence)   o6 wide daylight room, both objects (the other one on the floor)
//  o7 the attachment to the ceiling   o8-f0/f1/f2 three moments of the object's behaviour (machine flaps; fans turn)
// (o1 brighter underside = Exp11 L2 frames p6 / n1, reused.)
// Gate 4 (g4-<cond>-t<0|1|2>): radio = source, machine = receiver; receiver change = the machine down on the floor.
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
const D = 2 / 24, CEIL = [0.1, -0.6, 2.75], FLOOR = [0.9, -2.2, 0.3];
const UNDER = { subject: [0.1, -0.6, 2.7], dist: 3.4, az: 0, el: -38, lens: 30 };
const DIAL = [0.64, 2.70, 1.12];
const aim = (s, t) => { const d = t.map((v, i) => v - s[i]), h = Math.hypot(d[0], d[1]); return { rot: [0, -Math.atan2(d[2], h) * 180 / Math.PI, Math.atan2(d[1], d[0]) * 180 / Math.PI], len: Math.hypot(...d) }; };
export async function make({ store }, v) {
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', 'systematic-cinematic', 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  const g4 = v.startsWith('g4-'); const t = g4 ? 'real' : v.split('-')[0]; const view = g4 ? null : v.split('-').slice(1).join('-');
  const text = fs.readFileSync(path.join(STUDIO, 'worlds', 'workshop', 'canon.json'), 'utf8').replaceAll('"prop/ornithopter"', `"${t === 'decoy' ? 'prop/fan-decoy' : 'prop/ornithopter-v2'}"`).replaceAll('"prop/ledger-station"', '"prop/ledger-station-v2"');
  const world = workshopWorld(store.assets, { production: `v12-${v}`, rules: [], canon: JSON.parse(text) });
  const E = [], W = (tt, op, target, args, actor = 'gaffer') => E.push({ t: tt, dur: 0, op, actor, target, args });
  const day = view === 'o6';
  W(0, 'SKY', undefined, day ? { color: [0.85, 0.82, 0.75], strength: 1.6 } : { color: [0.02, 0.025, 0.06], strength: 0.2 });
  W(0, 'SET', 'room', { ch: { daylight: day ? 1 : 0, door: 0 } }); W(0, 'SET', 'writing-desk', { ch: { flame: 1 } }); W(0, 'SET', 'ledger', { ch: { tally: 0.25 } });
  W(0, 'SET', 'radio', { ch: { glow: g4 ? 0.1 : 0.5 } });
  W(0, 'MOVE', 'leonardo', { pos: [-4.0, -2.6, 0], rot: [0, 0, 135] });
  W(0, 'SET', 'ornithopter', { ch: { build: 1, flap: 0 } }); W(0, 'MOVE', 'ornithopter', { pos: CEIL, rot: [0, 0, 0] });
  const L = day ? [['sun', { energy: 4 }], ['fill', { energy: 160, color: [1, 0.95, 0.88] }], ['candle', { energy: 14 }], ['radio-glow', { energy: 12 }]]
                : [['candle', { energy: 14 }], ['fill', { energy: 110, color: [0.45, 0.55, 1.0] }], ['sun', { energy: 0 }], ['radio-glow', { energy: g4 ? 2 : 12 }]];
  for (const [id, a] of L) W(0, 'LIGHT', undefined, { id, ...a });
  const work = () => W(0, 'LIGHT', undefined, { id: 'work', kind: 'point', pos: [0.1, -1.4, 1.9], color: [1, 0.9, 0.75], energy: 35 });
  let cam = UNDER;
  if (view === 'o2') cam = UNDER;
  else if (view === 'o3') { work(); cam = { subject: [0.1, -0.6, 2.7], dist: 1.3, az: 0, el: -38, lens: 30 }; }
  else if (view === 'o4') { work(); W(0, 'LIGHT', undefined, { id: 'work2', kind: 'point', pos: [1.8, -0.6, 2.2], color: [1, 0.9, 0.75], energy: 30 }); cam = { subject: [0.1, -0.6, 2.6], dist: 3.6, az: 90, el: -8, lens: 30 }; }
  else if (view === 'o5') { work(); cam = { subject: [0.1, -0.6, 2.7], dist: 2.4, az: 0, el: -80, lens: 30 }; }
  else if (view === 'o6') {
    W(0, 'PLACE', undefined, { id: 'other', asset: t === 'decoy' ? 'prop/ornithopter-v2' : 'prop/fan-decoy', pos: FLOOR, rot: [0, 0, 20], floating: true, ch: { build: 1, flap: 0 } });
    if (t === 'decoy') {} // the target hangs at CEIL in both
    cam = { subject: [0.4, -1.0, 1.5], dist: 3.8, az: 8, el: -14, lens: 20 };
  } else if (view === 'o7') { work(); cam = { subject: [0.1, -0.6, 3.05], dist: 1.6, az: 60, el: 4, lens: 30 }; }
  else if (view && view.startsWith('o8')) {
    work(); const f = +view.slice(-1);
    if (t === 'real') W(0, 'SET', 'ornithopter', { ch: { flap: [0, 0.18, 0.36][f] } });
    else W(0, 'MOVE', 'ornithopter', { pos: CEIL, rot: [0, 0, [0, 25, 50][f]] });
  } else if (g4) {
    // g4-<A|B|C|D>-t<k>: t0 radio dark, machine hangs; t1 radio lit (source change); t2 machine down on the floor (receiver change)
    // A: dependent (nothing else near the machine)  B: independent (Leonardo walks over, reaches, takes it down)
    // C: A + arrow radio->machine   D: B + arrow radio->machine (contradicts the staged cause)
    const c = v.split('-')[1], k = +v.split('-t')[1];
    const SIDE = [3.0, 0.6, 2.55], LAND = [0.5, -0.7, 0.25];
    cam = { subject: [1.5, 1.2, 1.7], dist: 6.6, az: -6, el: 12, lens: 24 };   // the Exp11 Gate 3 camera
    W(0, 'MOVE', 'ornithopter', { pos: SIDE, rot: [0, 0, 90] });
    W(0, 'LIGHT', undefined, { id: 'mlight', kind: 'point', pos: [2.2, -0.4, 2.0], color: [1, 0.9, 0.75], energy: 45 });
    W(0, 'LIGHT', undefined, { id: 'flight', kind: 'point', pos: [1.5, -1.2, 1.4], color: [1, 0.9, 0.75], energy: 25 });
    W(0, 'MOVE', 'leonardo', { pos: [-1.8, 1.4, 0], rot: [0, 0, -60] });
    if (k >= 1) { W(0, 'SET', 'radio', { ch: { glow: 1 } }); W(0, 'LIGHT', undefined, { id: 'radio-glow', energy: 30 }); }
    const indep = c === 'B' || c === 'D';
    if (indep && k === 1) { W(0, 'MOVE', 'leonardo', { pos: [1.3, 0.5, 0], rot: [0, 0, 60] }); W(0, 'SET', 'leonardo', { ch: { reach: 1 } }); }
    if (indep && k === 2) { W(0, 'MOVE', 'leonardo', { pos: [1.15, -0.45, 0], rot: [0, 0, 100] }); W(0, 'SET', 'leonardo', { ch: { reach: 1 } }); }
    if (k === 2) W(0, 'MOVE', 'ornithopter', { pos: LAND, rot: [0, 0, 70] });
    if ((c === 'C' || c === 'D') && k >= 1) {
      const RX = k === 2 ? [LAND[0], LAND[1], LAND[2] + 0.35] : [SIDE[0] - 0.3, SIDE[1], SIDE[2] - 0.15]; const a = aim(DIAL, RX);
      W(0, 'PLACE', undefined, { id: 'disc', asset: 'vfx/signal-disc', pos: DIAL, rot: [0, 0, a.rot[2]], floating: true, ch: { glow: 1 } });
      W(0, 'PLACE', undefined, { id: 'link', asset: 'vfx/signal-arrow', pos: DIAL, rot: a.rot, floating: true, ch: { len: a.len * (k === 1 ? 0.5 : 1), glow: 0.9 } });
    }
  }
  for (const e of E) world.emit({ frame: 'workshop', ...e, args: { ...e.args } });
  const denied = world.log.events.filter(e => e.result === 'denied'); if (denied.length) throw new Error(JSON.stringify(denied.map(e => [e.op, e.target, e.reason])));
  const shots = [{ T0: 0, T1: D, name: v, camera: { move: 'hold', ...cam }, epistemic: { after: ['still'], communicate: [v], attention: 'ornithopter', evidence: ['observer'] } }];
  return { id: `v12-${v}`, title: `Exp12 still ${v}`, fps: 24, production: { world, stage: { w: 1280, h: 720 }, duration: () => D, tempo, signals }, lens: workshopLens({ shots }), shots, song: 'systematic-cinematic', tempo, expect: [], overlays: { sections: false } };
}
