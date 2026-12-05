// Rendering a sampled scene: per-shot, content-addressed, accounted.
//
// A spec is split at its cuts. Each shot's key is a hash of exactly what its pixels depend on: the shot's
// channels, the hashes of the assets it uses, the look, the tier, the renderer code and Blender's version.
// A shot whose key is already in the cache is not rendered again (a hit, with the avoided cost recorded);
// change one shot's camera and only that shot re-renders; change an asset and every shot that uses it does.
import fs from 'node:fs'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process';
import { sliceScene, shotRanges, validateScene } from '../../dist/esm/index.js';
import { REPO, STUDIO, canonical, sha } from './store.mjs';
import { record, ENERGY } from './ledger.mjs';

export const BLENDER = process.env.FOLD_BLENDER || 'blender';
let BV = null;
export function blenderVersion() {
  if (BV) return BV;
  const r = spawnSync(BLENDER, ['--version'], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`Blender not runnable as "${BLENDER}" (set FOLD_BLENDER): ${r.stderr || r.error}`);
  return (BV = r.stdout.split('\n')[0].trim());
}

export const loadLook = name => JSON.parse(fs.readFileSync(path.join(STUDIO, 'looks', name + '.json'), 'utf8'));
export const loadTiers = () => JSON.parse(fs.readFileSync(path.join(STUDIO, 'tiers.json'), 'utf8'));

/** The tier a look actually renders at (a pixel look renders small; the post step blows it up). */
export function effectiveTier(look, tier) {
  const d = look.post?.downscale || 1;
  return d > 1 ? { ...tier, w: Math.round(tier.w / d), h: Math.round(tier.h / d), samples: tier.pixel_samples ?? look.post.samples ?? tier.samples } : tier;
}

function runBlender(args, label) {
  return new Promise((res, rej) => {
    const p = spawn(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '3', '-P', path.join(REPO, 'tools/blender/fold_blender.py'), '--', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '', out = '';
    p.stdout.on('data', d => { out += d; for (const l of String(d).split('\n')) if (l.startsWith('FOLD_BLENDER_PROGRESS')) process.stdout.write(`  ${label} ${l.slice(22)}\n`); });
    p.stderr.on('data', d => { err += d; });
    p.on('close', code => code === 0 ? res(out) : rej(new Error(`Blender failed (${code}) on ${label}:\n${(err.match(/FOLD_BLENDER_ERROR[\s\S]*/) || [err.slice(-2000)])[0]}`)));
  });
}

/** Render a spec shot by shot through the cache, then assemble one numbered frame sequence in `out`. */
export async function renderSpec({ spec, store, lookName, tierName, out, production, only, force = false }) {
  const look = loadLook(lookName), tiers = loadTiers(), tier0 = tiers[tierName];
  if (!tier0) throw new Error(`no tier ${tierName} (have ${Object.keys(tiers).join(', ')})`);
  const tier = effectiveTier(look, tier0);
  const errs = validateScene(spec, new Set(store.assets.keys()));
  if (errs.length) throw new Error('scene spec invalid:\n  ' + errs.join('\n  '));
  const bv = blenderVersion();
  const cacheRoot = path.join(STUDIO, 'cache/renders'); fs.mkdirSync(cacheRoot, { recursive: true });
  const ranges = shotRanges(spec), results = [];
  for (let i = 0; i < ranges.length; i++) {
    const [f0, f1] = ranges[i];
    const slice = sliceScene(spec, f0, f1); const { meta, ...pixels } = slice;
    const used = [...new Set(Object.values(slice.nodes).map(n => n.asset))].sort();
    const assetMap = Object.fromEntries(used.map(id => [id, store.assets.get(id)]));
    const key = sha(canonical({ pixels, assets: used.map(id => [id, store.assets.get(id).hash]), look, tier, renderer: store.rendererHash, blender: bv }), 20);
    const dir = path.join(cacheRoot, key), receiptPath = path.join(dir, 'receipt.json');
    const want = only ? only.includes(i + 1) : true;
    let hit = fs.existsSync(receiptPath) && fs.readdirSync(dir).filter(f => f.endsWith('.png')).length === f1 - f0;
    if (force && want && hit) { fs.rmSync(dir, { recursive: true }); hit = false; }
    if (!hit && !want) { results.push({ shot: i + 1, f0, f1, key, skipped: true }); continue; }
    const t0 = Date.now();
    if (!hit) {
      fs.mkdirSync(dir, { recursive: true });
      const tmp = path.join(dir, 'in'); fs.mkdirSync(tmp, { recursive: true });
      const W = (n, v) => { const p = path.join(tmp, n); fs.writeFileSync(p, JSON.stringify(v)); return p; };
      await runBlender(['--spec', W('spec.json', slice), '--assets', W('assets.json', assetMap), '--look', W('look.json', look), '--tier', W('tier.json', tier), '--out', dir], `shot ${i + 1}/${ranges.length} [${f0}-${f1 - 1}]`);
    }
    const rc = JSON.parse(fs.readFileSync(receiptPath, 'utf8'));
    const wall = (Date.now() - t0) / 1000;
    const entry = {
      kind: 'render', production, shot: i + 1, frames: f1 - f0, look: lookName, tier: tierName, engine: tier.engine, size: [tier.w, tier.h], key, cache: hit ? 'hit' : 'miss',
      wall_s: hit ? 0 : +wall.toFixed(2), cpu_s: hit ? 0 : rc.cpu_seconds, build_s: hit ? 0 : rc.build_seconds, render_s: hit ? 0 : rc.render_seconds,
      avoided_s: hit ? rc.wall_seconds : 0, avoided_cpu_s: hit ? rc.cpu_seconds : 0,
      energy_J: hit ? 0 : +(rc.cpu_seconds * ENERGY.wattsPerBusyCpu).toFixed(1), energy_basis: ENERGY.basis,
      assets: used, asset_build_s: hit ? {} : rc.asset_build_seconds,
    };
    record(entry); results.push({ shot: i + 1, f0, f1, key, dir, receipt: rc, ...entry });
    console.log(`  shot ${i + 1}: ${hit ? 'cache hit (saved ' + rc.wall_seconds.toFixed(1) + ' s)' : 'rendered in ' + wall.toFixed(1) + ' s'}  [${key}]`);
  }
  // assemble
  if (out && results.every(r => !r.skipped || fs.existsSync(path.join(cacheRoot, r.key, 'receipt.json')))) {
    for (const f of fs.existsSync(out) ? fs.readdirSync(out) : []) if (/^frame_\d+\.png$|^run\.json$|^overlay\.json$/.test(f)) fs.rmSync(path.join(out, f));
    fs.mkdirSync(out, { recursive: true });
    for (const r of results) {
      const dir = path.join(cacheRoot, r.key);
      for (let f = r.f0; f < r.f1; f++) fs.copyFileSync(path.join(dir, `frame_${String(f - r.f0).padStart(4, '0')}.png`), path.join(out, `frame_${String(f).padStart(4, '0')}.png`));
    }
    if (look.post) postProcess(out, look, tier0);
    fs.writeFileSync(path.join(out, 'run.json'), JSON.stringify({ production, look: lookName, tier: tierName, fps: spec.fps, frames: spec.frames, size: [tier0.w, tier0.h], shots: results.map(({ receipt, ...r }) => r) }, null, 1));
  }
  return results;
}

/** The look's post step over the assembled sequence (for pixel: reduce the palette, blow up with hard pixels). */
function postProcess(dir, look, tier) {
  const post = look.post, t0 = Date.now();
  const tmp = path.join(dir, '_post'); fs.mkdirSync(tmp);
  // The palette comes from the look's own semantic slots (wood, brass, cloth_red…), each at a few
  // brightnesses: the 8-bit image keeps the world's colours instead of whatever a per-video palette favours.
  const cols = new Set(['0,0,0', '255,255,255']);
  const srgb = c => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
  for (const s of Object.values(look.palette)) for (const k of post.levels || [0.25, 0.5, 0.8, 1.15]) {
    const c = (s.emit ? s.emit_color || s.color : s.color).map(v => srgb(Math.min(1, v * k)));
    cols.add(c.join(','));
  }
  const list = [...cols].slice(0, 256); const side = 16; // paletteuse wants exactly 256 entries; the rest repeat black
  const raw = Buffer.alloc(side * side * 3); list.forEach((c, i) => c.split(',').forEach((v, j) => { raw[i * 3 + j] = +v; }));
  for (let i = list.length; i < side * side; i++) raw.set(raw.subarray(0, 3), i * 3);
  const rawp = path.join(tmp, 'pal.rgb'), pal = path.join(tmp, 'palette.png'); fs.writeFileSync(rawp, raw);
  const r1 = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${side}x${side}`, '-i', rawp, pal], { encoding: 'utf8' });
  if (r1.status !== 0) throw new Error('pixel post (palette) failed: ' + r1.stderr);
  const r2 = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, 'frame_%04d.png'), '-i', pal, '-lavfi', `paletteuse=dither=${post.dither || 'none'},scale=${tier.w}:${tier.h}:flags=neighbor`, '-start_number', '0', path.join(tmp, 'frame_%04d.png')], { encoding: 'utf8' });
  if (r2.status !== 0) throw new Error('pixel post failed: ' + r2.stderr);
  fs.rmSync(pal); fs.rmSync(rawp);
  for (const f of fs.readdirSync(tmp).filter(f => f.startsWith('frame_'))) fs.renameSync(path.join(tmp, f), path.join(dir, f));
  fs.rmSync(tmp, { recursive: true });
  record({ kind: 'post', step: 'pixel', colours: list.length, dir: path.relative(REPO, dir), wall_s: (Date.now() - t0) / 1000 });
}

/** A contact sheet of frames at given indices, for looking at by eye. */
export function contactSheet(dir, frames, outPng, cols = 4, w = 480) {
  const list = frames.map(f => path.join(dir, `frame_${String(f).padStart(4, '0')}.png`)).filter(f => fs.existsSync(f));
  const inputs = list.flatMap(f => ['-i', f]);
  const rows = Math.ceil(list.length / cols);
  const scaled = list.map((_, i) => `[${i}:v]scale=${w}:-2,drawtext=text='${frames[i]}':x=6:y=6:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.5[s${i}]`).join(';');
  const pads = Array.from({ length: rows * cols - list.length }, (_, k) => `color=black:s=${w}x${Math.round(w * 9 / 16)}:d=1[p${k}]`).join(';');
  const all = [...list.map((_, i) => `[s${i}]`), ...Array.from({ length: rows * cols - list.length }, (_, k) => `[p${k}]`)];
  const layout = all.map((_, i) => `${(i % cols) ? Array.from({ length: i % cols }, (_, j) => 'w' + j).join('+') : '0'}_${Math.floor(i / cols) ? Array.from({ length: Math.floor(i / cols) }, (_, j) => 'h' + j * cols).join('+') : '0'}`).join('|');
  const fc = [scaled, pads].filter(Boolean).join(';') + `;${all.join('')}xstack=inputs=${all.length}:layout=${layout}[out]`;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', fc, '-map', '[out]', '-frames:v', '1', outPng], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('contact sheet failed: ' + r.stderr.slice(0, 500));
  return outPng;
}
