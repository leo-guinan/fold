// Experiment 6 variant B (staged transient). See ../sc-persist/variants.mjs.
import { make as m } from '../sc-persist/variants.mjs';
export const SONG = 'systematic-cinematic';
export const make = (o) => m(o, 'B');
