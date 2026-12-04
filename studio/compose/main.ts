/** Composition page: a Blender-rendered plate, fold's own typography on top, the song underneath.
 *   index.html?run=<dir with run.json + frames + overlay.json>&song=<wav>
 * One timeline, one export (tools/export.mjs), one soundtrack, through the engine's Player and hooks. */
import { ImagePlate, Player, SongSound, World, exposeHooks, fullStage, plateStyle, smooth, type Style } from '../../src/index.js';

const q = new URLSearchParams(location.search);
const run = q.get('run')!, songUrl = q.get('song');
const exporting = q.has('export'); if (exporting) document.body.classList.add('export');
const R = await (await fetch(`/${run}/run.json`)).json();
const O = await (await fetch(`/${run}/overlay.json`)).json();
const STAGE = { w: 1280, h: 720 };
const pad = (i: number) => String(i).padStart(4, '0');
const plate = new ImagePlate({ url: i => `/${run}/frame_${pad(i)}.png`, frames: R.frames, fps: R.fps });

const fade = (t: number, a: number, b: number, k = .5) => Math.min(smooth(a, a + k, t), 1 - smooth(b - k, b, t));
const SERIF = '"Georgia", "Times New Roman", serif';

/** Titles, section captions, end card: drawn natively by fold, over the plate. */
const type: Style<any> = {
  name: 'studio-type',
  draw(ctx, view) {
    const T = view.T, { w, h } = view.stage;
    const card = (c: any, big: number) => {
      const a = fade(T, c.from, c.to); if (a <= 0) return;
      ctx.globalAlpha = a * .55; ctx.fillStyle = '#000'; ctx.fillRect(0, h * .36, w, h * .28);
      ctx.globalAlpha = a; ctx.fillStyle = '#f4e6c8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `600 ${big}px ${SERIF}`; (ctx as any).letterSpacing = '8px'; ctx.fillText(c.text, w / 2, h * (c.sub ? .47 : .5));
      if (c.sub) { ctx.font = `italic 30px ${SERIF}`; (ctx as any).letterSpacing = '1px'; ctx.fillText(c.sub, w / 2, h * .56); }
      ctx.globalAlpha = 1;
    };
    if (O.title) card(O.title, 64);
    if (O.end) card(O.end, 72);
    // section caption, lower left, for the length of each section
    for (const s of O.sections || []) {
      const a = fade(T, s.start + .3, Math.min(s.start + 3.2, s.end)); if (a <= 0) continue;
      ctx.globalAlpha = a; ctx.fillStyle = '#f4e6c8'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.font = `italic 24px ${SERIF}`; (ctx as any).letterSpacing = '2px'; ctx.fillText(s.label, 48, h - 48);
      ctx.fillRect(48, h - 40, 60 * a, 2); ctx.globalAlpha = 1;
    }
    // station bug
    ctx.globalAlpha = .75; ctx.fillStyle = '#f4e6c8'; ctx.font = `600 16px ${SERIF}`; (ctx as any).letterSpacing = '4px';
    ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText(O.bug || 'FUTURE RADIO', w - 40, 34); ctx.globalAlpha = 1;
  },
};

const world = new World<any>({ initial: () => ({}), root: { id: 'stage', parent: null, x: 0, y: 0, w: STAGE.w, h: STAGE.h, lw: STAGE.w, lh: STAGE.h } });
const duration = R.frames / R.fps;
const production = {
  world, stage: STAGE, duration: () => duration,
  sound: songUrl ? new SongSound('/' + songUrl, { duration, fadeOut: .6 }) : undefined,
  layouts: [fullStage('16x9', STAGE, { w: 1280, h: 720 })],
};
const canvas = document.querySelector('canvas')!;
const scrub = document.querySelector<HTMLInputElement>('#scrub')!, time = document.querySelector('#time')!, play = document.querySelector<HTMLButtonElement>('#play')!;
const player = new Player({ canvas, production, style: plateStyle(plate, [type]), scale: exporting ? devicePixelRatio : Math.max(1, devicePixelRatio),
  onFrame: v => { scrub.value = String(v.T); time.textContent = `${v.T.toFixed(1)} / ${duration.toFixed(1)} s`; } });
scrub.max = String(duration); scrub.oninput = () => player.seek(+scrub.value);
play.onclick = async () => { if (player.playing) player.pause(); else await player.play(); play.textContent = player.playing ? 'Pause' : 'Play'; };
await player.setup(); player.seek(0); player.draw();
exposeHooks(player.hooks({ run: R }));
if (!exporting) player.start();
