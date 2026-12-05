// First Light, causal variant B (Experiment 3). See ../first-light-causal/variants.mjs.
import { make as variants } from '../first-light-causal/variants.mjs';
export const SONG = 'first-light';
export const make = (o) => variants({ ...o, variant: 'B' });
