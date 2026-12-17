// Songs the studio makes itself: packs on disk, and what they hand to the picture.
//
//   studio/music/<id>/score.mjs        optional: a song written as code; `build` turns it into a pack once
//   studio/music/<id>/<id>.fold/       the pack (committed, without its audio: the receipts say how to remake it)
//   studio/music/<id>/song.map.json    what productions read, taken from the score, not from listening
//   studio/music/<id>/mix.wav, stems/  audio for composition (not committed; reproducible)
//
// Phrase renders live in studio/cache/music under their content id, like the picture's shots, so a song edit
// costs only the phrases it reaches, in this run or any later one.
import fs from 'node:fs'; import path from 'node:path';
import { songpack as SP, sampleScene, shotRanges, sliceScene, cutsOf } from '../../dist/esm/index.js';
import { STUDIO, REPO, canonical, sha } from './store.mjs';
import { record } from './ledger.mjs';

const CACHE = path.join(STUDIO, 'cache/music');
export const songDir = id => path.join(STUDIO, 'music', id);
export const packDir = id => path.join(songDir(id), `${id}.fold`);
export const songs = () => fs.readdirSync(path.join(STUDIO, 'music')).filter(id => fs.existsSync(packDir(id)));

const readTree = (dir, base = dir, out = {}) => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, f.name); if (f.isDirectory()) readTree(p, base, out); else out[path.relative(base, p).split(path.sep).join('/')] = new Uint8Array(fs.readFileSync(p)); } return out; };
/** Open a song's pack; or, if it has only a score, start the pack from it. */
export async function openSong(id, renderers) {
  if (fs.existsSync(path.join(packDir(id), 'manifest.json'))) return SP.openPack(readTree(packDir(id)), renderers);
  const score = path.join(songDir(id), 'score.mjs'); if (!fs.existsSync(score)) throw new Error(`no song ${id} (looked for ${path.relative(REPO, packDir(id))} and score.mjs)`);
  return new SP.Session(new SP.SongPack((await import(score)).compose(), 'fold-studio'), renderers);
}
/** Render what a version needs, taking phrases already made from the disk cache and keeping new ones there. */
export async function renderSong(S, { version, quiet = false, why = 'build' } = {}) {
  fs.mkdirSync(CACHE, { recursive: true }); let disk = 0; const V = version ?? S.pack.head;
  for (const r of S.planOf(V).renders) { const f = path.join(CACHE, r.key + '.pcm'); if (r.key !== 'silence' && !S.cache.has(r.key) && fs.existsSync(f)) { const b = fs.readFileSync(f); S.cache.set(r.key, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))); disk++; } }
  const n0 = S.made.length, st = await S.render(V), fresh = S.made.slice(n0);
  for (const m of fresh) { const x = S.cache.get(m.key), f = path.join(CACHE, m.key + '.pcm'); fs.writeFileSync(f + '.tmp', Buffer.from(x.buffer, x.byteOffset, x.byteLength)); fs.renameSync(f + '.tmp', f); }
  record({ kind: 'music', production: `song:${S.doc.id}`, why, version: V, phrases_rendered: st.rendered, phrases_reused: st.reused, audio_s: +st.audioSeconds.toFixed(2), wall_s: +(st.ms / 1000).toFixed(3) });
  if (!quiet) console.log(`  ${st.rendered} phrase renders made (${st.audioSeconds.toFixed(1)} s of part audio in ${(st.ms / 1000).toFixed(2)} s), ${st.reused} reused${disk ? ` (${disk} from the studio's cache)` : ''}`);
  return st;
}
/** Write the pack and everything the picture needs. */
export async function saveSong(S, { id = S.doc.id } = {}) {
  await renderSong(S, { version: 'base', quiet: true, why: 'reference' }); await renderSong(S, { quiet: true, why: 'save' });
  const dir = packDir(id), tmp = dir + '.tmp'; fs.rmSync(tmp, { recursive: true, force: true });
  for (const [f, b] of Object.entries(await SP.packFiles(S, { audio: false }))) { const p = path.join(tmp, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); }
  SP.openPack(readTree(tmp)); // never replace a good pack with one that doesn't open
  fs.rmSync(dir, { recursive: true, force: true }); fs.renameSync(tmp, dir);
  fs.writeFileSync(path.join(songDir(id), 'song.map.json'), JSON.stringify(S.songMap()));
  fs.writeFileSync(path.join(songDir(id), 'mix.wav'), SP.wav(S.mix())); fs.mkdirSync(path.join(songDir(id), 'stems'), { recursive: true });
  for (const f of fs.readdirSync(path.join(songDir(id), 'stems'))) fs.rmSync(path.join(songDir(id), 'stems', f));
  for (const p of S.doc.parts) fs.writeFileSync(path.join(songDir(id), 'stems', p.id + '.wav'), SP.wav([S.stem(p.id)]));
  return dir;
}
/** An edit's reach, for reading in a terminal. */
export function reportText(r) {
  const x = r.renders, hit = r.nodes.filter(n => n.kind !== 'mix' && n.fate !== 'reused');
  return [`  phrase renders: ${x.reused} reused, ${x.rerender} to render${x.fromCache ? `, ${x.fromCache} already made earlier` : ''} (of ${x.total}); ${r.seconds.rerender.toFixed(1)} of ${r.seconds.total.toFixed(1)} s of part audio`,
    ...hit.map(n => `  ${n.fate === 'removed' ? '−' : '↻'} ${n.id}: ${n.why.join('; ')}${n.kind === 'render' && n.cached && n.fate !== 'removed' ? ' (already made)' : ''}`), `  mix: ${r.nodes.find(n => n.kind === 'mix').why.join('; ') || 'unchanged'}`].join('\n');
}
/** Which shots of a production look different between two versions of its song. `make` builds the production
 * from a song map. A shot is compared by what Blender would be given for it, the same thing its cache key covers. */
export async function pictureImpact(make, S, from, to) {
  const keys = async v => { await renderSong(S, { version: v, quiet: true, why: 'picture impact' }); const P = await make(S.songMap(v)), spec = sampleScene(P.production, P.lens, { fps: P.fps, cuts: cutsOf(P.shots) }); return { P, k: shotRanges(spec).map(([a, b]) => { const { meta, ...px } = sliceScene(spec, a, b); return { key: sha(canonical(px), 20), frames: b - a }; }) }; };
  const a = await keys(from), b = await keys(to);
  return b.k.map((s, i) => ({ shot: i + 1, name: b.P.shots[i].name, frames: s.frames, changed: a.k[i]?.key !== s.key }));
}
