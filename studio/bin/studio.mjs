#!/usr/bin/env node
// The studio's command line. Everything an agent (or a person) needs to discover, render, compose, commit
// and account for a production.
//
//   node studio/bin/studio.mjs assets                          what exists, how to use it
//   node studio/bin/studio.mjs moves                           the camera vocabulary
//   node studio/bin/studio.mjs canon                           the workshop's history and current contents
//   node studio/bin/studio.mjs spec <production>               sample and validate, write out/<id>/spec.json
//   node studio/bin/studio.mjs render <production> [--tier preview|draft|final] [--look lowpoly|clay|pixel] [--shots 2,3] [--force]
//   node studio/bin/studio.mjs sheet <production> [--tier ..] [--look ..] [--every 24]   contact sheet of a render
//   node studio/bin/studio.mjs compose <production> [--tier ..] [--look ..]               fold page: plate + overlays + song → MP4
//   node studio/bin/studio.mjs check <production> [--tier ..] [--look ..]                 automatic evaluation of a render
//   node studio/bin/studio.mjs commit <production>             append its persistent events to the canon
//   node studio/bin/studio.mjs ledger                          cost report
//   node studio/bin/studio.mjs findings [--production id] [--shot n] [--component camera|lighting|effect|board|asset|look] [--min 2]
//                                                              evaluation evidence for directors: what failed, where, how often seen
//   node studio/bin/studio.mjs music                           songs the studio makes itself (studio/music/FOLD-MUSIC.md)
//   node studio/bin/studio.mjs music build <song>              render what's missing; write the pack, song map, mix and stems
//   node studio/bin/studio.mjs music edit <song> <OP> '<json>' change one thing; say what it reaches; render only that
//   node studio/bin/studio.mjs music compare <song> <a> <b>    what differs between two versions (base, e1, e2 …)
//   node studio/bin/studio.mjs music impact <song> <production> [--from base]    which shots a song edit changes
//   node studio/bin/studio.mjs music export <song> [--out file.zip]   |   music import <file.zip>
//   node studio/bin/studio.mjs music editor                    build the editor page and serve it
import fs from 'node:fs'; import path from 'node:path';
import { MOVES, cutsOf, sampleScene, checkShots, frameAt } from '../../dist/esm/index.js';
import { loadStore, catalogue, STUDIO, REPO } from '../lib/store.mjs';
import { renderSpec, contactSheet } from '../lib/render.mjs';
import { readLedger, summarise, record } from '../lib/ledger.mjs';
import { readCanon, canonState, commit } from '../worlds/workshop/world.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i >= 0 ? (rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[i + 1] : true) : d; };
const store = loadStore();
if (store.problems.length) { console.error('asset store problems:\n  ' + store.problems.join('\n  ')); process.exit(2); }

async function loadProduction(id) {
  const file = path.join(STUDIO, 'productions', id, 'production.mjs');
  if (!fs.existsSync(file)) throw new Error(`no production ${id} (looked for ${path.relative(REPO, file)})`);
  const mod = await import(file);
  const P = await mod.make({ store });
  const errs = checkShots(P.shots, T => frameAt(P.production, P.lens, T));
  if (errs.length) throw new Error('shot list invalid:\n  ' + errs.join('\n  '));
  return P;
}
const outDir = (P, look, tier) => path.join(STUDIO, 'out', P.id, `${look}-${tier}`);

async function spec(P) {
  const t0 = Date.now();
  const S = sampleScene(P.production, P.lens, { fps: P.fps, cuts: cutsOf(P.shots), meta: { production: P.id, title: P.title } });
  const dir = path.join(STUDIO, 'out', P.id); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'spec.json'), JSON.stringify(S));
  record({ kind: 'sample', production: P.id, frames: S.frames, wall_s: (Date.now() - t0) / 1000, bytes: JSON.stringify(S).length });
  return S;
}

const look = opt('look', 'lowpoly'), tier = opt('tier', 'preview');
const id = rest.find(x => !x.startsWith('--') && !rest[rest.indexOf(x) - 1]?.startsWith('--'));

switch (cmd) {
  case 'assets': for (const a of catalogue(store)) console.log(`${a.id}@${a.version}  ${a.hash}\n    ${a.describe}\n    channels: ${Object.keys(a.channels).join(', ') || '—'}  anchors: ${Object.keys(a.anchors).join(', ') || '—'}  looks: ${a.looks.join(', ')}  ${a.license}`); break;
  case 'moves': for (const [k, m] of Object.entries(MOVES)) console.log(`${k} (${m.energy}): ${m.does}\n    ${Object.entries(m.params).map(([p, [d, desc]]) => `${p}=${d} ${desc}`).join('; ')}`); break;
  case 'canon': {
    const c = readCanon(); const S = canonState(store.assets, c);
    console.log(`workshop canon v${c.version}: ${c.history.map(h => `${h.production} (${h.events.length})`).join(' → ')}`);
    console.log('things:', Object.values(S.things).filter(o => !o.gone).map(o => `${o.id}=${o.asset}`).join(', '));
    break;
  }
  case 'log': {   // event log + shot plans for the evaluation tools → studio/eval/logs/<id>.json, <id>.shots.json
    const P = await loadProduction(id); const keep = ['id', 't', 'dur', 'op', 'actor', 'target', 'result', 'cause'];
    const r3 = x => Math.round(x * 1000) / 1000;
    const ev = P.production.world.log.events.filter(e => e.cause).map(e => (!e.target && e.args?.id ? { ...e, target: e.args.id } : e)).map(e => Object.fromEntries(keep.filter(k => e[k] !== undefined).map(k => [k, k === 't' || k === 'dur' ? r3(e[k]) : k === 'cause' && typeof e[k] === 'object' ? e[k].label : e[k]])));
    const dir = path.join(STUDIO, 'eval', 'logs'); fs.writeFileSync(path.join(dir, `${P.id}.json`), JSON.stringify(ev));
    if (P.shots) fs.writeFileSync(path.join(dir, `${P.id}.shots.json`), JSON.stringify(P.shots, null, 1));
    console.log(`${P.id}: ${ev.length} events → studio/eval/logs/`); break;
  }
  case 'spec': { const P = await loadProduction(id); const S = await spec(P); console.log(`${P.id}: ${S.frames} frames, ${Object.keys(S.nodes).length} nodes, ${Object.keys(S.lights).length} lights, ${S.cuts.length + 1} shots`); break; }
  case 'render': {
    const P = await loadProduction(id); const S = await spec(P);
    const only = opt('shots') ? String(opt('shots')).split(',').map(Number) : undefined;
    console.log(`${P.id}: ${S.frames} frames, ${S.cuts.length + 1} shots → ${look}/${tier}`);
    const t0 = Date.now();
    await renderSpec({ spec: S, store, lookName: look, tierName: tier, out: outDir(P, look, tier), production: P.id, only, force: !!opt('force') });
    console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s → ${path.relative(REPO, outDir(P, look, tier))}`);
    break;
  }
  case 'sheet': {
    const P = await loadProduction(id); const dir = outDir(P, look, tier); const run = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8'));
    const every = +opt('every', 24); const frames = []; for (let f = 0; f < run.frames; f += every) frames.push(f);
    console.log(contactSheet(dir, frames, path.join(STUDIO, 'out', P.id, `sheet-${look}-${tier}.png`), +opt('cols', 4)));
    break;
  }
  case 'compose': { const { compose } = await import('../lib/compose.mjs'); const P = await loadProduction(id); await compose(P, { look, tier, dir: outDir(P, look, tier) }); break; }
  case 'check': { const { evaluate } = await import('../lib/evaluate.mjs'); const P = await loadProduction(id); const r = await evaluate(P, { look, tier, dir: outDir(P, look, tier) }); process.exit(r.every(c => c.pass) ? 0 : 1); }
  case 'commit': {
    const P = await loadProduction(id);
    const e = commit(P.id, P.production.world.log.events, P.title);
    console.log(`committed ${e.events.length} persistent events from ${P.id}; canon is now v${readCanon().version}`); break;
  }
  case 'ledger': {
    const s = summarise(readLedger());
    for (const [p, x] of Object.entries(s)) console.log(`${p}: performed ${x.performed_s.toFixed(1)} s (${x.cpu_s.toFixed(0)} CPU-s, ~${(x.energy_J / 1000).toFixed(1)} kJ est.), avoided ${x.avoided_s.toFixed(1)} s, ${x.misses} rendered / ${x.hits} cached shots, construction ${x.construct_s.toFixed(1)} s\n   ${Object.entries(x.by_tier).map(([k, t]) => `${k}: ${t.s_per_frame ?? '—'} s/frame`).join('  ')}`);
    break;
  }
  case 'findings': {
    const F = fs.readFileSync(path.join(STUDIO, 'eval/findings.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
      .filter(f => (!opt('production') || f.production === opt('production')) && (!opt('shot') || f.shot === +opt('shot')) && (!opt('component') || f.component === opt('component')));
    const groups = {};
    for (const f of F) (groups[`${f.production} · shot ${f.shot ?? '—'} · ${f.component}`] ??= []).push(f);
    for (const [k, fs2] of Object.entries(groups).sort((a, b) => new Set(b[1].map(f => f.job)).size - new Set(a[1].map(f => f.job)).size)) {
      const n = new Set(fs2.map(f => f.job)).size; if (n < +opt('min', 1)) continue;
      console.log(`${k}  (${n} observer${n > 1 ? 's' : ''}; ${fs2[0].source}; ${fs2[0].partial_rerender})\n    ${fs2.slice(0, 3).map(f => (f.defect || '').slice(0, 150)).join('\n    ')}`);
    }
    break;
  }
  case 'music': await (await import('./music.mjs')).music(rest, { opt, store }); break;
  default: console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
}
