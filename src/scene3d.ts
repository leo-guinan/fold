/** Scene 3D: the log, observed in three dimensions.
 *
 * A 2D style draws a view onto a canvas. A 3D lens does the same job one step earlier: it poses a scene
 * (things with positions, lights, a camera) from the same view, and a renderer outside the engine turns
 * the posed scene into pixels. The engine still never draws, and the lens still never keeps time.
 *
 *   log ──fold(t)──▶ state ──lens.frame──▶ Frame3D ──sample──▶ SceneSpec (plain JSON) ──▶ Blender (tools/blender)
 *
 * A SceneSpec is declarative and validated: assets are named references ("prop/radio"), never code. What an
 * asset looks like is decided by the renderer's builders and the chosen look, so the same spec can be
 * rendered as low-poly, as clay, as pixel art, or as anything else a look defines. */

import type { EngineEvent } from './log.js';
import type { Production } from './render.js';

export type Vec3 = [number, number, number];
export type RGB = [number, number, number];

/** One thing in the scene: an instance of an asset. */
export interface Node3D {
  id: string;
  /** Asset reference, "kind/id" (resolved by the studio's asset store). */
  asset: string;
  /** Another node this one rides on (its pos/rot are then relative to the parent). */
  parent?: string;
  pos: Vec3;
  /** Euler XYZ, degrees. */
  rot?: Vec3;
  scale?: number;
  visible?: boolean;
  /** Animatable channels the asset exposes ("glow", "spin", "open", "build"). Numbers only. */
  ch?: Record<string, number>;
}

export interface Light3D {
  id: string;
  kind: 'sun' | 'point' | 'spot' | 'area';
  pos: Vec3;
  /** Where it points (sun, spot, area). */
  target?: Vec3;
  color: RGB;
  /** Watts for point/spot/area; strength for sun. */
  energy: number;
  /** Soft-shadow size in metres (point/spot/area) or angle in degrees (sun). */
  size?: number;
  /** Cone angle in degrees (spot). */
  spot?: number;
}

export interface Camera3D { pos: Vec3; target: Vec3; /** focal length, mm (36 mm sensor) */ lens: number; roll?: number }

export interface World3D { sky: RGB; strength: number }

/** Everything the renderer needs for one instant. */
export interface Frame3D { nodes: Node3D[]; lights: Light3D[]; camera: Camera3D; world?: World3D }

export interface LensInput<S> { T: number; t: number; state: S; shot: unknown }

/** A lens poses a 3D frame from a moment of the production. It is the 3D counterpart of a Style. */
export interface Lens3D<S, P extends Production<S, any> = Production<S, any>> {
  name: string;
  frame(input: LensInput<S>, production: P): Frame3D;
}

/** The pose of one instant, from output time T. */
export function frameAt<S>(p: Production<S, any>, lens: Lens3D<S, any>, T: number): Frame3D {
  const mapped = p.cut ? p.cut.map(T) : { t: T, shot: undefined };
  return lens.frame({ T, t: mapped.t, state: p.world.stateAt(mapped.t), shot: mapped.shot }, p);
}

// ---------- the spec: a sampled, plain-JSON scene ----------

/** A channel over frames: a constant, or keys [frame, ...values] at every frame where it changes (and at the
 * ends of each held run), interpolated linearly. Sampling at the render rate means the renderer reproduces
 * exactly what the fold said; nothing is re-eased on the other side. */
export type Channel = { c: number[] } | { k: number[][] };

export interface NodeSpec { asset: string; parent?: string; ch: Record<string, Channel> }
export interface LightSpec { kind: Light3D['kind']; ch: Record<string, Channel> }

export interface SceneSpec {
  format: 'fold.scene3d/1';
  /** Frames per second and how many frames, starting at output time `start`. */
  fps: number; frames: number; start: number;
  nodes: Record<string, NodeSpec>;
  lights: Record<string, LightSpec>;
  camera: Record<string, Channel>;
  world: Record<string, Channel>;
  /** Shot boundaries (output seconds) inside this span, for per-shot caching and evaluation. */
  cuts: number[];
  /** Free-form provenance (which production, which lens, which log version). */
  meta: Record<string, unknown>;
}

function packChannel(series: number[][]): Channel {
  const first = series[0];
  const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
  if (series.every(v => same(v, first))) return { c: first.map(round) };
  const k: number[][] = [];
  for (let f = 0; f < series.length; f++) {
    const prevSame = f > 0 && same(series[f - 1], series[f]);
    const nextSame = f < series.length - 1 && same(series[f + 1], series[f]);
    if (!(prevSame && nextSame)) k.push([f, ...series[f].map(round)]);
  }
  return { k };
}
const round = (v: number) => Math.round(v * 1e5) / 1e5;

export interface SampleOptions { fps: number; start?: number; end?: number; cuts?: number[]; meta?: Record<string, unknown> }

/** Sample a production through a lens into a SceneSpec. Nodes that appear part-way are present throughout,
 * invisible until they exist (and after they're gone), held at their first/last pose. */
export function sampleScene<S>(p: Production<S, any>, lens: Lens3D<S, any>, o: SampleOptions): SceneSpec {
  const start = o.start ?? 0, end = Math.min(o.end ?? p.duration(), p.duration());
  const n = Math.max(1, Math.round((end - start) * o.fps));
  const frames: Frame3D[] = [];
  for (let i = 0; i < n; i++) frames.push(frameAt(p, lens, start + i / o.fps));

  const nodes: SceneSpec['nodes'] = {}, lights: SceneSpec['lights'] = {};
  const nodeIds: string[] = [], lightIds: string[] = [];
  for (const F of frames) {
    for (const nd of F.nodes) if (!nodes[nd.id]) { nodes[nd.id] = { asset: nd.asset, parent: nd.parent, ch: {} }; nodeIds.push(nd.id); }
    for (const L of F.lights) if (!lights[L.id]) { lights[L.id] = { kind: L.kind, ch: {} }; lightIds.push(L.id); }
  }
  for (const id of nodeIds) {
    const per = frames.map(F => F.nodes.find(x => x.id === id));
    const firstSeen = per.find(Boolean)!;
    let last: Node3D = firstSeen;
    const filled = per.map(x => { if (x) last = x; return { node: x ?? last, present: !!x }; });
    const chans = new Set<string>(); for (const x of per) if (x?.ch) for (const c of Object.keys(x.ch)) chans.add(c);
    const S = nodes[id].ch;
    S.pos = packChannel(filled.map(f => f.node.pos));
    S.rot = packChannel(filled.map(f => f.node.rot ?? [0, 0, 0]));
    S.scale = packChannel(filled.map(f => [f.node.scale ?? 1]));
    S.visible = packChannel(filled.map(f => [f.present && f.node.visible !== false ? 1 : 0]));
    for (const c of chans) S['ch.' + c] = packChannel(filled.map(f => [f.node.ch?.[c] ?? 0]));
  }
  for (const id of lightIds) {
    const per = frames.map(F => F.lights.find(x => x.id === id));
    let last = per.find(Boolean)!;
    const filled = per.map(x => { if (x) last = x; return { L: x ?? last, present: !!x }; });
    const S = lights[id].ch;
    S.pos = packChannel(filled.map(f => f.L.pos));
    S.target = packChannel(filled.map(f => f.L.target ?? f.L.pos));
    S.color = packChannel(filled.map(f => f.L.color));
    S.energy = packChannel(filled.map(f => [f.present ? f.L.energy : 0]));
    S.size = packChannel(filled.map(f => [f.L.size ?? 0.1]));
    if (lights[id].kind === 'spot') S.spot = packChannel(filled.map(f => [f.L.spot ?? 45]));
  }
  const camera = {
    pos: packChannel(frames.map(F => F.camera.pos)), target: packChannel(frames.map(F => F.camera.target)),
    lens: packChannel(frames.map(F => [F.camera.lens])), roll: packChannel(frames.map(F => [F.camera.roll ?? 0])),
  };
  const world = {
    sky: packChannel(frames.map(F => F.world?.sky ?? [0.05, 0.05, 0.06])),
    strength: packChannel(frames.map(F => [F.world?.strength ?? 1])),
  };
  const cuts = (o.cuts ?? []).filter(c => c > start + 1e-6 && c < end - 1e-6);
  return { format: 'fold.scene3d/1', fps: o.fps, frames: n, start, nodes, lights, camera, world, cuts, meta: { lens: lens.name, log: p.world.version, ...o.meta } };
}

/** Value of a channel at frame f (as the renderer will interpolate it). */
export function channelAt(ch: Channel, f: number): number[] {
  if ('c' in ch) return ch.c.slice();
  const K = ch.k; if (f <= K[0][0]) return K[0].slice(1);
  for (let i = 1; i < K.length; i++) if (f <= K[i][0]) {
    const a = K[i - 1], b = K[i], u = (f - a[0]) / (b[0] - a[0]);
    return a.slice(1).map((v, j) => v + (b[j + 1] - v) * u);
  }
  return K[K.length - 1].slice(1);
}

/** Cut a spec down to frames [f0, f1) — one shot, say — renumbering keys so the slice starts at frame 0. */
export function sliceScene(spec: SceneSpec, f0: number, f1: number): SceneSpec {
  const cut = (ch: Channel): Channel => {
    if ('c' in ch) return ch;
    const vals: number[][] = []; for (let f = f0; f < f1; f++) vals.push(channelAt(ch, f));
    return packChannel(vals);
  };
  const mapCh = (r: Record<string, Channel>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, cut(v)]));
  return {
    ...spec, frames: f1 - f0, start: spec.start + f0 / spec.fps,
    nodes: Object.fromEntries(Object.entries(spec.nodes).map(([id, n]) => [id, { ...n, ch: mapCh(n.ch) }])),
    lights: Object.fromEntries(Object.entries(spec.lights).map(([id, n]) => [id, { ...n, ch: mapCh(n.ch) }])),
    camera: mapCh(spec.camera), world: mapCh(spec.world),
    cuts: spec.cuts.filter(c => c > spec.start + f0 / spec.fps && c < spec.start + f1 / spec.fps),
    meta: { ...spec.meta, slice: [f0, f1] },
  };
}

/** Frame ranges of each shot in a spec: [[f0, f1), ...] split at its cuts. */
export function shotRanges(spec: SceneSpec): [number, number][] {
  const bounds = [0, ...spec.cuts.map(c => Math.round((c - spec.start) * spec.fps)), spec.frames];
  const out: [number, number][] = [];
  for (let i = 1; i < bounds.length; i++) if (bounds[i] > bounds[i - 1]) out.push([bounds[i - 1], bounds[i]]);
  return out;
}

/** Problems with a spec, as readable sentences (empty when it's valid). `assets` lists what the store has. */
export function validateScene(spec: SceneSpec, assets?: Set<string>): string[] {
  const errs: string[] = [];
  if (spec.format !== 'fold.scene3d/1') errs.push(`unknown format ${spec.format}`);
  if (!(spec.fps > 0) || !(spec.frames > 0)) errs.push('fps and frames must be positive');
  const checkCh = (where: string, ch: Channel, width?: number) => {
    const rows = 'c' in ch ? [ch.c] : ch.k.map(k => k.slice(1));
    if ('k' in ch) for (let i = 0; i < ch.k.length; i++) {
      const f = ch.k[i][0]; if (f < 0 || f >= spec.frames || (i && f <= ch.k[i - 1][0])) { errs.push(`${where}: key frames out of order or range`); break; }
    }
    for (const r of rows) {
      if (r.some(v => !Number.isFinite(v))) { errs.push(`${where}: non-finite value`); break; }
      if (width !== undefined && r.length !== width) { errs.push(`${where}: expected ${width} values, got ${r.length}`); break; }
    }
  };
  const W: Record<string, number> = { pos: 3, rot: 3, scale: 1, visible: 1, target: 3, color: 3, energy: 1, size: 1, spot: 1, lens: 1, roll: 1, sky: 3, strength: 1 };
  for (const [id, n] of Object.entries(spec.nodes)) {
    if (!/^[a-z]+\/[\w.-]+$/.test(n.asset)) errs.push(`node ${id}: asset "${n.asset}" is not a kind/id reference`);
    else if (assets && !assets.has(n.asset)) errs.push(`node ${id}: no asset "${n.asset}" in the store`);
    if (n.parent && !spec.nodes[n.parent]) errs.push(`node ${id}: parent ${n.parent} missing`);
    for (const [k, ch] of Object.entries(n.ch)) checkCh(`node ${id}.${k}`, ch, k.startsWith('ch.') ? 1 : W[k]);
  }
  for (const [id, L] of Object.entries(spec.lights)) for (const [k, ch] of Object.entries(L.ch)) checkCh(`light ${id}.${k}`, ch, W[k]);
  for (const [k, ch] of Object.entries(spec.camera)) checkCh(`camera.${k}`, ch, W[k]);
  for (const [k, ch] of Object.entries(spec.world)) checkCh(`world.${k}`, ch, W[k]);
  const lens = spec.camera.lens; if (lens) { const v = 'c' in lens ? [lens.c[0]] : lens.k.map(k => k[1]); if (v.some(x => x < 8 || x > 300)) errs.push('camera.lens outside 8–300 mm'); }
  return errs;
}

/** Events of the log that a lens chose to make persistent (for carrying world state between productions). */
export const persistentEvents = <E extends EngineEvent>(events: readonly E[]): E[] => events.filter(e => e.result !== 'denied' && (e as any).persist === true);
