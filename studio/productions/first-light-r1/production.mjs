// First Light, revision 1: the evaluation-driven re-board of shot 4 (see first-light/production.mjs).
// Same world position in the canon as First Light; never committed. Rendered alongside the original so
// evaluators can compare them.
import { make as base } from '../first-light/production.mjs';
export async function make(ctx) { const P = await base({ ...ctx, revision: 1 }); return { ...P, id: 'first-light-r1', title: 'First Light (r1)' }; }
