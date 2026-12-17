// The Fold Music page in a real browser: what it plays is what the engine mixes, and its controls do what they say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { buildEditor } from '../studio/music/editor/build.mjs';
let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { /* no playwright */ }

test('the editor plays, edits, compares, restores and reloads', { skip: !pw && 'playwright not installed' }, async () => {
  const url = pathToFileURL(await buildEditor()).href, b = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(), err = []; p.on('pageerror', e => err.push(String(e)));
    const said = t => p.waitForFunction(t => document.getElementById('say').textContent.includes(t), t, { timeout: 30000 });
    await p.goto(url); await said('Ready');
    // the page's own Web Audio graph against the engine's mixer, for the whole song, and with solo, mute and gain
    const diff = solo => p.evaluate(async solo => { const F = __foldMusic; F.solo(solo); const [L, R] = await F.offline(), [l, r] = F.session.mix(undefined, { solo }); let w = 0, e = 0; for (let i = 0; i < L.length; i++) { w = Math.max(w, Math.abs(L[i] - l[i]), Math.abs(R[i] - r[i])); e += L[i] ** 2; } F.solo([]); return [w, Math.sqrt(e / L.length)]; }, solo);
    const [w, full] = await diff([]); assert.ok(w < 2 / 32768, `live graph matches the mix (worst ${w})`); const [w2, one] = await diff(['bass']); assert.ok(w2 < 2 / 32768 && one < full * .9 && one > .01, 'solo');
    await p.click('[aria-label="Mute Lead"]'); await said('mute'); const [w3, less] = await diff([]); assert.ok(w3 < 2 / 32768 && less < full * .95, 'mute'); await p.click('#undo'); await said('Restore');
    // keyboard: up one step, then a refusal
    await p.click('[aria-label="Tenor, What we have: edit"]'); await p.focus('[data-n="have-2"]'); await p.keyboard.press('ArrowDown'); await said('C4 to B3'); await said('1 of 20 phrase renders made again');
    await p.focus('[data-n="have-2"]'); await p.keyboard.press('Shift+ArrowRight'); await said('Not changed');
    // drag a note up two steps
    const box = await p.locator('[data-n="have-5"]').boundingBox(); await p.mouse.move(box.x + 20, box.y + 8); await p.mouse.down(); await p.mouse.move(box.x + 20, box.y + 8 - 42, { steps: 4 }); await p.mouse.up(); await said('D4 to E4');
    // transport: time passes, switching version keeps the place
    await p.click('#play'); await p.waitForTimeout(900); const t1 = await p.evaluate(() => parseFloat(document.getElementById('head').style.left.slice(5))); await p.click('#hearA'); await said('Hearing the original'); await p.waitForTimeout(300);
    const t2 = await p.evaluate(() => parseFloat(document.getElementById('head').style.left.slice(5))); assert.ok(t1 > 0 && t2 > t1, `${t1} then ${t2}`); await p.click('#hearB'); await p.click('#play');
    // add a harmony, unfold a part, then leave and come back
    await p.click('#harm'); await said('Add part Harmony 1'); await p.selectOption('#selfie', 'bass'); await said('guesses until you check them');
    const before = await p.evaluate(() => [__foldMusic.session.pack.head, SP.contentId(__foldMusic.session.doc)]); await p.reload(); await said('Picked up where you left off'); assert.deepEqual(await p.evaluate(() => [__foldMusic.session.pack.head, SP.contentId(__foldMusic.session.doc)]), before);
    // out as a file and back in
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-x="light"]')]); const f = await dl.path(); const { copyFileSync } = await import('node:fs'); copyFileSync(f, f + '.zip');
    await p.setInputFiles('#open', f + '.zip'); await p.click('text=Open it'); await said('Ready'); assert.deepEqual(await p.evaluate(() => [__foldMusic.session.pack.head, SP.contentId(__foldMusic.session.doc)]), before);
    for (const width of [1280, 720, 360]) { await p.setViewportSize({ width, height: 800 }); await p.waitForTimeout(200); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `nothing is wider than ${width}`); }
    assert.deepEqual(err, []);
  } finally { await b.close(); }
});
