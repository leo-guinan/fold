// Experiment 7: short scenes for a shared visual language (a teal 'signal' vocabulary). One held wide shot, night,
// timed in seconds (no board, no music rule). Scenes:
//   radio-A  Exp6 persistent halos (warm rings + lamps), packets as rings        (cold variants: radio -> bench, machine)
//   radio-B  teal source mark, teal pulses travelling, teal receiver flash; nothing of the signal persists
//   radio-C  teal source mark, a teal line drawn source -> receiver that stays, teal receiver marks that stay
//   radio-N  negative control: the same world events, no signal visuals at all
//   demo-rel teaching scene: the C vocabulary on an easy relationship (radio -> the desk candle lights)
//   demo-unr unrelated scene of equal length: the figure walks from the desk to the shelves; no vocabulary
//   transfer new scene, new relationship, C vocabulary: the abacus (counting board) -> the flying machine wakes;
//            the radio stays dark
// The underlying world events (radio on, gears turning, the machine waking) are identical across radio-A/B/C/N.
import fs from 'node:fs'; import path from 'node:path';
import { TempoMap, Signals } from '../../../dist/esm/index.js';
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';
import { STUDIO } from '../../lib/store.mjs';

const TIP = [0.7, 3.03, 2.62], GEARS = [2.42, -0.91, 1.6], ORN0 = [0.1, -0.6, 2.75], ORN1 = [0.1, -0.6, 2.35];
const ORNMARK0 = [0.1, -0.6, 2.4], ORNMARK1 = [0.1, -0.6, 2.0], ABACUS = [3.84, 1.94, 1.6], CANDLE = [-2.14, 1.38, 1.4];
const DESK = [-1.5, 0.4, 0], SHELF = [-3.6, 0.2, 0];
const sub = (a, b) => a.map((v, i) => v - b[i]);
const aim = (s, t) => { const d = sub(t, s), h = Math.hypot(d[0], d[1]); return { rot: [0, -Math.atan2(d[2], h) * 180 / Math.PI, Math.atan2(d[1], d[0]) * 180 / Math.PI], len: Math.hypot(...d) }; };
export const DUR = { 'radio-A': 12, 'radio-B': 12, 'radio-C': 12, 'radio-N': 12, 'demo-rel': 8, 'demo-unr': 8, transfer: 10 };
export const MUSIC_FROM = 52.0;   // the song span used under the clips for people (same for every scene)

export async function make({ store }, scene) {
  const song = JSON.parse(fs.readFileSync(path.join(STUDIO, 'music', 'systematic-cinematic', 'song.map.json'), 'utf8'));
  const tempo = new TempoMap(song), signals = new Signals(song);
  const world = workshopWorld(store.assets, { production: `v7-${scene}`, rules: [] });
  const E = [];
  const W = (t, op, actor, target, args, dur = 0) => E.push({ t, dur, op, actor, target, args });
  // night, as in Systematic Cinematic after R1
  W(0, 'SKY', 'gaffer', undefined, { color: [0.02, 0.025, 0.06], strength: 0.2 });
  W(0, 'SET', 'gaffer', 'room', { ch: { daylight: 0, door: 0 } });
  W(0, 'SET', 'gaffer', 'writing-desk', { ch: { flame: scene === 'demo-rel' ? 0 : 1 } });
  W(0, 'SET', 'gaffer', 'radio', { ch: { glow: 0.12, on_air: 0 } });
  W(0, 'SET', 'gaffer', 'bench', { ch: { spin: 0 } });
  W(0, 'MOVE', 'gaffer', 'ornithopter', { pos: ORN0, rot: [0, 0, 0] });
  W(0, 'MOVE', 'gaffer', 'leonardo', { pos: DESK, rot: [0, 0, 180] });
  for (const [id, args] of [['candle', { energy: scene === 'demo-rel' ? 0 : 14 }], ['fill', { energy: 110, color: [0.45, 0.55, 1.0] }], ['sun', { energy: 0 }], ['radio-glow', { energy: 4 }]])
    W(0, 'LIGHT', 'gaffer', undefined, { id, ...args });

  const teal = scene.endsWith('-B') || scene.endsWith('-C') || scene === 'demo-rel' || scene === 'transfer';
  const persist = scene.endsWith('-C') || scene === 'demo-rel' || scene === 'transfer';
  let n = 0;
  // marks exist from the start but at near-zero size and no glow: they appear only when they mean something
  const mark = (id, pos) => W(0, 'PLACE', 'gaffer', undefined, { id, asset: 'vfx/signal-mark', pos, scale: 0.001, floating: true, ch: { glow: 0 } });
  const show = (t, src, id, s = 1) => W(t, 'MOVE', src, id, { scale: s }, 0.12);
  // one transmission source -> receiver, in the scene's representation, arriving at time t
  const send = (from, to, t, rx) => {
    if (scene.endsWith('-A')) {      // Exp6: a warm ring travels, a halo and a lamp stay
      const k = n++; W(0, 'PLACE', 'gaffer', undefined, { id: `pk${k}`, asset: 'vfx/ring', pos: from, scale: 0.7, floating: true, ch: { glow: 0 } });
      W(0, 'PLACE', 'gaffer', undefined, { id: `halo${k}`, asset: 'vfx/ring', pos: to, scale: rx.halo, floating: true, ch: { glow: 0 } });
      W(0, 'LIGHT', 'gaffer', undefined, { id: `lamp${k}`, kind: 'point', pos: [to[0], to[1], to[2] + 0.5], color: [1, 0.72, 0.4], energy: 0 });
      W(t - 1, 'SET', 'radio', `pk${k}`, { ch: { glow: 1 } }, 0.1); W(t - 1, 'MOVE', 'radio', `pk${k}`, { pos: to }, 1); W(t, 'SET', 'radio', `pk${k}`, { ch: { glow: 0 } }, 0.1);
      W(t, 'SET', 'radio', `halo${k}`, { ch: { glow: 0.75 } }, 0.1); W(t, 'LIGHT', 'radio', undefined, { id: `lamp${k}`, energy: 30 }, 0.1);
      if (rx.follow) { W(t, 'MOVE', 'radio', `halo${k}`, { pos: rx.follow }, 2); }
      return;
    }
    if (!teal) return;               // N: no signal visuals
    const k = n++;
    for (let p = 0; p < 2; p++) {    // two pulses travel source -> receiver (directional movement)
      W(0, 'PLACE', 'gaffer', undefined, { id: `pulse${k}_${p}`, asset: 'vfx/signal-mark', pos: from, scale: 0.001, floating: true, ch: { glow: 0 } });
      const t0 = t - 1 + p * 0.35;
      W(t0, 'SET', rx.src, `pulse${k}_${p}`, { ch: { glow: 1 } }, 0.05); show(t0, rx.src, `pulse${k}_${p}`, 0.8); show(t0 + 0.65, rx.src, `pulse${k}_${p}`, 0.001); W(t0, 'MOVE', rx.src, `pulse${k}_${p}`, { pos: to }, 0.65); W(t0 + 0.65, 'SET', rx.src, `pulse${k}_${p}`, { ch: { glow: 0 } }, 0.05);
    }
    mark(`rx${k}`, to);
    W(t, 'SET', rx.src, `rx${k}`, { ch: { glow: 1 } }, 0.1); show(t, rx.src, `rx${k}`);
    if (persist) {
      const a = aim(from, to);
      W(0, 'PLACE', 'gaffer', undefined, { id: `line${k}`, asset: 'vfx/signal-line', pos: from, rot: a.rot, floating: true, ch: { len: 0, glow: 0 } });
      W(t - 1, 'SET', rx.src, `line${k}`, { ch: { glow: 0.6 } }, 0.05); W(t - 1, 'SET', rx.src, `line${k}`, { ch: { len: a.len }, ease: 'linear' }, 1);
      W(t + 0.4, 'SET', rx.src, `rx${k}`, { ch: { glow: 0.7 } }, 0.3);
      if (rx.follow) {             // the receiver moves (the machine comes down): mark and line follow it
        const b = aim(from, rx.follow);
        W(t, 'MOVE', rx.src, `rx${k}`, { pos: rx.follow }, 2); W(t, 'MOVE', rx.src, `line${k}`, { rot: b.rot }, 2); W(t, 'SET', rx.src, `line${k}`, { ch: { len: b.len } }, 2);
      }
    } else {
      W(t + 0.6, 'SET', rx.src, `rx${k}`, { ch: { glow: 0 } }, 0.6); show(t + 1.2, rx.src, `rx${k}`, 0.001);
      if (rx.follow) W(t, 'MOVE', rx.src, `rx${k}`, { pos: rx.follow }, 2);
    }
  };
  const srcMark = (pos, t, src) => { if (!teal) return; mark('src', pos); W(t, 'SET', src, 'src', { ch: { glow: 1 } }, 0.2); show(t, src, 'src'); if (!persist) { W(t + 5.5, 'SET', src, 'src', { ch: { glow: 0 } }, 0.6); show(t + 6.1, src, 'src', 0.001); } };
  const wake = (t, dur) => {         // the machine wakes: it comes down 0.4 m and flies (one wingbeat per beat at 128 BPM)
    W(t, 'MOVE', 'radio', 'ornithopter', { pos: ORN1 }, 2);
    for (let i = 0, k = 1; t + i * 0.468 < dur; i++, k++) W(t + i * 0.468, 'SET', 'radio', 'ornithopter', { ch: { flap: k }, ease: 'linear' }, 0.468);
  };
  const gears = (t, dur) => { for (let i = 0, k = 1; t + i * 0.468 < dur; i++, k++) W(t + i * 0.468, 'SET', 'radio', 'bench', { ch: { spin: k / 12 } }, 0.12); };

  const D = DUR[scene];
  if (scene.startsWith('radio-')) {
    W(2, 'SET', 'radio', 'radio', { ch: { glow: 1 } }, 0.5); W(2, 'LIGHT', 'radio', undefined, { id: 'radio-glow', energy: 35 }, 0.5);
    srcMark(TIP, 2, 'radio');
    send(TIP, GEARS, 4, { src: 'radio', halo: 1.6 }); gears(4, D);
    send(TIP, ORNMARK0, 7, { src: 'radio', halo: 2.6, follow: ORNMARK1 }); wake(7, D);
  } else if (scene === 'demo-rel') {
    W(1.5, 'SET', 'radio', 'radio', { ch: { glow: 1 } }, 0.5); W(1.5, 'LIGHT', 'radio', undefined, { id: 'radio-glow', energy: 35 }, 0.5);
    srcMark(TIP, 1.5, 'radio');
    send(TIP, CANDLE, 3.5, { src: 'radio' });
    W(3.5, 'SET', 'radio', 'writing-desk', { ch: { flame: 1 } }, 0.4); W(3.5, 'LIGHT', 'radio', undefined, { id: 'candle', energy: 14 }, 0.4);
  } else if (scene === 'demo-unr') {
    W(1.5, 'MOVE', 'leonardo', 'leonardo', { pos: [-2.6, 0.3, 0], rot: [0, 0, 120] }, 2.5);
    W(4.0, 'MOVE', 'leonardo', 'leonardo', { pos: SHELF, rot: [0, 0, 90] }, 2.5);
  } else if (scene === 'transfer') {
    W(0, 'SET', 'gaffer', 'radio', { ch: { glow: 0 } }); W(0, 'LIGHT', 'gaffer', undefined, { id: 'radio-glow', energy: 0 });
    srcMark(ABACUS, 1.5, 'ledger'); W(1.5, 'SET', 'ledger', 'ledger', { ch: { tally: 0.15 } }, 0.3);
    send(ABACUS, ORNMARK0, 4, { src: 'ledger', follow: ORNMARK1 }); wake(4, D);
  }
  for (const e of E.sort((a, b) => a.t - b.t)) world.emit({ frame: 'workshop', ...e, args: { ...e.args } });
  const denied = world.log.events.filter(e => e.result === 'denied');
  if (denied.length) throw new Error('refused: ' + denied.map(e => `${e.op} ${e.target ?? ''} @${e.t}: ${e.reason}`).join('; '));
  const shots = [{ T0: 0, T1: D, name: scene, camera: { move: 'establish', subject: [0.8, 0.9, 1.5], dist: 7.4, az: -8, drift: 2, el: 15, lens: 20 },
    epistemic: { after: ['see the scene spec in v7/scene.mjs'], communicate: ['the vocabulary scene'], attention: 'the room', evidence: ['observer'] } }];
  const production = { world, stage: { w: 1280, h: 720 }, duration: () => D, tempo, signals };
  return { id: `v7-${scene}`, title: `Exp7 ${scene}`, fps: 24, production, lens: workshopLens({ shots }), shots, song: 'systematic-cinematic', tempo, expect: [], overlays: { sections: false } };
}
