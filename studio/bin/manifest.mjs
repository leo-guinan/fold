#!/usr/bin/env node
// Writes studio/MANIFEST.md: what the studio knows how to do, what it costs, what it has made, and what
// is still missing. Generated from the store, the vocabulary, the canon, the evaluations and the ledger,
// so it can't drift from the studio itself. Run after any production: node studio/bin/manifest.mjs
import fs from 'node:fs'; import path from 'node:path';
import { MOVES } from '../../dist/esm/index.js';
import { loadStore, catalogue, STUDIO, REPO } from '../lib/store.mjs';
import { readLedger, summarise } from '../lib/ledger.mjs';
import { readCanon, canonState } from '../worlds/workshop/world.mjs';
import { loadTiers } from '../lib/render.mjs';

const store = loadStore(), canon = readCanon(), S = canonState(store.assets, canon);
const L = readLedger(), sum = summarise(L);
const tiers = loadTiers();
const looks = fs.readdirSync(path.join(STUDIO, 'looks')).map(f => JSON.parse(fs.readFileSync(path.join(STUDIO, 'looks', f), 'utf8')));
const prods = fs.readdirSync(path.join(STUDIO, 'productions'));
const evals = [];
for (const p of prods) {
  const d = path.join(STUDIO, 'out', p); if (!fs.existsSync(d)) continue;
  for (const r of fs.readdirSync(d)) { const f = path.join(d, r, 'eval.json'); if (fs.existsSync(f)) evals.push(JSON.parse(fs.readFileSync(f, 'utf8'))); }
}
// measured seconds per frame by look/tier, from rendered (not cached) shots
const spf = {};
for (const l of L.filter(l => l.kind === 'render' && l.cache === 'miss')) { const k = `${l.look}/${l.tier}`; (spf[k] ??= { s: 0, f: 0, size: l.size, engine: l.engine }); spf[k].s += l.wall_s; spf[k].f += l.frames; }
const rendered = look => L.some(l => l.kind === 'render' && l.look === look && l.cache === 'miss' && l.production !== 'set-check');
const extra = fs.existsSync(path.join(STUDIO, 'compounding.json')) ? JSON.parse(fs.readFileSync(path.join(STUDIO, 'compounding.json'), 'utf8')) : null;

const md = [];
md.push(`# Studio capability manifest`, ``, `Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC by \`node studio/bin/manifest.mjs\`. Don't edit by hand; change the studio and regenerate.`, ``);
md.push(`Read this first. It says what the studio can make today, how to ask for it, what it costs on the machine it was measured on, and what it can't do yet. Architecture and decisions: [ARCHITECTURE.md](ARCHITECTURE.md).`, ``);
md.push(`## What the studio can reliably produce`, ``,
  `- **A music-synced 3D sequence in a persistent world**, 15–30 s: song → song map → board of events at musical addresses → shots from the camera vocabulary → Blender (Workbench preview, Cycles draft/final) → fold composition with titles and the song → MP4. Examples: ${prods.filter(p => p !== 'set-check').map(p => '`' + p + '`').join(', ')}.`,
  `- **Persistent change**: a production's \`persist: true\` events are committed to the canon; the next production starts from them.`,
  `- **Per-shot progressive fidelity**: render any shot at any tier (\`--shots 3 --tier final\`); shots that didn't change come from the cache.`,
  `- **The same scene in different looks**: ${looks.filter(l => rendered(l.name)).map(l => '`' + l.name + '`').join(', ')} have rendered the same spec with different materials and post${looks.some(l => !rendered(l.name)) ? '; defined but never rendered yet: ' + looks.filter(l => !rendered(l.name)).map(l => '`' + l.name + '`').join(', ') : ''}.`,
  `- **Automatic evaluation** before spending more: frames complete, nothing blank, cuts on downbeats, no pops inside a shot, every shot moves, plus each production's own expectations (lighting changes, effects answering the music).`, ``);
md.push(`## How to make something`, '', '```', `node studio/bin/studio.mjs assets                 # what exists`, `node studio/bin/studio.mjs moves                  # camera vocabulary`, `node studio/bin/studio.mjs canon                  # the workshop as it stands`,
  `python3 tools/songmap.py song.wav --out studio/music/<id>/song.map.json --stems <dir> --sections a:4,b:8`,
  `node studio/bin/studio.mjs render <production> --tier preview   # seconds-to-minutes; check blocking`, `node studio/bin/studio.mjs check  <production> --tier preview`, `node studio/bin/studio.mjs render <production> --tier draft     # real light`,
  `node studio/bin/studio.mjs compose <production> --tier draft    # MP4 with titles and the song`, `node studio/bin/studio.mjs commit <production>                 # its persistent events join the canon`, `node studio/bin/studio.mjs ledger`, '```', '',
  `A production is one file, \`studio/productions/<id>/production.mjs\`, exporting \`make({ store })\` → \`{ id, title, fps, production, lens, shots, song, tempo, expect, overlays }\`. Copy \`the-ornithopter\` to start.`, ``);
md.push(`## The world: Future Radio workshop (canon v${canon.version})`, ``, canon.describe, ``,
  `History: ${canon.history.map(h => `**${h.production}** (${h.events.length} persistent events${h.note ? ': ' + h.note : ''})`).join(' → ')}`, ``,
  `| Thing | Asset | Where | Channels now |`, `|---|---|---|---|`,
  ...Object.values(S.things).filter(o => !o.gone).map(o => `| ${o.id} | ${o.asset} | ${o.pos.map(v => v.toFixed(2)).join(', ')} | ${Object.entries(o.ch).map(([k, v]) => `${k} ${(+v).toFixed(2)}`).join(', ') || '—'} |`),
  ``, `Lights: ${Object.values(S.lights).map(l => `${l.id} (${l.kind})`).join(', ')}. Ops: PLACE, BUILD, MOVE, SET, REMOVE, LIGHT, SKY. Rules: things can't overlap, can't leave the room, can't be built from an asset nobody designed.`, ``);
md.push(`## Assets (${store.assets.size})`, ``, `| Asset | v | What it is | Channels | Anchors |`, `|---|---|---|---|---|`,
  ...catalogue(store).map(a => `| \`${a.id}\` | ${a.version} | ${a.describe} | ${Object.entries(a.channels).map(([k, v]) => `\`${k}\` ${v}`).join('; ') || '—'} | ${Object.keys(a.anchors).join(', ') || '—'} |`),
  ``, `All procedural (tools/blender/builders.py), CC0, nothing purchased or downloaded. Each asset's hash covers its definition and its own builder's code only.`, ``);
md.push(`## Cinematic vocabulary (${Object.keys(MOVES).length} camera moves)`, ``, `| Move | Energy | What it does | Parameters |`, `|---|---|---|---|`,
  ...Object.entries(MOVES).map(([k, m]) => `| \`${k}\` | ${m.energy} | ${m.does} | ${Object.entries(m.params).map(([p, [d]]) => `${p}=${d}`).join(', ')} |`),
  ``, `Subjects are node ids (or {node, offset}), so moves follow things that move. Also in the vocabulary: board rows at musical addresses (\`signal:2.3\`), \`every\` repeats, and the \`broadcastRings\` effect (studio/lib/effects.mjs: rings on every kick).`, ``);
md.push(`## Looks and tiers`, ``, ...looks.map(l => `- **${l.name}**${rendered(l.name) ? '' : ' (not yet rendered)'}: ${l.describe}`), ``, `| Tier | Engine | Size | Measured s/frame here | Purpose |`, `|---|---|---|---|---|`,
  ...Object.entries(tiers).map(([k, t]) => { const m = Object.entries(spf).filter(([key]) => key.endsWith('/' + k)).map(([key, v]) => `${(v.s / v.f).toFixed(2)} (${key.split('/')[0]}, ${v.f} frames)`).join('; '); return `| ${k} | ${t.engine} | ${t.w}×${t.h} | ${m || 'not yet measured'} | ${t.describe} |`; }),
  ``, `Measured on: 2 vCPU Intel Xeon @ 2.3 GHz, 8 GB, no GPU (cloud container), Blender 4.5.17 LTS. Seconds per frame include each shot's Blender start-up and scene build (about 1–2 s per shot). EEVEE runs on software GL here and was slower than Cycles in the set check.`, ``);
md.push(`## Productions and evaluations`, ``);
for (const e of evals) md.push(`- **${e.production}** ${e.look}/${e.tier}: ${e.pass ? 'PASS' : 'FAIL'} — ${e.checks.filter(c => !c.skipped).length} checks${e.checks.some(c => !c.pass) ? '; failed: ' + e.checks.filter(c => !c.pass).map(c => c.name).join('; ') : ''}`);
md.push(``, `## What it has cost (from studio/ledger.jsonl)`, ``, `Energy figures are estimates (CPU-seconds × 7.5 W); nothing on this machine measures power.`, ``, `| Production | Performed (wall s) | CPU s | Energy est. (kJ) | Shots rendered / from cache | Avoided (wall s) |`, `|---|---|---|---|---|---|`,
  ...Object.entries(sum).map(([p, x]) => `| ${p} | ${x.performed_s.toFixed(0)} | ${x.cpu_s.toFixed(0)} | ${(x.energy_J / 1000).toFixed(1)} | ${x.misses} / ${x.hits} | ${x.avoided_s.toFixed(0)} |`), ``);
if (extra) md.push(`## Creative compounding (experiment 1)`, ``, extra.summary, ``, '| Measure | First Light | The Ornithopter |', '|---|---|---|', ...extra.rows.map(r => `| ${r[0]} | ${r[1]} | ${r[2]} |`), ``);
const evs = path.join(STUDIO, 'eval/reports/summary.json');
if (fs.existsSync(evs)) {
  const E = JSON.parse(fs.readFileSync(evs, 'utf8'));
  md.push(`## Evaluation (engine v0.1)`, ``, `Blind observers reconstruct each film from stills; graders compare with the intent; code measures what can be measured. Full reports: [eval/reports/comparative.md](eval/reports/comparative.md). Query evidence: \`node studio/bin/studio.mjs findings --production <id> --min 2\`.`, ``,
    '| Production | Configuration | Render (s) | Story retained | Causes | Visual (0–5) |', '|---|---|---|---|---|---|',
    ...E.configs.map(c => `| ${c.production} | ${c.look}/${c.tier} | ${c.render_s.toFixed(0)} | ${c.retained?.toFixed(2) ?? '—'} | ${c.causal?.toFixed(2) ?? '—'} | ${c.visual_mean ?? '—'} |`), ``,
    `Controlled defects: technical checks caught ${E.controls.filter(c => c.technical_detected).length + (E.sync_control.technical.pass ? 0 : 1)} of ${E.controls.length + 1}; grader agreement ${E.reliability.grader_agreement_mean}.`, ``);
}
md.push(`## Not yet possible (next limiting factors)`, ``,
  `- **Characters** are wooden maquettes with one channel (\`reach\`). No faces, walking or lip sync. Next: a rigged low-poly figure with a pose library, driven by the dialogue envelopes fold already has.`,
  `- **Render speed** bounds everything: about 3 s per draft frame on 2 CPUs, so a 25 s draft takes about 30 minutes. Running two renders at once halved throughput. Next: a GPU machine (Leo's Mac or the VPS) and its numbers in this table; frustum-aware cache keys so an asset change only re-renders shots that can see it.`,
  `- **Cache granularity** is the shot. Changing one frame of a shot re-renders the whole shot. Asset changes invalidate every shot that includes the asset, even if it is off camera.`,
  `- **Songs** are analysed for tempo, beats, downbeats and stem loudness. Section boundaries come from the board (\`--sections\`), with an energy-based guess otherwise. Songs made here as packs (music/FOLD-MUSIC.md) come with written beats, words and levels instead, but nothing in the studio can sing words yet.`,
  `- **Looks**: lowpoly, clay and pixel share geometry. Hand-drawn and photoreal need different builders or a stylisation pass, and haven't been tried.`,
  `- **Agent roles** are not separate processes: one agent plays producer, director, world builder and so on through this CLI. The seams are already there (board = director, builders = asset builder, evaluator, ledger = bookkeeper, canon = archivist).`, ``);
fs.writeFileSync(path.join(STUDIO, 'MANIFEST.md'), md.join('\n'));
console.log('wrote', path.relative(REPO, path.join(STUDIO, 'MANIFEST.md')));
