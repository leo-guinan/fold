// The bookkeeper: an append-only ledger of work performed and work avoided.
//
// Every render, cache hit, asset construction, analysis and composition writes one line. Energy is never
// measured on this machine (no RAPL or GPU power counters in the container), so every joule figure is an
// estimate and says so; the basis is recorded on each line. Construction (making a reusable capability)
// and use (rendering with it) are separate kinds, so the marginal cost of a production can be told apart
// from the capital it built.
import fs from 'node:fs'; import path from 'node:path';
import { STUDIO } from './store.mjs';

export const LEDGER = process.env.FOLD_LEDGER || path.join(STUDIO, 'ledger.jsonl');
export const ENERGY = { wattsPerBusyCpu: 7.5, basis: 'estimated: CPU-seconds × 7.5 W per busy vCPU (cloud Xeon, no power counters); not measured' };

export function record(entry) {
  const line = { ts: new Date().toISOString(), ...entry };
  fs.appendFileSync(LEDGER, JSON.stringify(line) + '\n');
  return line;
}

export function readLedger(file = LEDGER) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
}

/** Totals per production: performed vs avoided, construction vs use, cost per rendered second. */
export function summarise(lines, fpsOf = () => 24) {
  const by = {};
  for (const l of lines) {
    const p = l.production || '(studio)'; const s = by[p] ??= { performed_s: 0, cpu_s: 0, energy_J: 0, avoided_s: 0, hits: 0, misses: 0, frames: 0, construct_s: 0, human_s: 0, by_tier: {} };
    if (l.kind === 'render') {
      s.performed_s += l.wall_s; s.cpu_s += l.cpu_s; s.energy_J += l.energy_J || 0; s.avoided_s += l.avoided_s || 0;
      if (l.cache === 'hit') s.hits++; else { s.misses++; s.frames += l.frames; }
      const t = s.by_tier[`${l.look}/${l.tier}`] ??= { wall_s: 0, frames: 0 }; t.wall_s += l.wall_s; if (l.cache !== 'hit') t.frames += l.frames;
    } else if (l.kind === 'construct') { s.construct_s += l.wall_s || 0; s.cpu_s += l.cpu_s || 0; }
    else if (l.kind === 'human') s.human_s += l.seconds || 0;
    else if (l.wall_s) s.performed_s += l.wall_s;
  }
  for (const [p, s] of Object.entries(by)) for (const t of Object.values(s.by_tier)) t.s_per_frame = t.frames ? +(t.wall_s / t.frames).toFixed(3) : null;
  return by;
}
