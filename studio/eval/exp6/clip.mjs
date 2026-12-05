// Window clips for human pairwise viewing (Experiment 6): the cached pre-palette frames of shots 8-13 of a variant,
// through the same pixel post step as studio/lib/render.mjs postProcess (palette from the look's slots, paletteuse,
// nearest-neighbour blow-up to the tier size), with the song's audio for the same span. Local file only; not published.
//   node clip.mjs <production-id> <out.mp4>
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { loadLook } from '../../lib/render.mjs';
const [pid, outMp4] = process.argv.slice(2); const STUDIO = path.resolve('../..'), FPS = 24;
const N = JSON.parse(fs.readFileSync('narrative.json', 'utf8')).window; const F0 = Math.round(N.from_s * FPS), F1 = Math.round(N.to_s * FPS);
const spec = JSON.parse(fs.readFileSync(path.join(STUDIO, 'out', pid, 'spec.json'), 'utf8'));
const cuts = [0, ...spec.cuts.map(c => Math.round(c * FPS)), spec.frames];
const K = {}; for (const l of fs.readFileSync(path.join(STUDIO, 'ledger.jsonl'), 'utf8').split('\n'))
  if (l.includes(`"production":"${pid}"`) && l.includes('"tier":"mv"')) { const d = JSON.parse(l); if (d.frames && d.size?.[0] === 320) K[d.shot] = d.key; }
const tmp = fs.mkdtempSync('/tmp/x6clip-');
for (let f = F0; f < F1; f++) { const s = cuts.findIndex(c => c > f); fs.copyFileSync(path.join(STUDIO, 'cache', 'renders', K[s], `frame_${String(f - cuts[s - 1]).padStart(4, '0')}.png`), path.join(tmp, `frame_${String(f - F0).padStart(4, '0')}.png`)); }
const look = loadLook('pixel'), post = look.post, cols = new Set(['0,0,0', '255,255,255']);
const srgb = c => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
for (const s of Object.values(look.palette)) for (const k of post.levels || [0.25, 0.5, 0.8, 1.15]) cols.add((s.emit ? s.emit_color || s.color : s.color).map(v => srgb(Math.min(1, v * k))).join(','));
const list = [...cols].slice(0, 256), raw = Buffer.alloc(16 * 16 * 3); list.forEach((c, i) => c.split(',').forEach((v, j) => { raw[i * 3 + j] = +v; }));
for (let i = list.length; i < 256; i++) raw.set(raw.subarray(0, 3), i * 3);
fs.writeFileSync(path.join(tmp, 'pal.rgb'), raw);
const run = a => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); };
run(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '16x16', '-i', path.join(tmp, 'pal.rgb'), path.join(tmp, 'palette.png')]);
run(['-framerate', String(FPS), '-i', path.join(tmp, 'frame_%04d.png'), '-i', path.join(tmp, 'palette.png'), '-ss', String(F0 / FPS), '-t', String((F1 - F0) / FPS), '-i', path.join(STUDIO, 'music', 'systematic-cinematic', 'song.mp3'),
  '-lavfi', `[0:v][1:v]paletteuse=dither=${post.dither || 'none'},scale=1280:720:flags=neighbor[v]`, '-map', '[v]', '-map', '2:a', '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', '8M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', outMp4]);
fs.rmSync(tmp, { recursive: true }); console.log('wrote', outMp4);
