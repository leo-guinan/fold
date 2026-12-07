// Experiment 14 stills.
// Pair (book | box) on the floor at O:  <obj>-clear (daylight 3/4 close)  <obj>-top (dim, straight down: the restricted view)
//   <obj>-side (dim, low side view of the +x face: pages or clasp)  <obj>-wide (daylight; context prop beside it: ink+quill | key)
// Gate 4 v2 (g6-<cond>-f<k>): suspended machine on a rope from a ceiling hook; Leonardo (maquette v2) supports, unhooks, lowers, places, releases.
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';
const D = 2 / 24, O = [-0.6, -1.3, 0], DIAL = [0.64, 2.70, 1.12];
const aim = (s, t) => { const d = t.map((v, i) => v - s[i]), h = Math.hypot(d[0], d[1]); return { rot: [0, -Math.atan2(d[2], h) * 180 / Math.PI, Math.atan2(d[1], d[0]) * 180 / Math.PI], len: Math.hypot(...d) }; };
export async function make({ store }, v) {
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', 'systematic-cinematic', 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  const g6 = v.startsWith('g6-');
  let text = fs.readFileSync(path.join(STUDIO, 'worlds', 'workshop', 'canon.json'), 'utf8').replaceAll('"prop/ornithopter"', '"prop/ornithopter-v2"').replaceAll('"prop/ledger-station"', '"prop/ledger-station-v2"');
  if (g6) text = text.replaceAll('"char/maquette-leonardo"', '"char/maquette-leonardo-v2"');
  const world = workshopWorld(store.assets, { production: `v14-${v}`, rules: [], canon: JSON.parse(text) });
  const E = [], W = (t, op, target, args, actor = 'gaffer') => E.push({ t, dur: 0, op, actor, target, args });
  let cam;
  if (!g6) {
    const [obj, view] = v.split('-'); const day = view === 'clear' || view === 'wide';
    W(0, 'SKY', undefined, day ? { color: [0.85, 0.82, 0.75], strength: 1.6 } : { color: [0.02, 0.025, 0.06], strength: 0.2 });
    W(0, 'SET', 'room', { ch: { daylight: day ? 1 : 0, door: 0 } }); W(0, 'SET', 'writing-desk', { ch: { flame: 1 } });
    for (const [id, a] of day ? [['sun', { energy: 4 }], ['fill', { energy: 160, color: [1, 0.95, 0.88] }]] : [['sun', { energy: 0 }], ['fill', { energy: 60, color: [0.45, 0.55, 1.0] }]]) W(0, 'LIGHT', undefined, { id, ...a });
    if (!day) W(0, 'LIGHT', undefined, { id: 'lamp', kind: 'point', pos: [O[0] + 0.8, O[1] - 0.6, 1.2], color: [1, 0.85, 0.6], energy: view === 'top' ? 6 : 10 });
    W(0, 'MOVE', 'leonardo', { pos: [-4.0, -2.6, 0], rot: [0, 0, 135] });
    W(0, 'SET', 'ornithopter', { ch: { build: 1, flap: 0 } }); W(0, 'MOVE', 'ornithopter', { pos: [3.0, 0.6, 2.55], rot: [0, 0, 90] });
    W(0, 'PLACE', undefined, { id: 'target', asset: obj === 'book' ? 'prop/closed-book' : 'prop/wood-box', pos: O, rot: [0, 0, 0] });
    if (view === 'wide') W(0, 'PLACE', undefined, { id: 'ctx', asset: obj === 'book' ? 'prop/ink-quill' : 'prop/iron-key', pos: [O[0] + 0.05, O[1] - 0.32, 0], rot: [0, 0, 30] });
    const S = [O[0], O[1], 0.04];
    cam = { clear: { subject: S, dist: 0.95, az: 55, el: 28, lens: 30 }, top: { subject: S, dist: 1.05, az: 0, el: 88, lens: 30 },
            side: { subject: S, dist: 1.0, az: 90, el: 16, lens: 30 }, wide: { subject: [O[0], O[1], 0.3], dist: 2.6, az: 40, el: 32, lens: 28 } }[view];
  } else {
    const c = v.split('-')[1], k = +v.split('-f')[1];
    W(0, 'SKY', undefined, { color: [0.02, 0.025, 0.06], strength: 0.2 });
    W(0, 'SET', 'room', { ch: { daylight: 0, door: 0 } }); W(0, 'SET', 'writing-desk', { ch: { flame: 1 } });
    W(0, 'SET', 'radio', { ch: { glow: k >= 1 ? 1 : 0.1 } });
    for (const [id, a] of [['candle', { energy: 14 }], ['fill', { energy: 110, color: [0.45, 0.55, 1.0] }], ['sun', { energy: 0 }], ['radio-glow', { energy: k >= 1 ? 30 : 2 }]]) W(0, 'LIGHT', undefined, { id, ...a });
    W(0, 'LIGHT', undefined, { id: 'work', kind: 'point', pos: [1.4, -2.2, 2.4], color: [1, 0.9, 0.75], energy: 70 });
    // Machine body along y, Leonardo stands at its +x side facing -x (heading -90 => his forward is world -x).
    const MX = 0.2, MY = -1.5, HOOK = [MX, MY, 3.5];
    // f0 away, f1 support overhead (hooked), f2 unhooked and held, f3 lowered and carried, f4 setting it down, f5 released
    const arms = [0, 0.83, 0.83, 0.44, 0.44, 0][k], tilt = [0, 0, 0, 0, 45, 0][k];
    const reachX = 0.56 * Math.sin(arms * Math.PI), handZ0 = 1.0 - 0.56 * Math.cos(arms * Math.PI);
    // leaning forward by tilt about the feet moves the hands forward and down
    const t = tilt * Math.PI / 180, hx = 1.0 * Math.sin(t) + reachX * Math.cos(t), hz = handZ0 * Math.cos(t) - reachX * Math.sin(t) * 0;
    const LX = MX + hx;                                            // hands exactly under / at the body
    const mz = [1.61, 1.61, 1.61, handZ0 + 0.13, Math.max(0.3, hz + 0.02), 0.2][k];
    W(0, 'SET', 'ornithopter', { ch: { build: 1, flap: 0 } }); W(0, 'MOVE', 'ornithopter', { pos: [MX, MY, mz], rot: [0, 0, 0] });
    W(0, 'PLACE', undefined, { id: 'hook', asset: 'prop/hook', pos: HOOK, floating: true });
    const hooked = k <= 1; const ropeLen = hooked ? HOOK[2] - (mz + 0.14) - 0.15 : 0.55;
    W(0, 'PLACE', undefined, { id: 'rope', asset: 'prop/rope', pos: [MX, MY, HOOK[2] - 0.15], floating: true, ch: { len: ropeLen } });
    if (c === 'N') W(0, 'MOVE', 'leonardo', { pos: [-1.5, 0.4, 0], rot: [0, 0, 0] });
    else {
      const pos = k === 0 ? [MX + 2.2, MY - 0.5, 0] : k === 5 ? [MX + 1.3, MY - 0.2, 0] : [LX, MY - 0.35, 0];
      W(0, 'MOVE', 'leonardo', { pos, rot: [tilt, 0, -90] }); W(0, 'SET', 'leonardo', { ch: { arms } });
    }
    const tgt = [MX, MY, mz + 0.2];
    if (c === 'K' && k >= 1 && k <= 4) { const s = [MX + 0.9, MY - 0.35, 1.5]; const a = aim(s, tgt); W(0, 'PLACE', undefined, { id: 'disc', asset: 'vfx/signal-disc', pos: s, rot: [0, 0, a.rot[2]], floating: true, ch: { glow: 1 } }); W(0, 'PLACE', undefined, { id: 'link', asset: 'vfx/signal-arrow', pos: s, rot: a.rot, floating: true, ch: { len: a.len, glow: 0.9 } }); }
    if (c === 'X' && k >= 1) { const a = aim(DIAL, tgt); W(0, 'PLACE', undefined, { id: 'disc', asset: 'vfx/signal-disc', pos: DIAL, rot: [0, 0, a.rot[2]], floating: true, ch: { glow: 1 } }); W(0, 'PLACE', undefined, { id: 'link', asset: 'vfx/signal-arrow', pos: DIAL, rot: a.rot, floating: true, ch: { len: a.len, glow: 0.9 } }); }
    cam = { subject: [MX + 0.4, MY, 1.2], dist: 5.0, az: 28, el: 6, lens: 26 };
  }
  for (const e of E) world.emit({ frame: 'workshop', ...e, args: { ...e.args } });
  const denied = world.log.events.filter(e => e.result === 'denied'); if (denied.length) throw new Error(JSON.stringify(denied.map(e => [e.op, e.target, e.reason])));
  const shots = [{ T0: 0, T1: D, name: v, camera: { move: 'hold', ...cam }, epistemic: { after: ['still'], communicate: [v], attention: 'target', evidence: ['observer'] } }];
  return { id: `v14-${v}`, title: `Exp14 still ${v}`, fps: 24, production: { world, stage: { w: 1280, h: 720 }, duration: () => D, tempo, signals }, lens: workshopLens({ shots }), shots, song: 'systematic-cinematic', tempo, expect: [], overlays: { sections: false } };
}
