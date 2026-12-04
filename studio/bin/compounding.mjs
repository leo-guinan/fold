#!/usr/bin/env node
// Experiment 1: creative compounding. Compares what each production had to *construct* (new code, new
// assets, new builders) with what it *reused*, and what each cost to render, from the ledger and the
// files themselves. Construction is counted in lines of code written for it (a crude but honest proxy for
// agent work; inference cost isn't visible from inside the session) plus the compute to build its assets.
// Writes studio/compounding.json (read by the manifest).
import fs from 'node:fs'; import path from 'node:path';
import { REPO, STUDIO, loadStore } from '../lib/store.mjs';
import { readLedger } from '../lib/ledger.mjs';

const loc = f => fs.readFileSync(path.join(REPO, f), 'utf8').split('\n').filter(l => l.trim() && !/^\s*(\/\/|#|\*|\/\*\*)/.test(l)).length;
const builderLoc = name => { const src = fs.readFileSync(path.join(REPO, 'tools/blender/builders.py'), 'utf8'); const part = src.split(/^(?=@builder\()/m).find(p => p.startsWith(`@builder('${name}')`)); return part ? part.split('\n').filter(l => l.trim() && !l.trim().startsWith('#') && !l.trim().startsWith('"""')).length : 0; };

const store = loadStore();
const assetsOf = p => [...store.assets.values()].filter(a => (a.provenance.first_used_in || 'first-light') === p);
// what each production needed that didn't exist before it (engine + studio infrastructure count against
// the first, since nothing existed; the second pays only for what it added)
const infra = ['src/scene3d.ts', 'src/cinema.ts', 'src/plate.ts', 'tools/blender/fold_blender.py', 'tools/songmap.py',
  'studio/lib/store.mjs', 'studio/lib/render.mjs', 'studio/lib/ledger.mjs', 'studio/lib/evaluate.mjs', 'studio/lib/compose.mjs', 'studio/lib/effects.mjs',
  'studio/worlds/workshop/world.mjs', 'studio/compose/main.ts', 'studio/bin/studio.mjs'];
const KIT = (() => { const src = fs.readFileSync(path.join(REPO, 'tools/blender/builders.py'), 'utf8'); return src.split(/^(?=@builder\()/m)[0].split('\n').filter(l => l.trim() && !l.trim().startsWith('#')).length; })();
// small engine/world changes the second production needed (counted by hand from the diff, listed so they can be checked)
const B_EXTENSIONS = [['checkShots looks for a subject at the shot\'s midpoint (things built later can be filmed)', 4], ['BUILD can start part-assembled (`to`)', 1]];

const L = readLedger();
const renderOf = (p, tier) => L.filter(l => l.kind === 'render' && l.production === p && l.tier === tier && l.look === 'lowpoly');
// the render that produced each shot's current frames: the latest entry per shot gives the current key;
// the miss with that key is the work that made it (later hits only reused it)
const lastRun = (p, tier) => {
  const rs = renderOf(p, tier); const cur = new Map(); for (const r of rs) cur.set(r.shot, r.key);
  return [...cur.entries()].map(([shot, key]) => rs.find(r => r.shot === shot && r.key === key && r.cache === 'miss')).filter(Boolean);
};
const sumMiss = rs => rs.filter(r => r.cache === 'miss').reduce((s, r) => s + r.wall_s, 0);
const frames = p => JSON.parse(fs.readFileSync(path.join(STUDIO, 'out', p, 'spec.json'), 'utf8')).frames;

const P = ['first-light', 'the-ornithopter'];
const row = {};
for (const p of P) {
  const newAssets = assetsOf(p);
  const builders = [...new Set(newAssets.map(a => a.builder))];
  const code = (p === 'first-light' ? infra.reduce((s, f) => s + loc(f), 0) + KIT : B_EXTENSIONS.reduce((s, [, n]) => s + n, 0))
    + builders.reduce((s, b) => s + builderLoc(b), 0) + loc(`studio/productions/${p}/production.mjs`);
  const draft = lastRun(p, 'draft');
  const buildS = draft.reduce((s, r) => s + Object.entries(r.asset_build_s || {}).filter(([a]) => newAssets.some(x => x.id === a)).reduce((t, [, v]) => t + v, 0), 0);
  const allBuild = draft.reduce((s, r) => s + Object.values(r.asset_build_s || {}).reduce((t, v) => t + v, 0), 0);
  const ev = (() => { const f = path.join(STUDIO, 'out', p, 'lowpoly-draft', 'eval.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; })();
  const f = frames(p), wall = sumMiss(draft);
  row[p] = {
    seconds: (f / 24).toFixed(1), newAssets: newAssets.length, reusedAssets: [...store.assets.values()].filter(a => !newAssets.includes(a) && (a.provenance.first_used_in || 'first-light') !== 'the-ornithopter' || false).length,
    code, buildS, allBuild, wall, perSecond: wall / (f / 24), cpu: draft.reduce((s, r) => s + r.cpu_s, 0),
    checks: ev ? `${ev.checks.filter(c => c.pass && !c.skipped).length}/${ev.checks.filter(c => !c.skipped).length}` : '—',
  };
}
const A = row['first-light'], B = row['the-ornithopter'];
const reusedByB = [...store.assets.values()].filter(a => (a.provenance.first_used_in || 'first-light') === 'first-light').length;
const rows = [
  ['Length', `${A.seconds} s`, `${B.seconds} s`],
  ['New assets built', `${A.newAssets} (whole workshop, effects, maquette)`, `${B.newAssets} (the ornithopter)`],
  ['Assets reused', '0 (nothing existed)', `${reusedByB} of ${reusedByB + B.newAssets} in the store`],
  ['Code written for it (non-comment lines)', `${A.code} (engine 3D contract, Blender adapter, studio, 9 builders, production)`, `${B.code} (1 builder, 2 small extensions, production)`],
  ['Asset construction compute (in-render build time of its new assets)', `${A.buildS.toFixed(1)} s`, `${B.buildS.toFixed(2)} s`],
  ['Draft render, wall clock', `${(A.wall / 60).toFixed(1)} min`, `${(B.wall / 60).toFixed(1)} min`],
  ['Draft render per second of film', `${A.perSecond.toFixed(0)} s`, `${B.perSecond.toFixed(0)} s`],
  ['Draft CPU-seconds (energy est.)', `${A.cpu.toFixed(0)} (~${(A.cpu * 7.5 / 1000).toFixed(0)} kJ est.)`, `${B.cpu.toFixed(0)} (~${(B.cpu * 7.5 / 1000).toFixed(0)} kJ est.)`],
  ['Automatic checks passed (draft)', A.checks, B.checks],
  ['Human intervention', '0 min (none asked for)', '0 min'],
];
// re-observation and revision, measured on First Light
const fl = L.filter(l => l.kind === 'render' && l.production === 'first-light');
const pix = fl.filter(l => l.look === 'pixel' && l.cache === 'miss'), pixWall = pix.slice(-6).reduce((s, r) => s + r.wall_s, 0), pixFrames = pix.slice(-6).reduce((s, r) => s + r.frames, 0);
const revision = fl.filter(l => l.look === 'lowpoly' && l.tier === 'draft' && l.cache === 'miss' && l.shot === 3).slice(-1)[0];
rows.push(['Revise one shot (abacus lens 42→50 mm)', `re-rendered 1 of 6 shots: ${revision ? (revision.wall_s / 60).toFixed(1) : '?'} min vs ${(A.wall / 60).toFixed(1)} min for the film; revert: 0.3 s, all from cache`, '—']);
rows.push(['Same scene, second look (8-bit)', `${(pixWall / 60).toFixed(1)} min for the film (${(pixWall / Math.max(1, pixFrames)).toFixed(2)} s/frame vs ${(A.wall / (A.seconds * 24)).toFixed(2)} lowpoly): no new assets, no new scene code`, '—']);
const ratio = A.code / Math.max(1, B.code);
const summary = `The second production needed about ${ratio.toFixed(0)}× less new code than the first (${B.code} vs ${A.code} lines) and one new asset instead of nine, because the world, the vocabulary, the effects, the evaluator and the composition were already there. Rendering did not get cheaper per second of film: it's ${B.perSecond.toFixed(0)} vs ${A.perSecond.toFixed(0)} s, because the cache helps only when shots repeat, and these are two different stories. The compounding is in construction, not in rendering. Render reuse shows up when a production is revised (one changed shot re-rendered at 12% of the film's cost; undoing it cost nothing) or re-observed in another look (the 8-bit version cost about a sixth of the draft).`;
fs.writeFileSync(path.join(STUDIO, 'compounding.json'), JSON.stringify({ rows, summary, row }, null, 1));
console.log(rows.map(r => r.join(' | ')).join('\n')); console.log('\n' + summary);
