// Experiment 11 (shared by forks 11a and 11b): stills built from existing assets and the Exp9/10 cameras.
// reveal-<obj>-L1/L2 : night, the SAME underside camera as the Exp10 target; L1 a small light at the hub/body,
//                      L2 strong light from below (more of the object shows). obj = decoy | real | redseat
// decoy-L3           : the decoy alone, daylight, mid-room, the same 3/4 camera as the Exp10 establishing view
// swap               : daylight; the flying machine taken down onto the floor, the paper fans hanging in its place
// dir-<none|sym|asym|rev>-t<0|1|2> : Gate 3, night wide; radio wakes, a link (or none) is drawn, the machine wakes
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
const D = 2 / 24, MID = [0.6, -0.4, 1.45], CEIL = [0.1, -0.6, 2.75], SIDE = [3.0, 0.6, 2.55];
const UNDER = { subject: [0.1, -0.6, 2.7], dist: 3.4, az: 0, el: -38, lens: 30 };
const Q34 = { subject: [MID[0], MID[1], MID[2] + 0.2], dist: 5.6, az: 35, el: 6, lens: 30 };
const WIDE = { subject: [1.5, 1.2, 1.7], dist: 6.6, az: -6, el: 12, lens: 24 };
const DIAL = [0.64, 2.70, 1.12], RX = [SIDE[0] - 0.3, SIDE[1], SIDE[2] - 0.15];
const aim = (s, t) => { const d = t.map((v, i) => v - s[i]), h = Math.hypot(d[0], d[1]); return { rot: [0, -Math.atan2(d[2], h) * 180 / Math.PI, Math.atan2(d[1], d[0]) * 180 / Math.PI], len: Math.hypot(...d) }; };
const ASSET = { decoy: 'prop/fan-decoy', real: 'prop/ornithopter-v2', redseat: 'prop/fan-decoy-red' };

export async function make({ store }, v) {
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', 'systematic-cinematic', 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  const obj = v.startsWith('reveal-') ? v.split('-')[1] : v === 'decoy-L3' ? 'decoy' : 'real';
  const text = fs.readFileSync(path.join(STUDIO, 'worlds', 'workshop', 'canon.json'), 'utf8').replaceAll('"prop/ornithopter"', `"${ASSET[obj]}"`).replaceAll('"prop/ledger-station"', '"prop/ledger-station-v2"');
  const world = workshopWorld(store.assets, { production: `v11-${v}`, rules: [], canon: JSON.parse(text) });
  const E = [], W = (t, op, target, args, actor = 'gaffer') => E.push({ t, dur: 0, op, actor, target, args });
  const day = v.endsWith('-L3') || v === 'swap';
  W(0, 'SKY', undefined, day ? { color: [0.85, 0.82, 0.75], strength: 1.6 } : { color: [0.02, 0.025, 0.06], strength: 0.2 });
  W(0, 'SET', 'room', { ch: { daylight: day ? 1 : 0, door: 0 } }); W(0, 'SET', 'writing-desk', { ch: { flame: 1 } }); W(0, 'SET', 'ledger', { ch: { tally: 0.25 } });
  W(0, 'SET', 'radio', { ch: { glow: v.startsWith('dir-') ? 0.1 : 0.5 } });
  W(0, 'MOVE', 'leonardo', { pos: [-4.0, -2.6, 0], rot: [0, 0, 135] });
  W(0, 'SET', 'ornithopter', { ch: { build: 1, flap: 0 } });
  W(0, 'MOVE', 'ornithopter', { pos: v === 'decoy-L3-mid' ? MID : v.startsWith('dir-') ? SIDE : CEIL, rot: [0, 0, v.startsWith('dir-') ? 90 : 0] });
  const L = day ? [['sun', { energy: 4 }], ['fill', { energy: 160, color: [1, 0.95, 0.88] }], ['candle', { energy: 14 }], ['radio-glow', { energy: 12 }]]
                : [['candle', { energy: 14 }], ['fill', { energy: 110, color: [0.45, 0.55, 1.0] }], ['sun', { energy: 0 }], ['radio-glow', { energy: v.startsWith('dir-') ? 2 : 12 }]];
  for (const [id, a] of L) W(0, 'LIGHT', undefined, { id, ...a });
  let cam = UNDER, n = 1;
  if (v.startsWith('reveal-')) {
    const lvl = v.split('-')[2];
    if (lvl === 'L1') W(0, 'LIGHT', undefined, { id: 'rev1', kind: 'point', pos: [0.1, -0.35, 2.35], color: [1, 0.85, 0.65], energy: 8 });
    if (lvl === 'L2') { W(0, 'LIGHT', undefined, { id: 'rev1', kind: 'point', pos: [0.1, -0.9, 1.9], color: [1, 0.95, 0.85], energy: 90 }); W(0, 'LIGHT', undefined, { id: 'rev2', kind: 'point', pos: [1.0, 0.2, 2.0], color: [1, 0.95, 0.85], energy: 60 }); W(0, 'LIGHT', undefined, { id: 'rev3', kind: 'point', pos: [-0.9, 0.2, 2.0], color: [1, 0.95, 0.85], energy: 60 }); }
  } else if (v === 'decoy-L3') cam = Q34;
  else if (v === 'swap') {
    W(0, 'MOVE', 'ornithopter', { pos: [0.9, -2.2, 0.3], rot: [0, 0, 20] });
    W(0, 'PLACE', undefined, { id: 'fans', asset: 'prop/fan-decoy', pos: CEIL, floating: true });
    cam = { subject: [0.4, -1.0, 1.5], dist: 3.8, az: 8, el: -14, lens: 20 };
  } else if (v.startsWith('dir-')) {
    const kind = v.split('-')[1], t = +v.split('-t')[1]; cam = WIDE;
    W(0, 'LIGHT', undefined, { id: 'mlight', kind: 'point', pos: [2.2, -0.4, 2.0], color: [1, 0.9, 0.75], energy: 45 });
    // three moments: t0 before (radio dark), t1 the link being drawn (radio lit), t2 after (link complete, machine down and flying)
    if (t >= 1) { W(0, 'SET', 'radio', { ch: { glow: 1 } }); W(0, 'LIGHT', undefined, { id: 'radio-glow', energy: 30 }); }
    const frac = t === 0 ? 0 : t === 1 ? 0.5 : 1;
    if (kind === 'sym' && t >= 1) {
      const a = aim(DIAL, RX);
      W(0, 'PLACE', undefined, { id: 'm_src', asset: 'vfx/signal-mark', pos: DIAL, scale: 1, floating: true, ch: { glow: 1 } });
      W(0, 'PLACE', undefined, { id: 'link', asset: 'vfx/signal-line', pos: DIAL, rot: a.rot, floating: true, ch: { len: a.len * frac, glow: 0.7 } });
      if (t === 2) W(0, 'PLACE', undefined, { id: 'm_rx', asset: 'vfx/signal-mark', pos: RX, scale: 1, floating: true, ch: { glow: 1 } });
    }
    if ((kind === 'asym' || kind === 'rev') && t >= 1) {
      const [s, e] = kind === 'asym' ? [DIAL, RX] : [RX, DIAL]; const a = aim(s, e);
      W(0, 'PLACE', undefined, { id: 'disc', asset: 'vfx/signal-disc', pos: s, rot: [0, 0, a.rot[2]], floating: true, ch: { glow: 1 } });
      W(0, 'PLACE', undefined, { id: 'link', asset: 'vfx/signal-arrow', pos: s, rot: a.rot, floating: true, ch: { len: a.len * frac, glow: 0.9 } });
      if (t === 2) W(0, 'PLACE', undefined, { id: 'm_rx', asset: 'vfx/signal-mark', pos: e, scale: 1, floating: true, ch: { glow: 1 } });
    }
    if (t === 2) W(0, 'MOVE', 'ornithopter', { pos: [SIDE[0] - 0.6, SIDE[1] - 0.3, SIDE[2] - 0.8], rot: [0, 12, 70] });
  }
  for (const e of E) world.emit({ frame: 'workshop', ...e, args: { ...e.args } });
  const denied = world.log.events.filter(e => e.result === 'denied'); if (denied.length) throw new Error(JSON.stringify(denied.map(e => [e.op, e.target, e.reason])));
  const shots = [{ T0: 0, T1: D, name: v, camera: { move: 'hold', ...cam }, epistemic: { after: ['still'], communicate: [v], attention: 'ornithopter', evidence: ['observer'] } }];
  return { id: `v11-${v}`, title: `Exp11 still ${v}`, fps: 24, production: { world, stage: { w: 1280, h: 720 }, duration: () => D, tempo, signals }, lens: workshopLens({ shots }), shots, song: 'systematic-cinematic', tempo, expect: [], overlays: { sections: false } };
}
