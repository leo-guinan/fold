// The Future Radio workshop: a persistent world.
//
// Reality is a fold World: things (instances of studio assets) with positions and channels, lights, and the
// sky. Episodes don't rebuild it. A production starts from the canon (every committed event of every earlier
// production, folded) and adds its own events. Events marked `persist: true` (BUILD, PLACE, MOVE, REMOVE)
// are what the production leaves behind; `commit` appends them to the canon, so if Leonardo builds a
// machine in one episode, the next episode's workshop has it. Narrative history becomes physical state.
//
// What anything looks like is not here: the lens below poses a 3D frame, and the look and builders decide
// the rest. The same canon can be drawn by a 2D style (see the floor plan in studio/compose) too.
import fs from 'node:fs'; import path from 'node:path';
import { World, cameraAt, easeSine, lerp } from '../../../dist/esm/index.js';
import { STUDIO } from '../../lib/store.mjs';

const CANON = path.join(STUDIO, 'worlds/workshop/canon.json');
const ROOM = { x: [-4.9, 4.9], y: [-3.4, 3.4] };

const clone = v => JSON.parse(JSON.stringify(v));
const lerp3 = (a, b, u) => a.map((x, i) => lerp(x, b[i], u));

/** The ops of the workshop. `assets` is the store (asset sizes are used for the footprint rule). */
export function workshopOps(assets) {
  // footprints are the asset's width × depth, turned by its z rotation, shrunk a little (things can be close)
  const half = (asset, rot) => {
    const s = assets.get(asset)?.size || [0.5, 0.5], a = ((rot?.[2] || 0) * Math.PI) / 180, c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a));
    return [0.45 * (c * s[0] + n * s[1]), 0.45 * (n * s[0] + c * s[1])];
  };
  const blocks = (S, id, asset, pos, rot) => {
    if (asset.startsWith('set/') || asset.startsWith('vfx/')) return null;
    const [hx, hy] = half(asset, rot);
    for (const o of Object.values(S.things)) {
      if (o.id === id || o.gone || o.asset.startsWith('set/') || o.asset.startsWith('vfx/') || o.floating || o.parent) continue;
      const [ox, oy] = half(o.asset, o.rot);
      if (Math.abs(o.pos[0] - pos[0]) < hx + ox && Math.abs(o.pos[1] - pos[1]) < hy + oy) return `${o.id} is already standing there`;
    }
    return null;
  };
  const inRoom = p => p[0] >= ROOM.x[0] && p[0] <= ROOM.x[1] && p[1] >= ROOM.y[0] && p[1] <= ROOM.y[1];
  return {
    /** Put an asset instance in the room. args: { id, asset, pos, rot?, scale?, ch?, floating?, parent? } */
    PLACE: {
      check(S, e) {
        const a = e.args; if (!assets.has(a.asset)) return `there is no ${a.asset} in the store`;
        if (S.things[a.id] && !S.things[a.id].gone) return `${a.id} is already here`;
        if (!a.parent && !inRoom(a.pos)) return 'that is outside the workshop';
        return a.floating || a.parent ? null : blocks(S, a.id, a.asset, a.pos, a.rot);
      },
      apply(S, e) { const a = e.args; S.things[a.id] = { id: a.id, asset: a.asset, pos: a.pos.slice(), rot: (a.rot || [0, 0, 0]).slice(), scale: a.scale ?? 1, ch: { ...(a.ch || {}) }, parent: a.parent, floating: !!a.floating, born: e.t, by: e.actor }; },
    },
    /** Build something new over `dur`: it appears and its `build` channel runs 0 → `to` (default 1); later SETs can finish it. */
    BUILD: {
      check(S, e) { const a = e.args; if (!assets.has(a.asset)) return `nobody has designed a ${a.asset} yet`; if (S.things[a.id] && !S.things[a.id].gone) return `${a.id} already exists`; if (!inRoom(a.pos)) return 'that is outside the workshop'; return a.floating ? null : blocks(S, a.id, a.asset, a.pos, a.rot); },
      apply(S, e, p) { const a = e.args; S.things[a.id] = { id: a.id, asset: a.asset, pos: a.pos.slice(), rot: (a.rot || [0, 0, 0]).slice(), scale: a.scale ?? 1, ch: { ...(a.ch || {}), build: p * (a.to ?? 1) }, floating: !!a.floating, born: e.t, by: e.actor }; },
    },
    /** Move a thing to a new position/rotation over `dur`. */
    MOVE: {
      check(S, e) { const o = S.things[e.target]; if (!o || o.gone) return `there is no ${e.target} to move`; if (e.args.pos && !inRoom(e.args.pos) && !o.parent) return 'that is outside the workshop'; return null; },
      apply(S, e, p) { const o = S.things[e.target], u = easeSine(p); if (e.args.pos) o.pos = lerp3(o.pos, e.args.pos, u); if (e.args.rot) o.rot = lerp3(o.rot, e.args.rot, u); if (e.args.scale !== undefined) o.scale = lerp(o.scale, e.args.scale, u); },
    },
    /** Set channels over `dur` (eased from whatever they were). args: { ch: { glow: 1 }, ease?: 'linear' } */
    SET: {
      check(S, e) { const o = S.things[e.target]; return !o || o.gone ? `there is no ${e.target}` : null; },
      apply(S, e, p) { const o = S.things[e.target], u = e.args.ease === 'linear' ? p : easeSine(p); for (const [k, v] of Object.entries(e.args.ch)) o.ch[k] = lerp(o.ch[k] ?? 0, v, u); },
    },
    REMOVE: {
      check(S, e) { const o = S.things[e.target]; return !o || o.gone ? `there is no ${e.target} to remove` : null; },
      apply(S, e) { S.things[e.target].gone = true; },
    },
    /** Create or change a light over `dur`. args: { id, kind?, pos?, target?, color?, energy?, size?, spot? } */
    LIGHT: {
      check(S, e) { const a = e.args; return !S.lights[a.id] && !a.kind ? `no light ${a.id} (give a kind to make one)` : null; },
      apply(S, e, p) {
        const a = e.args, L = S.lights[a.id], u = easeSine(p);
        if (!L) { S.lights[a.id] = { id: a.id, kind: a.kind, pos: a.pos, target: a.target, color: a.color || [1, 1, 1], energy: a.energy ?? 100, size: a.size ?? .2, spot: a.spot }; return; }
        for (const k of ['pos', 'target', 'color']) if (a[k]) L[k] = lerp3(L[k] || a[k], a[k], u);
        for (const k of ['energy', 'size', 'spot']) if (a[k] !== undefined) L[k] = lerp(L[k] ?? a[k], a[k], u);
      },
    },
    /** The sky outside the windows. args: { color?, strength? } */
    SKY: {
      apply(S, e, p) { const u = easeSine(p); if (e.args.color) S.sky.color = lerp3(S.sky.color, e.args.color, u); if (e.args.strength !== undefined) S.sky.strength = lerp(S.sky.strength, e.args.strength, u); },
    },
  };
}

const empty = () => ({ things: {}, lights: {}, sky: { color: [0.02, 0.025, 0.04], strength: 0.3 } });

export function readCanon() { return JSON.parse(fs.readFileSync(CANON, 'utf8')); }

/** Fold the canon (optionally only up to `upTo` entries) into the workshop's current state. */
export function canonState(assets, canon = readCanon(), upTo = canon.history.length) {
  const w = new World({ initial: empty, root: { id: 'workshop', parent: null, x: 0, y: 0, w: 10, h: 7, lw: 10, lh: 7 }, ops: workshopOps(assets) });
  canon.history.slice(0, upTo).forEach((entry, i) => {
    for (const ev of entry.events) {
      const e = w.emit({ ...clone(ev), t: i * 1000 + ev.t, dur: ev.dur ?? 0, actor: ev.actor ?? entry.production, frame: 'workshop', args: clone(ev.args) });
      if (e.result === 'denied') throw new Error(`canon entry ${i} (${entry.production}) no longer folds: ${e.op} ${e.target ?? e.args?.id ?? ''} refused: ${e.reason}`);
    }
  });
  const S = w.stateAt(Infinity);
  // persistent state carries no unfinished motion: builds are complete, channels hold their last values
  return clone(S);
}

/** A production world that starts where the canon leaves off — or, for a production already committed,
 * where the canon stood just before it, so re-making an old episode reproduces it exactly. */
export function workshopWorld(assets, { rules = [], canon = readCanon(), production } = {}) {
  const i = production ? canon.history.findIndex(h => h.production === production) : -1;
  const base = canonState(assets, canon, i >= 0 ? i : canon.history.length);
  return new World({ initial: () => clone(base), root: { id: 'workshop', parent: null, x: 0, y: 0, w: 10, h: 7, lw: 10, lh: 7 }, ops: workshopOps(assets), rules });
}

/** Append a production's persistent events to the canon (a new canon version). Returns the new entry. */
export function commit(production, events, note = '') {
  const canon = readCanon();
  if (canon.history.some(h => h.production === production)) throw new Error(`${production} is already in the canon`);
  const keep = events.filter(e => e.result !== 'denied' && e.persist).map(e => ({ t: +e.t.toFixed(4), dur: +e.dur.toFixed(4), op: e.op, actor: e.actor, target: e.target, args: e.args }));
  const entry = { production, committed: new Date().toISOString(), note, events: keep };
  canon.history.push(entry); canon.version = canon.history.length;
  fs.writeFileSync(CANON, JSON.stringify(canon, null, 1));
  return entry;
}

/** The workshop lens: state → a posed 3D frame. `extras(T, t, F)` lets a production add effect nodes
 * (rings, particles) computed from the music; `shots` is the production's camera plan. */
export function workshopLens({ shots, extras, skyFill = 1 }) {
  return {
    name: 'workshop',
    frame({ T, t, state }) {
      const nodes = Object.values(state.things).filter(o => !o.gone).map(o => ({ id: o.id, asset: o.asset, parent: o.parent, pos: o.pos, rot: o.rot, scale: o.scale, ch: o.ch }));
      const lights = Object.values(state.lights).map(L => ({ ...L }));
      const F = { nodes, lights, camera: { pos: [0, -8, 2], target: [0, 0, 1], lens: 35 }, world: { sky: state.sky.color, strength: state.sky.strength * skyFill } };
      if (extras) extras(T, t, F, state);
      F.camera = cameraAt(shots, T, F);
      return F;
    },
  };
}
