// The evaluator: checks a rendered run against what it was supposed to show, before anyone spends more
// compute on it. Cheap (reads 32×18 greyscale thumbnails of every frame) and specific: every check says
// what it measured. Writes eval.json next to the frames.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { cutsOnTheGrid, shotRanges, channelAt } from '../../dist/esm/index.js';
import { STUDIO, REPO } from './store.mjs';
import { record } from './ledger.mjs';

const TW = 32, TH = 18;
function thumbs(dir, n) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-start_number', '0', '-i', path.join(dir, 'frame_%04d.png'), '-vf', `scale=${TW}:${TH}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('could not read frames: ' + r.stderr);
  const b = r.stdout, out = []; for (let i = 0; i < n; i++) out.push(b.subarray(i * TW * TH, (i + 1) * TW * TH));
  return out;
}
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length / 255; };
const corr = (x, y) => { const mx = mean(x), my = mean(y); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; } return a / Math.sqrt(b * c || 1); };

export async function evaluate(P, { look, tier, dir }) {
  const t0 = Date.now();
  const run = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8'));
  const spec = JSON.parse(fs.readFileSync(path.join(STUDIO, 'out', P.id, 'spec.json'), 'utf8'));
  const checks = []; const C = (name, pass, detail) => checks.push({ name, pass: !!pass, detail });
  const files = fs.readdirSync(dir).filter(f => /^frame_\d{4}\.png$/.test(f));
  C('Every frame rendered', files.length === spec.frames, `${files.length} of ${spec.frames}`);
  const T = thumbs(dir, files.length);
  const lum = T.map(t => mean(Array.from(t)) / 255), con = T.map(t => sd(Array.from(t)) / 255);
  const blank = lum.map((l, i) => (l < 0.03 || l > 0.97 || con[i] < 0.02) ? i : -1).filter(i => i >= 0);
  C('No blank, black or blown-out frames', !blank.length, blank.length ? `${blank.length} frames, first ${blank[0]}` : `luma ${Math.min(...lum).toFixed(2)}–${Math.max(...lum).toFixed(2)}`);
  // cuts: on the music, and the only big jumps
  if (P.tempo) { const r = cutsOnTheGrid(spec.cuts, P.tempo, { unit: 'bar', tol: 1 / spec.fps }); C(r.name, r.pass, r.detail); }
  const ranges = shotRanges(spec), D = T.slice(1).map((t, i) => diff(T[i], t));
  const inShot = ranges.flatMap(([a, b]) => D.slice(a, b - 1)); const med = [...inShot].sort((a, b) => a - b)[Math.floor(inShot.length / 2)] || 0;
  const pops = []; ranges.forEach(([a, b]) => { for (let f = a; f < b - 1; f++) if (D[f] > Math.max(0.06, 8 * med)) pops.push(f + 1); });
  C('No pops inside a shot (big frame-to-frame jumps only at cuts)', !pops.length, pops.length ? `${pops.length} pops, first at frame ${pops[0]}` : `median in-shot change ${(med * 100).toFixed(2)}%`);
  const still = ranges.filter(([a, b]) => mean(D.slice(a, b - 1)) < 0.0004).map((_, i) => i + 1);
  C('Every shot moves', !still.length, still.length ? `static shots: ${still.join(', ')}` : `${ranges.length} shots`);
  // production-specific expectations (lighting change, audio sync)
  for (const x of P.expect || []) {
    if (x.kind === 'brighter' && run.shots?.[0]?.engine === 'WORKBENCH') { checks.push({ name: x.name, pass: true, skipped: true, detail: 'skipped: Workbench ignores scene lights (checked on lit tiers)' }); continue; }
    if (x.kind === 'brighter') {
      const a = mean(lum.slice(x.from[0], x.from[1])), b = mean(lum.slice(x.to[0], x.to[1]));
      C(x.name, b - a >= x.by, `mean luma ${a.toFixed(3)} → ${b.toFixed(3)} (needs +${x.by})`);
    }
    if (x.kind === 'pulse') {
      // the effect's glow (from the spec) should track the music signal, and the pixels should follow the glow
      const glow = Array.from({ length: spec.frames }, (_, f) => Object.entries(spec.nodes).filter(([id]) => id.startsWith(x.prefix)).reduce((s, [, n]) => s + channelAt(n.ch.visible, f)[0] * channelAt(n.ch['ch.' + x.channel], f)[0], 0));
      const [a, b] = x.frames; const sig = Array.from({ length: b - a }, (_, i) => P.production.signals.level(x.signal, (a + i) / spec.fps));
      const g = glow.slice(a, b); const cS = corr(g, sig);
      const hits = (P.tempo.song.onsets[x.signal] || []).filter(s => s * spec.fps >= a && s * spec.fps < b);
      const answered = hits.filter(s => { const f = Math.round(s * spec.fps); return Math.max(...glow.slice(f, f + 3)) > Math.max(0, ...glow.slice(Math.max(a, f - 3), f)) + 0.05; });
      C(x.name, answered.length === hits.length && cS > 0.2, `${answered.length}/${hits.length} ${x.signal} hits answered within 2 frames; glow–${x.signal} correlation ${cS.toFixed(2)}`);
    }
  }
  const res = { production: P.id, look, tier, at: new Date().toISOString(), pass: checks.every(c => c.pass), checks };
  fs.writeFileSync(path.join(dir, 'eval.json'), JSON.stringify(res, null, 1));
  record({ kind: 'evaluate', production: P.id, look, tier, wall_s: (Date.now() - t0) / 1000, pass: res.pass, failed: checks.filter(c => !c.pass).map(c => c.name) });
  for (const c of checks) console.log(`${c.skipped ? 'SKIP' : c.pass ? 'PASS' : 'FAIL'}  ${c.name} — ${c.detail}`);
  return checks;
}
