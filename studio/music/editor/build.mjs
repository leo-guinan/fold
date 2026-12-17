// The editor as one page that needs nothing else: the engine, the app and the song pack it opens with.
//   node studio/music/editor/build.mjs [song]      → studio/music/editor/dist/fold-music.html
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../../..');
export async function buildEditor(song = 'more-than-enough') {
  const out = path.join(HERE, 'dist'); fs.mkdirSync(out, { recursive: true });
  const r = await build({ entryPoints: [path.join(REPO, 'src/songpack/index.ts')], bundle: true, format: 'iife', globalName: 'SP', target: 'es2022', write: false, legalComments: 'none' });
  const h = JSON.parse(fs.readFileSync(path.join(REPO, 'studio/music', song, `${song}.fold/history/revisions.json`), 'utf8'));
  const js = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--'), fill = { ENGINE: js(r.outputFiles[0].text), PACK: JSON.stringify({ original: h.original, by: h.by, edits: h.edits }).replace(/</g, '\\u003c'), APP: js(fs.readFileSync(path.join(HERE, 'app.js'), 'utf8')) };
  const page = fs.readFileSync(path.join(HERE, 'index.html'), 'utf8').replace(/\/\*\{\{(\w+)\}\}\*\//g, (_, k) => fill[k]);
  const file = path.join(out, 'fold-music.html'); fs.writeFileSync(file, page); return file;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(path.relative(REPO, await buildEditor(process.argv[2])));
