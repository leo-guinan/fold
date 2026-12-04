// The studio: assets, canon, productions, the song analyser and the Blender adapter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process';
import { checkShots, frameAt, sampleScene, cutsOf, validateScene, cutsOnTheGrid } from '../dist/esm/index.js';
import { loadStore, rendererHashes, REPO, STUDIO } from '../studio/lib/store.mjs';
import { canonState, readCanon, workshopWorld } from '../studio/worlds/workshop/world.mjs';

const store = loadStore();
const make = async id => (await import(`../studio/productions/${id}/production.mjs`)).make({ store });
const hasBlender = spawnSync(process.env.FOLD_BLENDER || 'blender', ['--version']).status === 0 && !process.env.FOLD_SKIP_BLENDER;

test('the asset store is consistent: ids, licences, builders, hashes', () => {
  assert.deepEqual(store.problems, []);
  for (const a of store.assets.values()) { assert.match(a.hash, /^[0-9a-f]{16}$/); assert.equal(a.provenance.license, 'CC0-1.0'); assert.equal(a.provenance.purchased, false); }
  const H = rendererHashes();
  for (const a of store.assets.values()) assert.ok(H.builders[a.builder], `${a.id}'s builder is hashed on its own`);
  // two assets with different builders have hashes that depend on different code
  assert.notEqual(H.builders.radio, H.builders.ornithopter);
});

test('the canon folds, persists across productions, and reproduces old productions exactly', () => {
  const canon = readCanon();
  assert.equal(canon.history[0].production, 'genesis');
  const S = canonState(store.assets, canon);
  for (const id of ['room', 'writing-desk', 'library', 'ledger', 'radio', 'bench', 'leonardo']) assert.ok(S.things[id], `${id} in the workshop`);
  const i = canon.history.findIndex(h => h.production === 'first-light');
  if (i > 0) {
    assert.ok(S.things.ledger.ch.tally > 0.5, 'First Light\'s count persists');
    assert.equal(workshopWorld(store.assets, { production: 'first-light' }).stateAt(0).things.ledger.ch.tally ?? 0, 0, 'First Light still starts from the canon before it');
  }
});

test('the workshop refuses what can\'t happen, and keeps the refusal', () => {
  const w = workshopWorld(store.assets);
  const a = w.emit({ t: 1, dur: 0, op: 'PLACE', actor: 'x', frame: 'workshop', args: { id: 'chair', asset: 'prop/writing-desk', pos: [-1.5, 1.2, 0] } });
  assert.equal(a.result, 'denied'); assert.match(a.reason, /already standing there/);
  const b = w.emit({ t: 1, dur: 0, op: 'BUILD', actor: 'x', frame: 'workshop', args: { id: 'tm', asset: 'prop/time-machine', pos: [0, 0, 0] } });
  assert.match(b.reason, /nobody has designed/);
  const c = w.emit({ t: 1, dur: 0, op: 'PLACE', actor: 'x', frame: 'workshop', args: { id: 'far', asset: 'prop/radio', pos: [40, 0, 0] } });
  assert.match(c.reason, /outside the workshop/);
});

for (const id of ['first-light', 'the-ornithopter']) {
  test(`${id}: every event is on the music, every cut on a downbeat, the spec is valid`, async () => {
    const P = await make(id);
    const ev = P.production.world.log.events;
    assert.equal(ev.filter(e => e.result === 'denied').length, 0);
    assert.ok(ev.filter(e => !e.args?.setup).every(e => e.cause), 'every non-setup event has a musical cause');
    assert.deepEqual(checkShots(P.shots, T => frameAt(P.production, P.lens, T)), []);
    const g = cutsOnTheGrid(cutsOf(P.shots), P.tempo, { unit: 'bar', tol: 1 / P.fps }); assert.ok(g.pass, g.detail);
    const S = sampleScene(P.production, P.lens, { fps: P.fps, cuts: cutsOf(P.shots) });
    assert.deepEqual(validateScene(S, new Set(store.assets.keys())), []);
    const d = P.production.duration(); assert.ok(d >= 15 && d <= 30, `${d} s is within 15–30 s`);
  });
}

test('the song analyser finds tempo, beats and downbeat from audio alone (graded against ground truth)', { skip: !fs.existsSync(path.join(STUDIO, 'music/first-light/mix.wav')) && 'run studio/music/synth.py first' }, () => {
  for (const [id, sec] of [['first-light', 'dawn:2,signal:4,broadcast:2'], ['the-ornithopter', 'night:3,build:6,flight:3']]) {
    const out = path.join(os.tmpdir(), `${id}.map.json`), dir = path.join(STUDIO, 'music', id);
    const r = spawnSync('python3', [path.join(REPO, 'tools/songmap.py'), path.join(dir, 'mix.wav'), '--out', out, '--stems', path.join(dir, 'stems'), '--sections', sec], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const m = JSON.parse(fs.readFileSync(out, 'utf8')), t = JSON.parse(fs.readFileSync(path.join(dir, 'truth.json'), 'utf8'));
    assert.ok(Math.abs(m.tempo.bpm - t.bpm) < 0.5, `${id} tempo ${m.tempo.bpm}`);
    assert.ok(Math.abs(m.tempo.first_downbeat - t.first_downbeat) < 0.03, `${id} downbeat ${m.tempo.first_downbeat} vs ${t.first_downbeat}`);
    const worst = Math.max(...t.beats.map(b => Math.min(...m.beats.map(x => Math.abs(b - x)))));
    assert.ok(worst < 0.025, `${id} worst beat error ${(worst * 1000).toFixed(1)} ms`);
  }
});

test('Blender renders a validated spec headlessly, and refuses an invalid one visibly', { skip: !hasBlender && 'Blender not installed' }, async () => {
  const P = await make('first-light');
  const S = sampleScene(P.production, P.lens, { fps: 24, start: 16, end: 16 + 2 / 24 });
  const used = [...new Set(Object.values(S.nodes).map(n => n.asset))];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fold-bl-'));
  const W = (n, v) => { const p = path.join(dir, n); fs.writeFileSync(p, JSON.stringify(v)); return p; };
  const args = spec => ['-b', '--factory-startup', '--python-exit-code', '3', '-P', path.join(REPO, 'tools/blender/fold_blender.py'), '--',
    '--spec', W('spec.json', spec), '--assets', W('assets.json', Object.fromEntries(used.map(id => [id, store.assets.get(id)]))),
    '--look', path.join(STUDIO, 'looks/lowpoly.json'), '--tier', W('tier.json', { engine: 'WORKBENCH', w: 160, h: 90 }), '--out', path.join(dir, 'out')];
  const r = spawnSync(process.env.FOLD_BLENDER || 'blender', args(S), { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr.slice(-1500));
  const rc = JSON.parse(fs.readFileSync(path.join(dir, 'out/receipt.json'), 'utf8'));
  assert.deepEqual(rc.frames, [0, 2]); assert.ok(fs.existsSync(path.join(dir, 'out/frame_0001.png')));
  assert.ok(rc.triangles > 1000 && rc.cpu_seconds > 0);
  const bad = structuredClone(S); bad.nodes.radio.ch['ch.volume'] = { c: [1] };
  const r2 = spawnSync(process.env.FOLD_BLENDER || 'blender', args(bad), { encoding: 'utf8' });
  assert.equal(r2.status, 2); assert.match(r2.stderr, /has no channel 'volume'/);
});
