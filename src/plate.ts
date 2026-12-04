/** Plates: frames rendered elsewhere (Blender, a camera, a generator), composed inside a fold production.
 *
 * A plate is a numbered image sequence on output time. plateStyle draws the plate for output time T as the
 * bottom layer, then any number of native styles on top (titles, captions, meters, the 2D cast), so a
 * Blender-rendered set and fold's own drawing share one timeline, one export and one soundtrack. */

import type { Production, Style, Surface, View } from './render.js';

export interface PlateOptions {
  /** URL of frame i (0-based). */
  url(i: number): string;
  frames: number;
  fps: number;
  /** Output time of frame 0. */
  start?: number;
}

export class ImagePlate {
  readonly images: (HTMLImageElement | undefined)[] = [];
  constructor(readonly opts: PlateOptions) {}
  /** Load every frame (export needs them all decoded before seeking). */
  async load(): Promise<void> {
    await Promise.all(Array.from({ length: this.opts.frames }, (_, i) => new Promise<void>((res, rej) => {
      const im = new Image(); im.onload = () => { this.images[i] = im; res(); };
      im.onerror = () => rej(new Error(`plate frame ${i} failed to load: ${this.opts.url(i)}`)); im.src = this.opts.url(i);
    })));
  }
  /** Frame index at output time T (held at the ends). */
  index(T: number): number { return Math.max(0, Math.min(this.opts.frames - 1, Math.floor((T - (this.opts.start ?? 0)) * this.opts.fps + 1e-6))); }
  draw(ctx: Surface, T: number, w: number, h: number): void {
    const im = this.images[this.index(T)]; if (im) ctx.drawImage(im, 0, 0, w, h);
  }
}

/** A style that draws the plate, then the overlays, each in stage units. */
export function plateStyle<S>(plate: ImagePlate, overlays: Style<S, any>[] = [], name = 'plate'): Style<S, any> {
  return {
    name,
    async setup(surface: Surface, p: Production<S, any>) { await plate.load(); for (const o of overlays) await o.setup?.(surface, p); },
    draw(ctx: Surface, view: View<S>, p: Production<S, any>) {
      ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0);
      plate.draw(ctx, view.T, view.stage.w, view.stage.h);
      for (const o of overlays) { ctx.save(); o.draw(ctx, view, p); ctx.restore(); }
    },
  };
}
