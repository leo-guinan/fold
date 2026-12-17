// `studio.mjs music …`: the command line for songs kept as packs.
import fs from 'node:fs'; import path from 'node:path';
import { songpack as SP } from '../../dist/esm/index.js';
import { STUDIO, REPO } from '../lib/store.mjs';
import { openSong, packDir, pictureImpact, renderSong, reportText, saveSong, songs } from '../lib/music.mjs';

const rel = p => path.relative(REPO, p);
export async function music(rest, { opt, store }) {
  const [sub, id, a, b] = rest;
  switch (sub) {
    case undefined: case 'list':
      for (const s of songs()) { const S = await openSong(s), d = S.doc, c = SP.census(d); console.log(`${s}: “${d.title}”, ${d.composition.bpm} BPM, ${SP.songBeats(d) / d.composition.beatsPerBar} bars\n    parts: ${d.parts.map(p => `${p.id} (${d.instruments[p.instrument].name})`).join(', ')}\n    phrases: ${d.form.join(', ')}\n    notes: ${c.authored} authored, ${c.inferred} inferred, ${c.gaps} gaps; version ${S.pack.head} of ${S.pack.versions().length}`); }
      break;
    case 'build': { const S = await openSong(id); console.log(`${id}:`); await renderSong(S); console.log(`  → ${rel(await saveSong(S))}, song.map.json, mix.wav, stems/`); break; }
    case 'edit': {
      const S = await openSong(id); await renderSong(S, { quiet: true, why: 'before edit' });
      const r = S.edit(a, JSON.parse(b), { by: String(opt('by', 'cli')), at: new Date().toISOString() }), e = S.pack.world.log.find(r.event);
      if (!r.ok) { console.log(`refused: ${e.label}: ${r.reason}`); await saveSong(S); process.exitCode = 1; break; }
      console.log(`${r.event}  ${e.label}\n${reportText(r.report)}`); await renderSong(S, { why: 'edit' }); await saveSong(S); break;
    }
    case 'compare': { const S = await openSong(id); console.log(`${id}, ${a} to ${b}:\n${reportText(S.compare(a, b))}`); break; }
    case 'impact': {
      const S = await openSong(id), mod = await import(path.join(STUDIO, 'productions', a, 'production.mjs')), from = String(opt('from', 'base')), to = String(opt('to', S.pack.head));
      const R = await pictureImpact(song => mod.make({ store, song }), S, from, to), n = R.filter(s => s.changed);
      console.log(`${a}, song version ${from} to ${to}: ${n.length} of ${R.length} shots change`); for (const s of R) console.log(`  shot ${s.shot} ${s.name}: ${s.changed ? `changes (${s.frames} frames)` : 'the same picture'}`); break;
    }
    case 'export': { const S = await openSong(id); await renderSong(S, { version: 'base', quiet: true }); await renderSong(S, { quiet: true }); const out = String(opt('out', path.join(STUDIO, 'out', `${id}.fold.zip`))); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); const z = await SP.zip(await SP.packFiles(S, { at: new Date().toISOString() }), `${id}.fold`); fs.writeFileSync(out, z); console.log(`${out} (${(z.length / 1e6).toFixed(1)} MB)`); break; }
    case 'import': { const S = SP.openPack(await SP.unzip(new Uint8Array(fs.readFileSync(id)))), name = S.doc.id; if (!/^[a-z0-9][a-z0-9_-]*$/.test(name)) throw new Error(`"${name}" can't be used as a folder name`); if (fs.existsSync(packDir(name)) && !opt('replace')) throw new Error(`there is already a song ${name}; add --replace to put this one in its place`); console.log(`→ ${rel(await saveSong(S))}`); break; }
    case 'editor': { const { serve } = await import('../../tools/serve.mjs'), { buildEditor } = await import('../music/editor/build.mjs'); await buildEditor(); const { url } = await serve(REPO, +opt('port', 8781)); console.log(`${url}/studio/music/editor/dist/fold-music.html`); break; }
    default: throw new Error(`no music command "${sub}"`);
  }
}
