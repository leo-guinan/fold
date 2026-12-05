import { loadStore } from '/home/claude/fold/studio/lib/store.mjs';
const mod = await import('/home/claude/fold/studio/productions/systematic-cinematic/production.mjs');
const P = await mod.make({ store: loadStore() });
const sec = P.tempo.song.sections; const secOf = t => (sec.find(s => t + 0.3 >= s.start && t + 0.3 < s.end) || sec[0]).name;
const L = ['# SYSTEMATIC CINEMATIC (workshop cut): storyboard and shot list', '', 'Generated from the production (`studio/productions/systematic-cinematic/production.mjs`). Times are seconds of the song. Every cut is on a downbeat, snapped to the 24 fps frame grid.', '',
  '| # | Shot | Section | Time | Camera | What it shows | Cause shown | Expectation |', '|---|---|---|---|---|---|---|---|'];
P.shots.forEach((s, i) => { const e = s.epistemic || {}; const c = s.camera;
  L.push(`| ${i + 1} | ${s.name} | ${secOf(s.T0)} | ${s.T0.toFixed(2)}–${s.T1.toFixed(2)} | ${c.move}${c.lens ? ' ' + c.lens + 'mm' : ''} | ${(e.communicate || []).join('; ')} | ${(e.causes || []).join('; ') || '—'} | ${[...(e.expectations?.create || []).map(x => 'sets up: ' + x), ...(e.expectations?.resolve || []).map(x => 'pays off: ' + x)].join('; ') || '—'} |`); });
const ev = P.production.world.log.events.filter(e => e.cause && !['SET'].includes('x'));
L.push('', `Board: ${ev.length} timed events on the music (each with its musical cause), ${P.shots.length} shots, average shot ${(220 / P.shots.length).toFixed(1)} s.`);
console.log(L.join('\n'));
