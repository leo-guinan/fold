// Experiment 6, part 6: controlled variants of the radio sequence (shots 8-13, pre1:5 -> verse2:1).
//   A  the original transient staging (= systematic-cinematic itself, rendered from cache)
//   B  the same events, staged for visibility: the broadcast is shown reaching three objects (a ring travels from the
//      antenna to each; on arrival a halo of the same ring flashes round it and it stirs for a moment), and the
//      cameras keep antenna, signal and receiver legible. Nothing that happens lasts.
//   C  B exactly (same cameras, same timings, same travelling rings), except that each reception leaves a persistent
//      consequence: the halo stays lit, a small lamp stays on, the gears keep turning, the machine comes down off its
//      hook and keeps flying. The workshop carries its history in its present state.
// Everything outside these choices is identical to B, and B is identical to A outside the window's cameras and the
// reception events. Positions are world coordinates computed from the Exp5 spec (radio tip, abacus, gears, machine).
import { make as base } from './base.mjs';

const TIP = [0.7, 3.03, 2.46];
const RX = [   // receiver, reception time, halo position and scale
  { id: 'ledger', at: 'chorus1:3', halo: [3.65, 2.0, 1.55], scale: 1.6, lamp: [3.3, 1.5, 2.1] },
  { id: 'ornithopter', at: 'chorus1:7', halo: [0.1, -0.6, 2.5], scale: 2.6, lamp: [0.6, -0.2, 3.1] },
  { id: 'bench', at: 'chorus1:9', halo: [2.42, -0.91, 1.5], scale: 1.6, lamp: [2.1, -0.5, 2.2] },
];
const beatBefore = (tempo, at) => tempo.beatOf(at) - 1;   // launch one beat before arrival
const ref = (tempo, b) => `${Math.floor(b / 4) + 1}.${(b % 4) + 1}`;

export function variant(name) {
  const persist = name === 'C';
  const setup = [];
  for (const r of RX) {
    setup.push({ op: 'PLACE', args: { setup: true, id: `halo-${r.id}`, asset: 'vfx/ring', pos: r.halo, scale: r.scale, floating: true, ch: { glow: 0 } } });
    setup.push({ op: 'PLACE', args: { setup: true, id: `packet-${r.id}`, asset: 'vfx/ring', pos: TIP, scale: 0.7, floating: true, ch: { glow: 0 } } });
    setup.push({ op: 'LIGHT', args: { setup: true, id: `lamp-${r.id}`, kind: 'point', pos: r.lamp, color: [1, 0.72, 0.4], energy: 0 } });
  }
  const rows = (tempo) => {
    const out = [];
    for (const r of RX) {
      const b0 = beatBefore(tempo, r.at), arrive = tempo.beatOf(r.at);
      // the signal travels from the antenna to the receiver (B and C)
      out.push({ at: ref(tempo, b0), op: 'SET', actor: 'radio', target: `packet-${r.id}`, beats: 0.25, args: { ch: { glow: 1 } } });
      out.push({ at: ref(tempo, b0), op: 'MOVE', actor: 'radio', target: `packet-${r.id}`, beats: 1, args: { pos: r.halo } });
      out.push({ at: ref(tempo, arrive), op: 'SET', actor: 'radio', target: `packet-${r.id}`, beats: 0.25, args: { ch: { glow: 0 } } });
      // on arrival: the halo and the lamp
      out.push({ at: r.at, op: 'SET', actor: 'radio', target: `halo-${r.id}`, beats: 0.25, args: { ch: { glow: persist ? 0.75 : 1 } } });
      out.push({ at: r.at, op: 'LIGHT', actor: 'radio', beats: 0.25, args: { id: `lamp-${r.id}`, energy: 30 } });
      if (!persist) {
        out.push({ at: ref(tempo, arrive + 1), op: 'SET', actor: 'radio', target: `halo-${r.id}`, beats: 1, args: { ch: { glow: 0 } } });
        out.push({ at: ref(tempo, arrive + 1), op: 'LIGHT', actor: 'radio', beats: 1, args: { id: `lamp-${r.id}`, energy: 0 } });
      }
    }
    // the receivers stir: for one bar (B) or from then on (C) — to the end of the window and through verse 2
    const until = (b) => persist ? tempo.beatOf('verse2:13') : b + 4;
    const orn = tempo.beatOf('chorus1:7'), bench = tempo.beatOf('chorus1:9');
    for (let b = orn, k = 1; b < until(orn); b++, k++)
      out.push({ at: ref(tempo, b), op: 'SET', actor: 'radio', target: 'ornithopter', beats: 1, args: { ch: { flap: k }, ease: 'linear' } });
    if (persist) {
      out.push({ at: 'chorus1:7', op: 'MOVE', actor: 'radio', target: 'ornithopter', beats: 4, args: { pos: [0.1, -0.6, 2.35] } });
      out.push({ at: 'chorus1:7', op: 'MOVE', actor: 'radio', target: 'halo-ornithopter', beats: 4, args: { pos: [0.1, -0.6, 2.1] } });
    }
    for (let b = bench, k = 1; b < until(bench); b++, k++)
      out.push({ at: ref(tempo, b), op: 'SET', actor: 'radio', target: 'bench', beats: 0.25, args: { ch: { spin: (56 + k) / 12 } } });
    return out;
  };
  // cameras for the window (B and C identical): antenna, signal and receiver legible
  const radioTop = { node: 'radio', offset: [0.3, 0.08, 2.0] };
  const CAM = {
    'turn-it-up': { move: 'hold', subject: [0.15, 2.4, 1.25], dist: 2.6, az: 58, el: 8, lens: 32 },
    'rings': { move: 'hold', subject: [2.2, 2.55, 1.8], dist: 5.0, az: -6, el: 10, lens: 26 },
    'count': { move: 'hold', subject: [3.5, 2.0, 1.35], dist: 2.9, az: -24, el: 14, lens: 34 },
    'machine-wakes': { move: 'hold', subject: [0.2, -0.5, 2.3], dist: 4.0, az: 20, el: -6, lens: 28 },
    'room-alive': { move: 'establish', subject: [1.3, 0.9, 1.4], dist: 6.6, az: -12, drift: 4, el: 16, lens: 22 },
  };
  const patch = (shots) => { for (const s of shots) if (CAM[s.name]) s.camera = CAM[s.name]; };
  return { setup, rows, patch, id: `sc-persist-${name.toLowerCase()}`, title: `Systematic Cinematic, radio sequence, variant ${name} (Exp6)` };
}

export const make = (o, name) => base(o, variant(name));
