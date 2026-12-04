// The studio's asset store: versioned, content-hashed assets with stable ids and explicit dependencies.
//
// An asset is a JSON file at studio/assets/<kind>/<name>.json whose id is "<kind>/<name>". It names the
// builder that makes it (tools/blender/builders.py), its params, the channels it exposes, anchor points a
// camera or another asset can aim at, the looks it has been checked in, and where it came from.
// The hash covers the asset's own definition, its dependencies' hashes and the builder code, so anything a
// render depends on changes the hash, and nothing else does.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';

export const STUDIO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const REPO = path.resolve(STUDIO, '..');
export const sha = (s, n = 16) => crypto.createHash('sha256').update(s).digest('hex').slice(0, n);
export const canonical = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x));

const REQUIRED = ['id', 'version', 'builder', 'describe', 'params', 'size', 'channels', 'deps', 'provenance'];

/** Hashes of the renderer code, split so that invalidation follows real dependencies:
 *  - `renderer`: the Blender adapter plus the shared builder kit (everything before the first @builder);
 *    a change here can change any picture, so it is part of every shot's key.
 *  - `builders[name]`: one builder function's source; part of only the assets built by it.
 * So writing a new builder, or fixing one, re-renders only the shots that use assets built by it. */
export function rendererHashes() {
  const src = fs.readFileSync(path.join(REPO, 'tools/blender/builders.py'), 'utf8');
  const parts = src.split(/^(?=@builder\()/m); const head = parts.shift();
  const builders = {};
  for (const p of parts) { const m = /^@builder\('([\w-]+)'\)/.exec(p); if (m) builders[m[1]] = sha(p.trimEnd()); }
  return { renderer: sha(fs.readFileSync(path.join(REPO, 'tools/blender/fold_blender.py'), 'utf8') + head), builders };
}

export function loadStore(root = path.join(STUDIO, 'assets')) {
  const assets = new Map(), problems = [];
  for (const kind of fs.readdirSync(root)) {
    const dir = path.join(root, kind); if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
      const a = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      const missing = REQUIRED.filter(k => a[k] === undefined);
      if (missing.length) problems.push(`${kind}/${f}: missing ${missing.join(', ')}`);
      if (a.id !== `${kind}/${f.replace(/\.json$/, '')}`) problems.push(`${kind}/${f}: id "${a.id}" doesn't match its path`);
      if (!a.provenance?.license) problems.push(`${a.id}: no license recorded`);
      assets.set(a.id, { ...a, file: path.relative(REPO, path.join(dir, f)) });
    }
  }
  const RH = rendererHashes(), rh = RH.renderer; const done = new Map();
  const hashOf = (id, stack = []) => {
    if (done.has(id)) return done.get(id);
    if (stack.includes(id)) { problems.push(`dependency cycle: ${[...stack, id].join(' → ')}`); return 'cycle'; }
    const a = assets.get(id); if (!a) { problems.push(`unknown dependency ${id}`); return 'missing'; }
    const { file, ...def } = a;
    if (!RH.builders[a.builder]) problems.push(`${id}: builder '${a.builder}' not found in tools/blender/builders.py`);
    const h = sha(canonical(def) + (RH.builders[a.builder] || '') + a.deps.map(d => hashOf(d, [...stack, id])).join(''));
    done.set(id, h); return h;
  };
  for (const id of assets.keys()) assets.get(id).hash = hashOf(id);
  return { assets, problems, rendererHash: rh };
}

/** The assets a set of ids needs, dependencies included, as the plain map the Blender adapter reads. */
export function resolve(store, ids) {
  const out = {}; const visit = id => { if (out[id]) return; const a = store.assets.get(id); if (!a) throw new Error(`no asset ${id}`); out[id] = a; a.deps.forEach(visit); };
  [...ids].forEach(visit); return out;
}

/** A readable catalogue: what exists and how to use it. */
export function catalogue(store) {
  return [...store.assets.values()].sort((a, b) => a.id.localeCompare(b.id)).map(a => ({
    id: a.id, version: a.version, hash: a.hash, describe: a.describe, channels: a.channels, anchors: a.anchors || {}, size: a.size, looks: a.looks || [], license: a.provenance.license,
  }));
}
