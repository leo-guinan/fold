// The 3D contract and the camera vocabulary: sampling is exact, specs validate, moves do what they say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World, sampleScene, channelAt, sliceScene, shotRanges, validateScene, cameraAt, checkShots, cutsOf, locate, MOVES } from '../dist/esm/index.js';

function scene() {
  const world = new World({
    initial: () => ({ box: { pos: [0, 0, 0], glow: 0 }, extra: false }),
    root: { id: 'r', parent: null, x: 0, y: 0, w: 1, h: 1, lw: 1, lh: 1 },
    ops: {
      MOVE: { apply: (S, e, p) => { S.box.pos = e.args.from.map((v, i) => v + (e.args.to[i] - v) * p); } },
      GLOW: { apply: (S, e, p) => { S.box.glow = p; } },
      ADD: { apply: (S) => { S.extra = true; } },
    },
  });
  world.emit({ t: 0.5, dur: 1, op: 'MOVE', frame: 'r', args: { from: [0, 0, 0], to: [2, 0, 0] } });
  world.emit({ t: 1, dur: 0.5, op: 'GLOW', frame: 'r', args: {} });
  world.emit({ t: 1.5, dur: 0, op: 'ADD', frame: 'r', args: {} });
  const shots = [
    { T0: 0, T1: 1, camera: { move: 'hold', subject: 'box', dist: 4 } },
    { T0: 1, T1: 2, camera: { move: 'dolly', subject: 'box', from: 5, to: 2 } },
  ];
  const lens = { name: 't', frame: ({ T, state }) => {
    const nodes = [{ id: 'box', asset: 'prop/box', pos: state.box.pos, ch: { glow: state.box.glow } }];
    if (state.extra) nodes.push({ id: 'late', asset: 'prop/box', pos: [1, 1, 0] });
    const F = { nodes, lights: [{ id: 'sun', kind: 'sun', pos: [0, 0, 5], color: [1, 1, 1], energy: 2 }], camera: null };
    F.camera = cameraAt(shots, T, F); return F;
  } };
  return { production: { world, stage: { w: 1, h: 1 }, duration: () => 2 }, lens, shots };
}

test('sampling reproduces the fold exactly, holding constants and keying only what changes', () => {
  const { production, lens, shots } = scene();
  const S = sampleScene(production, lens, { fps: 10, cuts: cutsOf(shots) });
  assert.equal(S.frames, 20); assert.deepEqual(S.cuts, [1]);
  assert.deepEqual(S.nodes.box.ch.rot, { c: [0, 0, 0] });
  for (let f = 0; f < 20; f++) {
    const st = production.world.stateAt(f / 10);
    assert.ok(Math.abs(channelAt(S.nodes.box.ch.pos, f)[0] - st.box.pos[0]) < 1e-4, `pos at frame ${f}`);
    assert.ok(Math.abs(channelAt(S.nodes.box.ch['ch.glow'], f)[0] - st.box.glow) < 1e-4, `glow at frame ${f}`);
  }
  // a node that appears part-way is present throughout, invisible until it exists
  assert.deepEqual([0, 14, 15, 19].map(f => channelAt(S.nodes.late.ch.visible, f)[0]), [0, 0, 1, 1]);
  assert.deepEqual(validateScene(S, new Set(['prop/box'])), []);
});

test('slicing a spec into shots keeps every value and renumbers frames', () => {
  const { production, lens, shots } = scene();
  const S = sampleScene(production, lens, { fps: 10, cuts: cutsOf(shots) });
  assert.deepEqual(shotRanges(S), [[0, 10], [10, 20]]);
  const B = sliceScene(S, 10, 20);
  assert.equal(B.frames, 10); assert.ok(Math.abs(B.start - 1) < 1e-9);
  for (let f = 0; f < 10; f++) assert.deepEqual(channelAt(B.camera.pos, f).map(v => +v.toFixed(3)), channelAt(S.camera.pos, f + 10).map(v => +v.toFixed(3)));
});

test('validation refuses what Blender should never see', () => {
  const { production, lens } = scene();
  const S = sampleScene(production, lens, { fps: 10 });
  assert.match(validateScene(S, new Set(['prop/other'])).join(), /no asset "prop\/box"/);
  const bad = structuredClone(S); bad.nodes.box.ch.pos = { c: [0, NaN, 0] };
  assert.match(validateScene(bad).join(), /non-finite/);
  const bad2 = structuredClone(S); bad2.nodes.box.asset = 'import os';
  assert.match(validateScene(bad2).join(), /not a kind\/id reference/);
  const bad3 = structuredClone(S); bad3.camera.lens = { c: [2] };
  assert.match(validateScene(bad3).join(), /lens outside/);
});

test('camera moves aim at their subject and do what their description says', () => {
  const F = { nodes: [{ id: 'a', asset: 'x/a', pos: [1, 2, 0] }, { id: 'b', asset: 'x/b', parent: 'a', pos: [0, 0, 1] }], lights: [], camera: null };
  assert.deepEqual(locate('b', F), [1, 2, 1]);
  assert.deepEqual(locate({ node: 'a', offset: [0, 0, 2] }, F), [1, 2, 2]);
  const dist = c => Math.hypot(c.pos[0] - 1, c.pos[1] - 2, c.pos[2] - 0);
  const dolly = [{ T0: 0, T1: 1, camera: { move: 'dolly', subject: 'a', from: 6, to: 2 } }];
  assert.ok(Math.abs(dist(cameraAt(dolly, 0, F)) - 6) < 1e-6 && Math.abs(dist(cameraAt(dolly, 1, F)) - 2) < 1e-6, 'dolly goes from 6 m to 2 m');
  const crane = [{ T0: 0, T1: 1, camera: { move: 'crane', subject: 'a', el0: 0, el1: 60 } }];
  assert.ok(cameraAt(crane, 1, F).pos[2] > cameraAt(crane, 0, F).pos[2] + 2, 'crane rises');
  for (const [name, m] of Object.entries(MOVES)) { assert.ok(m.does.length > 10, `${name} is described`); assert.ok(['still', 'slow', 'moving'].includes(m.energy)); }
  assert.match(checkShots([{ T0: 0, T1: 1, camera: { move: 'zoomzoom', subject: 'a' } }]).join(), /unknown move/);
  assert.match(checkShots([...dolly, { T0: 1.5, T1: 2, camera: { move: 'hold', subject: 'a' } }]).join(), /gap or overlap/);
  assert.match(checkShots(dolly, F).join() + checkShots([{ T0: 0, T1: 1, camera: { move: 'hold', subject: 'ghost' } }], F).join(), /not in the scene/);
});
