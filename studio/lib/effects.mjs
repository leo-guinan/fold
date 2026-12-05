// Procedural effects: things that pulse with the music rather than happen. They read the song's signals
// and onsets at time t and add effect nodes to a posed frame; they never write to the log, so the event
// audit ("no motion without a cause") stays about what happens, and the effects are about how it feels.
import { locate } from '../../dist/esm/index.js';

/** Broadcast rings: on each kick after `from`, a ring leaves the anchor, rises and widens, glowing out.
 * Uses `pool` ring nodes round-robin (so the scene has a fixed node count). `gate(state)` turns it off. */
export function broadcastRings({ song, signals, from = 0, anchor, gate = () => true, channel = 'kick', pool = 4, life = 1.4, rise = 0.9, grow = 5, birth = 0.4, offset = 0 }) {
  const hits = (song.onsets?.[channel] || []).map(s => s - offset).filter(t => t >= from - 1e-6);
  return (T, t, F, S) => {
    const at = locate(anchor, F), on = gate(S);
    for (let k = 0; k < pool; k++) {
      // the most recent hit assigned to slot k
      let hit = -1; for (let i = k; i < hits.length; i += pool) if (hits[i] <= t) hit = i;
      const age = hit >= 0 ? t - hits[hit] : Infinity;
      const live = on && age < life;
      const u = live ? age / life : 1;
      const level = hit >= 0 ? signals.level(channel, hits[hit] + 0.02) : 0;
      F.nodes.push({ id: `ring${k}`, asset: 'vfx/ring', pos: [at[0], at[1], at[2] + rise * u], rot: [0, 0, 0], scale: birth + grow * u, visible: live,
        ch: { glow: live ? (1 - u) * (1 - u) * (0.4 + 0.6 * level) : 0 } });
    }
  };
}
