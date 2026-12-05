/** Cinema: a vocabulary of camera intent.
 *
 * A director names a move and its subject ("slow dolly in on the radio") and the move works out where the
 * camera is at each moment, from where the subject actually is in the folded world. Subjects are node ids,
 * so a move follows a thing that is itself moving, and the same shot list works in any set that has the
 * same things in it. Every move is listed in MOVES with what it does and what it takes, so an agent can
 * discover the vocabulary instead of reading the code. */

import type { Camera3D, Frame3D, Vec3 } from './scene3d.js';
import { clamp, lerp } from './math.js';

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const mix = (a: Vec3, b: Vec3, u: number): Vec3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
/** Unit vector from azimuth (degrees, 0 = looking from -Y towards +Y, i.e. camera in front) and elevation. */
const dir = (az: number, el: number): Vec3 => {
  const a = az * Math.PI / 180, e = el * Math.PI / 180;
  return [Math.sin(a) * Math.cos(e), -Math.cos(a) * Math.cos(e), Math.sin(e)];
};
const smooth = (u: number) => u * u * (3 - 2 * u);
const gentle = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * u);

/** What a move aims at: a node id, a fixed point, or a node with an offset. */
export type Subject = string | Vec3 | { node: string; offset?: Vec3 };

export interface MoveSpec {
  move: string;
  subject: Subject;
  /** Any of the move's parameters (see MOVES[move].params). */
  [param: string]: unknown;
}

/** Why a shot exists, from the observer's side: what they should know, feel and expect before and after it.
 * It is deliberately separate from the camera (how the shot is made) and from the world (what happens), so a
 * director can state the purpose first and choose the implementation after, and an evaluator can test the
 * purpose against what observers actually report. Nothing here affects rendering or cache keys. */
export interface EpistemicSpec {
  /** What the observer should already know or feel coming in. */
  before?: string[];
  /** What they should know or feel when the shot ends. */
  after?: string[];
  /** New information this shot must carry. */
  communicate?: string[];
  /** Cause → effect links the shot must make visible. */
  causes?: string[];
  /** What the eye should be on. */
  attention?: string;
  /** Emotional purpose ('quiet', 'anticipation', 'release'...). */
  emotion?: string;
  /** Expectations this shot sets up or pays off. */
  expectations?: { create?: string[]; resolve?: string[] };
  /** Information deliberately held back here (and why). */
  withhold?: string[];
  /** Observable evidence that the shot worked: what a blind observer should be able to say afterwards. */
  evidence?: string[];
}

export interface ShotPlan {
  /** Output-time span. */
  T0: number; T1: number;
  /** Name for logs, boards and evaluation ("wide", "radio-push"). */
  name?: string;
  camera: MoveSpec;
  /** Why the shot exists (optional; never read by the renderer). */
  epistemic?: EpistemicSpec;
}

/** Problems with a shot list's epistemic specs: a shot that claims to communicate nothing and evoke nothing,
 * or that resolves an expectation no earlier shot created. Returns readable sentences. */
export function checkEpistemics(shots: ShotPlan[]): string[] {
  const errs: string[] = []; const created = new Set<string>();
  shots.forEach((s, i) => {
    const e = s.epistemic; if (!e) return;
    if (!e.communicate?.length && !e.causes?.length && !e.emotion && !e.expectations?.create?.length) errs.push(`shot ${i + 1} (${s.name ?? ''}): no stated purpose`);
    for (const r of e.expectations?.resolve ?? []) if (!created.has(r)) errs.push(`shot ${i + 1}: resolves "${r}" which no earlier shot set up`);
    for (const c of e.expectations?.create ?? []) created.add(c);
    if (e.communicate?.length && !e.evidence?.length) errs.push(`shot ${i + 1}: says what to communicate but not how to tell whether it did`);
  });
  return errs;
}

/** Where a subject is in a posed frame: the node's position (walked up through its parents) plus any offset. */
export function locate(subject: Subject, F: Pick<Frame3D, 'nodes'>): Vec3 {
  if (Array.isArray(subject)) return subject as Vec3;
  const id = typeof subject === 'string' ? subject : subject.node;
  const off = typeof subject === 'string' ? [0, 0, 0] as Vec3 : subject.offset ?? [0, 0, 0];
  let p: Vec3 = [0, 0, 0]; let nd = F.nodes.find(n => n.id === id);
  if (!nd) throw new Error(`camera subject "${id}" is not in the scene`);
  while (nd) { p = add(p, nd.pos); nd = nd.parent ? F.nodes.find(n => n.id === nd!.parent) : undefined; }
  return add(p, off);
}

type MoveFn = (u: number, at: Vec3, m: Required<MoveSpec> & Record<string, any>, F: Frame3D) => Camera3D;

export interface MoveDef {
  does: string;
  params: Record<string, [number | string, string]>;
  /** Where the energy is: 'still' | 'slow' | 'moving' — for pacing a board to the music. */
  energy: 'still' | 'slow' | 'moving';
  fn: MoveFn;
}

const P = (d: number | string, desc: string): [number | string, string] => [d, desc];

/** The vocabulary. Distances in metres, angles in degrees, lens in mm. */
export const MOVES: Record<string, MoveDef> = {
  hold: {
    does: 'A locked-off frame on the subject.', energy: 'still',
    params: { dist: P(4, 'distance'), az: P(0, 'azimuth'), el: P(12, 'elevation'), lens: P(35, 'focal length') },
    fn: (_u, at, m) => ({ pos: add(at, mul(dir(m.az, m.el), m.dist)), target: at, lens: m.lens }),
  },
  establish: {
    does: 'Wide opening view of the whole set, high and slowly drifting sideways so the space reads.', energy: 'slow',
    params: { dist: P(9, 'distance'), az: P(-25, 'start azimuth'), drift: P(12, 'degrees of drift over the shot'), el: P(24, 'elevation'), lens: P(24, 'focal length') },
    fn: (u, at, m) => ({ pos: add(at, mul(dir(m.az + m.drift * gentle(u), m.el), m.dist)), target: at, lens: m.lens }),
  },
  dolly: {
    does: 'Push straight in (or pull out) along the line to the subject. The classic slow dolly inward.', energy: 'slow',
    params: { from: P(5, 'start distance'), to: P(2.2, 'end distance'), az: P(0, 'azimuth'), el: P(10, 'elevation'), lens: P(35, 'focal length') },
    fn: (u, at, m) => ({ pos: add(at, mul(dir(m.az, m.el), lerp(m.from, m.to, gentle(u)))), target: at, lens: m.lens }),
  },
  orbit: {
    does: 'Circle the subject at a fixed distance: a tracking move around an object.', energy: 'moving',
    params: { dist: P(3.5, 'distance'), az0: P(-40, 'start azimuth'), az1: P(40, 'end azimuth'), el: P(15, 'elevation'), lens: P(35, 'focal length') },
    fn: (u, at, m) => ({ pos: add(at, mul(dir(lerp(m.az0, m.az1, gentle(u)), m.el), m.dist)), target: at, lens: m.lens }),
  },
  inspect: {
    does: 'Close, long-lens study of an object with a slight drift: object inspection.', energy: 'still',
    params: { dist: P(1.1, 'distance'), az: P(15, 'azimuth'), el: P(30, 'elevation'), drift: P(8, 'degrees of drift'), lens: P(70, 'focal length') },
    fn: (u, at, m) => ({ pos: add(at, mul(dir(m.az + m.drift * (u - .5), m.el), m.dist * (1 - .06 * u))), target: at, lens: m.lens }),
  },
  reveal: {
    does: 'Starts aimed away (at `from`), then turns and settles on the subject: the dramatic reveal.', energy: 'moving',
    params: { from: P('', 'subject to start on (node id), or empty for a point above'), dist: P(4, 'distance'), az: P(10, 'azimuth'), el: P(12, 'elevation'), turn: P(0.6, 'fraction of the shot spent turning'), lens: P(32, 'focal length') },
    fn: (u, at, m, F) => {
      const start = m.from ? locate(m.from as Subject, F) : add(at, [0, 0, 2.5]);
      const k = smooth(clamp(u / Math.max(.05, m.turn)));
      return { pos: add(at, mul(dir(m.az, m.el), m.dist)), target: mix(start, at, k), lens: m.lens };
    },
  },
  crane: {
    does: 'Rise (or descend) while holding the subject: passage of scale, or an ending.', energy: 'slow',
    params: { dist: P(4, 'distance'), az: P(0, 'azimuth'), el0: P(5, 'start elevation'), el1: P(45, 'end elevation'), lens: P(28, 'focal length') },
    fn: (u, at, m) => ({ pos: add(at, mul(dir(m.az, lerp(m.el0, m.el1, gentle(u))), m.dist)), target: at, lens: m.lens }),
  },
  track: {
    does: 'Follow a moving subject from a fixed offset (tracking shot).', energy: 'moving',
    params: { offset: P('[0,-3,1]', 'camera offset from the subject [x,y,z]'), lens: P(35, 'focal length') },
    fn: (_u, at, m) => ({ pos: add(at, (Array.isArray(m.offset) ? m.offset : [0, -3, 1]) as Vec3), target: at, lens: m.lens }),
  },
  overShoulder: {
    does: 'From behind and above `over` (a node), looking at the subject: over-the-shoulder.', energy: 'still',
    params: { over: P('', 'node to look over'), back: P(0.9, 'how far behind'), up: P(0.5, 'how far above'), side: P(0.35, 'sideways offset'), lens: P(45, 'focal length') },
    fn: (_u, at, m, F) => {
      const o = locate(m.over as Subject, F); const d = sub(at, o); const L = Math.hypot(d[0], d[1]) || 1;
      const back: Vec3 = [-d[0] / L, -d[1] / L, 0], side: Vec3 = [-back[1], back[0], 0];
      return { pos: add(add(add(o, mul(back, m.back)), mul(side, m.side)), [0, 0, m.up]), target: at, lens: m.lens };
    },
  },
};

function withDefaults(spec: MoveSpec): Required<MoveSpec> & Record<string, any> {
  const def = MOVES[spec.move]; if (!def) throw new Error(`unknown camera move "${spec.move}" (known: ${Object.keys(MOVES).join(', ')})`);
  const out: Record<string, unknown> = { ...spec };
  for (const [k, [d]] of Object.entries(def.params)) if (out[k] === undefined) out[k] = typeof d === 'string' && d.startsWith('[') ? JSON.parse(d) : d;
  return out as any;
}

/** The camera at output time T for a shot list, against the posed frame F. */
export function cameraAt(shots: ShotPlan[], T: number, F: Frame3D): Camera3D {
  const s = shots.find(x => T >= x.T0 && T < x.T1) ?? (T < shots[0].T0 ? shots[0] : shots[shots.length - 1]);
  const m = withDefaults(s.camera), u = clamp((T - s.T0) / Math.max(1e-6, s.T1 - s.T0));
  return MOVES[m.move].fn(u, locate(m.subject, F), m, F);
}

/** Cut times of a shot list (every T0 after the first). */
export const cutsOf = (shots: ShotPlan[]): number[] => shots.slice(1).map(s => s.T0);

/** Problems with a shot list (unknown moves, gaps, overlaps, subjects missing from the scene). `F` is a
 * posed frame, or a function giving the frame at a time: each shot's subject is then looked for in the
 * world as it is at that shot's midpoint (a thing built half-way through can be filmed after it exists). */
export function checkShots(shots: ShotPlan[], frame?: Frame3D | ((T: number) => Frame3D)): string[] {
  const errs: string[] = [];
  shots.forEach((s, i) => {
    if (!MOVES[s.camera.move]) errs.push(`shot ${i} (${s.name ?? ''}): unknown move ${s.camera.move}`);
    if (!(s.T1 > s.T0)) errs.push(`shot ${i}: empty`);
    if (i && Math.abs(s.T0 - shots[i - 1].T1) > 1e-6) errs.push(`shot ${i}: gap or overlap with shot ${i - 1}`);
    const F = typeof frame === 'function' ? frame((s.T0 + s.T1) / 2) : frame;
    if (F) { try { locate(s.camera.subject, F); } catch (e) { errs.push(`shot ${i}: ${(e as Error).message}`); } }
  });
  return errs;
}
