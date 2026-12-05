// Compose a rendered run into a film: the fold composition page (plate + native type + song) exported
// frame-exactly by tools/export.mjs, the engine's own exporter.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { build } from 'esbuild';
import { REPO, STUDIO } from './store.mjs';
import { record } from './ledger.mjs';

export async function bundleCompose() {
  await build({ entryPoints: [path.join(STUDIO, 'compose/main.ts')], bundle: true, format: 'esm', target: 'es2022', outfile: path.join(STUDIO, 'compose/dist/app.js'), logLevel: 'silent' });
}

export async function compose(P, { look, tier, dir, out }) {
  const t0 = Date.now();
  if (!fs.existsSync(path.join(dir, 'run.json'))) throw new Error(`nothing rendered in ${path.relative(REPO, dir)}; render first`);
  const sections = P.overlays?.sections === false ? [] : (P.tempo?.song.sections || []).map(s => ({ label: s.name, start: s.start, end: s.end }));
  fs.writeFileSync(path.join(dir, 'overlay.json'), JSON.stringify({ ...(P.overlays || {}), sections, bug: 'FUTURE RADIO' }));
  await bundleCompose();
  const rel = p => path.relative(REPO, p);
  const song = P.song ? rel(path.join(STUDIO, 'music', P.song, 'mix.wav')) : '';
  const page = `studio/compose/index.html?run=${encodeURIComponent(rel(dir))}${song ? '&song=' + encodeURIComponent(song) : ''}`;
  out ??= path.join(STUDIO, 'out', P.id, `${P.id}-${look}-${tier}.mp4`);
  const r = spawnSync('node', [path.join(REPO, 'tools/export.mjs'), page, '--out', out, '--fps', String(P.fps), '--scale', '1'], { stdio: 'inherit', cwd: REPO });
  if (r.status !== 0) throw new Error('export failed');
  const wall = (Date.now() - t0) / 1000;
  record({ kind: 'compose', production: P.id, look, tier, wall_s: wall, out: rel(out) });
  console.log(`composed ${rel(out)} in ${wall.toFixed(1)} s`);
  return out;
}
