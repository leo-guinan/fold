/** Instruments for `foldSynth`: settings, not recordings. All original and CC0, so a pack that uses them can
 * be given away whole. Each says what it can do; none of them can sing words. */

import type { Instrument } from './schema.js';

const rights = { license: 'CC0-1.0', source: 'fold-synth settings written for this repository; no samples, no recorded performer', redistributable: true };
const I = (id: string, name: string, range: [number, number], params: Record<string, any>, vowels = false): Instrument => ({ id, name, renderer: 'fold-synth', params, capabilities: { kind: 'pitched', vowels, words: false, range }, rights });
export const PIECES: Record<string, string> = { 36: 'kick', 39: 'snap', 54: 'jingle' };

export const INSTRUMENTS: Record<string, Instrument> = Object.fromEntries([
  I('choir-high', 'High choir tone', [55, 84], { engine: 'voice', tilt: .9, attack: .05, release: .09, detune: [-5, 0, 6], vibrato: 16, vibratoRate: 5.4, breath: .05, glide: .07, level: .95, room: .34 }, true),
  I('choir-mid', 'Middle choir tone', [48, 79], { engine: 'voice', tilt: 1, attack: .06, release: .09, detune: [-7, 0, 7], vibrato: 11, vibratoRate: 5, breath: .06, level: .85, room: .34 }, true),
  I('choir-low', 'Low choir tone', [36, 64], { engine: 'voice', tilt: .95, attack: .03, release: .07, detune: [-3, 3], vibrato: 5, vibratoRate: 4.8, breath: .03, glide: .06, level: 1, room: .2 }, true),
  I('cello', 'Bowed string', [36, 79], { engine: 'voice', partials: [1, .62, .5, .34, .3, .2, .17, .13, .1, .08, .07, .05, .04, .03], attack: .07, release: .1, detune: [-2, 2], vibrato: 20, vibratoRate: 5.6, breath: .04, glide: .05, level: .9, room: .3 }),
  I('reed-organ', 'Reed organ', [36, 88], { engine: 'voice', partials: [1, .5, .7, .2, .4, .1, .22, .05, .12], attack: .03, release: .05, detune: [-6, 6], level: .75, room: .25 }),
  I('glass-bells', 'Glass bells', [52, 96], { engine: 'bell', ring: .9, level: .8, room: .35 }),
  I('harp', 'Plucked string', [28, 91], { engine: 'pluck', bright: .5, damp: .9965, level: 1, room: .25 }),
  { id: 'workshop-kit', name: 'Workshop kit', renderer: 'fold-synth', params: { engine: 'kit', level: .9, room: .12 }, capabilities: { kind: 'kit' as const, vowels: false, words: false, range: [36, 54] as [number, number], pieces: PIECES }, rights },
].map(i => [i.id, i]));
