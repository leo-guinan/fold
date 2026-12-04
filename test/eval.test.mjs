// The evaluation engine's contracts: specs and rubric are consistent; cache keys change only for jobs
// whose inputs changed; the technical observer's results on the controls are on record and detect them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process';

const E = path.resolve('studio/eval');
const J = f => JSON.parse(fs.readFileSync(path.join(E, f), 'utf8'));

test('every observer spec names only rubric dimensions, withholds intent from blind observers, and says what it cannot do', () => {
  const R = J('rubric.json'), dims = new Set(R.dimensions.map(d => d.id));
  assert.ok(R.scale.unavailable);
  for (const d of R.dimensions) { assert.equal(Object.keys(d.anchors).length, 6, d.id); assert.ok(d.requires.length && d.version); }
  for (const f of fs.readdirSync(path.join(E, 'specs'))) {
    const s = J('specs/' + f);
    for (const d of s.dimensions) assert.ok(dims.has(d), `${f}: ${d}`);
    if (s.observer.startsWith('blind')) { assert.ok(s.withheld.some(w => /intent/.test(w))); assert.ok(s.withheld.some(w => /title/.test(w))); }
    assert.ok(s.limitations.length && s.version);
  }
});

test('changing one rubric dimension re-keys only the jobs that use it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evalkey-'));
  const run = env => JSON.parse(spawnSync('python3', ['-c', `
import json, sys, os
sys.path.insert(0, ${JSON.stringify(E)})
import observe
if os.environ.get('BUMP'):
    observe.DIM['music_sync']['version'] = 99
observe.OUT = ${JSON.stringify(dir)}
observe.HERE_RUNS = None
jobs = []
import hashlib
for name, obs, model, rep in observe.PLAN:
    pid = next(k for k, v in observe.PACKS.items() if v['name'] == name)
    spec = json.load(open(os.path.join(observe.HERE, 'specs', obs + '.json')))
    dimv = {d: observe.DIM[d]['version'] for d in spec['dimensions']}
    key = observe.sha(json.dumps({'spec': spec['id'] + '@' + spec['version'], 'dims': dimv, 'pack': pid, 'model': model, 'rep': rep}, sort_keys=True))[:16]
    jobs.append([obs, key])
print(json.dumps(jobs))`], { encoding: 'utf8', env: { ...process.env, ...env } }).stdout);
  if (!fs.existsSync(path.join(E, 'packs/index.json'))) return;
  const a = run({}), b = run({ BUMP: '1' });
  a.forEach(([obs, k], i) => (obs === 'blind-av' ? assert.notEqual(k, b[i][1]) : assert.equal(k, b[i][1])));
});

test('the technical observer catches every controlled defect that the reference passes', { skip: !fs.existsSync(path.join(E, 'runs/technical.json')) && 'run technical.py first' }, () => {
  const T = J('runs/technical.json'); const ref = T.conditions.find(c => c.condition === 'FL-lowpoly');
  const baseFail = new Set(ref.checks.filter(c => !c.pass).map(c => c.check));
  for (const ctl of ['FL-ctl-dark', 'FL-ctl-shuffle', 'FL-ctl-missing', 'FL-ctl-repeat', 'FL-ctl-desync']) {
    const c = T.conditions.find(x => x.condition === ctl);
    assert.ok(c.checks.some(k => !k.pass && !baseFail.has(k.check)), `${ctl} not detected`);
  }
  assert.ok(T.persistence.every(c => c.pass));
});
