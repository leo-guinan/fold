// The editor for a whole recorded song, one section at a time, so a browser never holds more than about half a
// minute of each part.   node studio/music/editor/sections.mjs <song dir> <out dir>
//   <song dir>/doc.json        the song pack document (recorded parts)
//   <song dir>/sections.json   [{ id, section, name, beat, bars }] for every phrase
//   <song dir>/parts/<id>.wav  48 kHz stems
// Writes index.html, songs.json, one clipped pack per section and listening copies (MP3) of the parts heard in it.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { songpack as SP } from '../../../dist/esm/index.js'; import { buildEditor } from './build.mjs';
const [dir, out] = process.argv.slice(2), J = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), doc = J('doc.json'), PH = J('sections.json'), b = 60 / doc.composition.bpm, SR = SP.SAMPLE_RATE, PICKUP = 2;
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'audio'), { recursive: true }); fs.copyFileSync(await buildEditor(), path.join(out, 'index.html'));
const ff = a => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); return r; };
const peak = (f, t0, d) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-ss', String(t0), '-t', String(d), '-i', f, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }); return +/max_volume: (-?[\d.]+)/.exec(r.stderr)[1]; };
const list = []; for (const id of [...new Set(PH.map(p => p.section))]) {
  const ph = PH.filter(p => p.section === id), T = doc.recordings[Object.keys(doc.recordings)[0]].lead, a = T + ph[0].beat * b, z = T + (ph.at(-1).beat + ph.at(-1).bars * doc.composition.beatsPerBar) * b, t0 = Math.max(0, a - PICKUP * b - .1), d = z - t0 + .1;
  let c = SP.clip(doc, ph.map(p => p.id), { id: `${doc.id}-${id}`, title: `${doc.title}: ${ph[0].name}` }); c.composition.lead = Math.round(Math.min(a, PICKUP * b) * 1e6) / 1e6; const audio = {};
  for (const p of doc.parts) { // a part that isn't heard in a section isn't in it; the pickup before it doesn't count
    const f = path.join(dir, 'parts', p.id + '.wav'); if (peak(f, a, z - a - .3) < -38) { c = SP.without(c, p.id); delete c.recordings[p.id]; delete c.instruments['rec-' + p.id]; continue; }
    audio[p.id] = `audio/${id}-${p.id}.mp3`; ff(['-i', f, '-af', `atrim=start_sample=${Math.round(t0 * SR)}:end_sample=${Math.round((t0 + d) * SR)},asetpts=PTS-STARTPTS`, '-c:a', 'libmp3lame', '-b:a', '160k', path.join(out, audio[p.id])]);
  }
  const bad = SP.validate(c); if (bad.length) throw new Error(bad.join('\n')); fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify(c)); list.push({ id: `${doc.id}-${id}`, name: ph[0].name, doc: `${id}.json`, from: Math.round(t0 * SR), audio });
}
(list.find(x => /chorus/i.test(x.name)) ?? list[0]).first = true; fs.writeFileSync(path.join(out, 'songs.json'), JSON.stringify(list)); console.log(list.map(x => `${x.name}: ${Object.keys(x.audio).join(', ')}`).join('\n'));
