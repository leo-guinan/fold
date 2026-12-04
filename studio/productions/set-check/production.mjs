// Set check: the workshop as the canon leaves it, from four angles, one second each. No story, no music.
// Used to look at the set (and at any newly committed object) before animating it.
import { workshopWorld, workshopLens } from '../../worlds/workshop/world.mjs';

export async function make({ store }) {
  const world = workshopWorld(store.assets);
  // daylight for looking: these events are this production's own and are not persistent
  world.emit({ t: 0, dur: 0, op: 'LIGHT', actor: 'gaffer', frame: 'workshop', args: { id: 'sun', energy: 3.5 } });
  world.emit({ t: 0, dur: 0, op: 'SKY', actor: 'gaffer', frame: 'workshop', args: { color: [0.55, 0.65, 0.85], strength: 1.0 } });
  world.emit({ t: 0, dur: 0, op: 'LIGHT', actor: 'gaffer', frame: 'workshop', args: { id: 'fill', energy: 400 } });
  world.emit({ t: 0, dur: 0, op: 'SET', actor: 'gaffer', target: 'room', frame: 'workshop', args: { ch: { daylight: 1 } } });
  const shots = [
    { T0: 0, T1: 1, name: 'wide', camera: { move: 'establish', subject: [0, 0.6, 1.0], dist: 8.5, az: -20, drift: 0, el: 22, lens: 22 } },
    { T0: 1, T1: 2, name: 'desk', camera: { move: 'hold', subject: 'writing-desk', dist: 3.2, az: -35, el: 25, lens: 30 } },
    { T0: 2, T1: 3, name: 'radio', camera: { move: 'hold', subject: { node: 'radio', offset: [0, 0, 1.2] }, dist: 3.4, az: 12, el: 12, lens: 30 } },
    { T0: 3, T1: 4, name: 'bench', camera: { move: 'hold', subject: { node: 'bench', offset: [0, 0, 1] }, dist: 3.4, az: -20, el: 25, lens: 30 } },
  ];
  const production = { world, stage: { w: 1280, h: 720 }, duration: () => 4 };
  return { id: 'set-check', title: 'Set check', fps: 1, production, lens: workshopLens({ shots }), shots };
}
