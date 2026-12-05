# Experiment 3: the economics of observation

Registered 2026-12-05 04:29 UTC, before any evaluation (`causal.prereg.json`; `transfer/transfer.prereg.json` before the
Ornithopter revisions were rendered). Budget set before any work (`budget.json`) and revised once, in the open (below).
Experiment 2 is frozen as reported: `studio/eval/experiments/exp2.frozen.json` holds sha256 hashes of its 55 artefacts (raw
observer outputs included). Its failed story-retention criterion stands.

**In one paragraph.** With three observers per film and an uncapped protocol, the gap between the original First Light and the
Director's Cut that Experiment 2's single sequential observer showed (0.70 vs 0.48) disappears: both films leave observers with
the same knowledge (accessible 0.61 vs 0.63, salient 0.49 vs 0.51). Two levels of cause do coexist (the figure switches the
radio on; morning is why he does), but the higher level is never volunteered and barely formed while watching (at most in the
last shot, by one grader's reading). Observers build it when asked why. The added beam of sunlight that was meant to show the higher cause was not seen as sunlight by anyone.
Cheap evaluation levels agreed with comprehensive ones on every decision that had both (3 of 3, one weakly), but the cheapest
reliable level costs about 11–23% of comprehensive evaluation, not under 20% every time. The floor is a fixed ~85k tokens per
observer call, not image size. Directing knowledge transferred weakly: it changed one of six planned changes on The Ornithopter.
That change (rings born large) was the only one with a measured gain. A blind judge preferred the original Ornithopter to both
revisions, so neither was drafted.

Labels: [measured] deterministic; [graded] model graders reading observer transcripts; [judged] a model judge; n = observers.

## 1. Can multiple levels of causal explanation coexist in an observer's understanding?

**Yes, but only one level is held while watching.** The other is built when asked. Three variants of First Light changed only the cause of the radio waking
(every camera, cut, asset and other event identical; B's spec is byte-identical to the Director's Cut):

| | A: dawn → radio (beam; figure stays at desk) | B: figure → radio (= Director's Cut) | C: dawn → figure → radio (B + beam) | Original |
|---|---|---|---|---|
| Figure switches it on, clearly stated (strict) | 0/3 | 3/3 | 3/3 | 0/3 |
| Morning as a cause (of the radio or of him), clearly stated | 0/3 | 2/3 | 3/3 | 0/3 |
| Both levels in the same observer | 0/3 | 2/3 | 3/3 | 0/3 |
| Full chain morning → figure → radio | 0/3 | 2/3 | 3/3 | 0/3 |
| Saw sunlight reach the radio (the beam) | 0/3 | — | 0/3 | (sun on radio: 3/3 by one grader, partial by the other) |
| Morning-as-cause formed while watching (both graders agree) | 0/3 | 0/3 (one grader: 2/3, in shots 7–8) | 0/3 (one grader: 3/3, in shot 8) | 1/3 (dawn → radio, shot 2) |
| Morning-as-cause in their own summary | 0/3 | 0/3 | 0/3 | 0/3 |
| False explanations of the radio waking, per transcript | **2.33** | 0.33 | 0.00 | 0.33 |

[graded; 2 graders, agreement 0.94 strict, 0.98 lenient; n = 3 per film]

- **The hierarchy holds in B and C, and it doesn't come from the beam.** Observers said morning prompted him only when asked
  "why did things happen when they did?" The candle going out at daybreak, shared by A, B and C, supplied it. Nobody read the
  beam as sunlight: light on a self-lit radio reads as the radio's own glow, which the cheap L1 check had already said
  ("C differs from B only in a stronger radio glow").
- **Taking the agent away doesn't hand the cause to dawn.** In A, with the figure at his desk partly in frame, observers offered
  him as a possible cause anyway (hedged, 0.2–0.3 confidence), and A drew the most false explanations. A cause that isn't
  legible leaves a gap that viewers fill with the nearest agent.
- **Threshold matters.** The pre-specified analysis counts hedged statements (graded 0.5) as held. Under it, P-C1 fails because
  A and original observers floated the figure as a low-confidence possibility. Under strict grading (clearly stated) it passes.
  Both are reported; the conclusions above use strict and say so.

## 2. How much previously acquired information disappears from spontaneous summaries?

Share of (observer × proposition) cells for the 14 story propositions [graded]:

| | Original | A | B (Director's Cut) | C |
|---|---|---|---|---|
| Acquired while watching | 0.64 | 0.73 | 0.69 | 0.70 |
| Accessible (any probe) | 0.61 | 0.66 | 0.63 | 0.65 |
| Salient (own summary) | 0.49 | 0.53 | 0.51 | 0.49 |
| Acquired but not clearly recalled later (strict) | 0.17 | 0.26 | 0.24 | 0.24 |
| Recalled only when cued (strict) | 0.12 | 0.07 | 0.07 | 0.10 |
| Recalled but left out of the summary (strict) | 0.19 | 0.10 | 0.10 | 0.17 |

- **About a fifth of what is acquired fades to a hedge**, and another 10–19% is recalled but left out of a three-sentence
  summary. Almost nothing acquired is lost outright: under lenient grading, acquired-but-inaccessible is 0–2%.
  For a model observer that keeps its whole context, "forgetting" is mostly losing confidence, not losing the fact.
- **Displacement of the setting did not replicate (P-H2b failed).** Night and dawn stayed in 67–100% of summaries in every film.
  What never reaches a summary is the higher-level cause (morning → him), in any film.
- **Experiment 2's discrepancy was an artefact.** Its single sequential observer per film, with a capped running summary, put the
  Director's Cut at 0.48 against the original's 0.70. With three observers and uncapped notes, the two films are level on every
  measure (P-B2, which predicted "same knowledge, lower salience in the cut", failed on the salience half: there is no salience gap
  either). Lesson: n = 1 sequential curves should not have been reported as more than anecdote, and Experiment 2 said so.
- One probe constructs rather than retrieves: "broadcast because the day had come" (FL11) was acquired by 0 of 12 observers while
  watching, yet 33–67% gave it when asked about timing. Cued "accessible" knowledge is an upper bound, not a memory.

## 3. What is the cheapest observation strategy that reliably selects the better production?

The cascade (`cascade.py`): L0 deterministic (spec, timing, motion) → L1 sparse visual → L2 targeted → L3 blind pairwise → L4
comprehensive. Every decision so far where both a cheap level and L4 exist:

| Decision | Cheap level | Its choice | L4 choice | Cheap cost / L4 cost |
|---|---|---|---|---|
| First Light r1 (Evaluation v0.1) | L3 draft pairwise, 2 judges | r1 | r1 (graded +0.04) | — (not separately costed) |
| Director's Cut (Exp. 2) | L3 preview pairwise, 2 judges | cut | cut | 173k / ~1.6M ≈ **11%** |
| Causal variant (Exp. 3) | L1 + L2 on glimpse renders | C, weakly | C strict; tie B = C lenient | 328k / 1.40M ≈ **23%** |
| Ornithopter revisions (Exp. 3) | L0 + technical + L3, 1 judge | original > tk > tb (conf. 0.5) | not run (no budget) | — |

- **3 of 3 agreed**, the third only weakly and partly: L2 said no variant conveyed morning as a cause, which matches "not perceived,
  only constructed" but misses that it is constructed on request in B and C.
- **The 80% target is reachable but wasn't met reliably** (P-D2 failed: 23%). The floor is **per call, not per image**: every
  observer invocation cost 79–94k tokens whether it looked at 12 frames or 50. Cheap levels are cheap in rendering (glimpse ≈
  1 s/frame vs draft ≈ 3.6–5 s/frame) but only cheaper in model work by having fewer calls.
- **Current best routine strategy:** L0 (free) → two blind pairwise judges on glimpse renders, both orders (~180k tokens,
  ~10 min of rendering per film). Escalate to L4 only when they disagree or confidence < 0.7. n = 3 decisions is not "reliably";
  it is "not yet contradicted".
- **L0 earns its place.** For zero model cost it found: Director's Cut shot 5's subject dwell of 0.38 s (Experiment 2's likely
  abacus failure, found then only by graders); the Ornithopter's wingbeat aliasing at a 0.5 s sampling step (why "the wings beat"
  was lost by every v0.1 observer); and fast pans in Ornithopter shots 1, 3, 5, 6.

## 4. Does directing knowledge transfer between films?

Two fresh directors (same model) planned a revision of The Ornithopter from the same materials: the film, its intent, the
existing v0.1 evaluation and the L0 motion report. Only one had the knowledge base and its retrieval (8 of 9 hypotheses retrieved
as applicable, deterministically, in 0.1 s).

- **The plans were nearly the same.** 5 of 6 changes matched in substance, including one reach per bar of the build
  (cause-before-effect). The baseline derived it from the evaluation report alone. The knowledge arm's distinct contributions
  were rings born large and asking for preview checks before drafting.
- **Predictions that survived:** rings born large made the picture answer the kick (tk: undetectable lag; tb and original: no
  visible response) [measured]; both revisions removed every L0 flag [measured]; knowledge showed in measured sync, not in
  judged comprehension.
- **Predictions that failed:** a blind judge ranked the original above both revisions (original > knowledge > baseline, confidence
  0.5) [judged]. Both directors replaced the fast reveal and orbits with slower, tighter moves. That removed judder the judge can't
  see, and lost the geography and legibility it can. The extra reaches did not read as "him building it" in stills. The glimpse
  judge stopped both drafts. The escalation rule called for L4; there was no budget, so the decision (keep the original) stands as
  provisional.
- **Avoided vs omitted:** reusing the First Light diagnosis (573k tokens) was validated by outcomes. Reusing the v0.1 Ornithopter
  diagnosis (~400k, estimated) was not validated: both plans built on it and both regressed. Not drafting the revisions (~4,800 s)
  rests on one judge.
- **Verdict:** in this pair, the knowledge base added one measurable improvement and a habit (gate before drafting). It did not
  reduce exploration cost: both directors cost ~100k tokens. Most of what it encodes, a good director re-derives from a good
  diagnosis. Its value, if confirmed, is in things a diagnosis doesn't surface (effect timing, observer artefacts).

## 5. Which evaluation activities can safely be avoided?

| Activity | Avoid? | Evidence |
|---|---|---|
| Re-diagnosing a film already diagnosed, when the revision is small | Yes | First Light causal study used Exp. 2's diagnosis; outcomes matched |
| L4 for routine revisions, when two cheap pairwise judges agree | Provisionally | 3/3 agreements; no disagreement seen yet |
| Drafting candidates that lose at glimpse tier | Provisionally | Ornithopter, one judge |
| Absolute 0–5 scoring per dimension | Yes | Never moved a decision in three experiments; comparison did |
| Rendering B separately when its spec equals an existing film | Yes | 1,786 s avoided; spec equality is proof |
| L0 motion analysis | **No** (free, catches what stills can't) | dwell, judder, aliasing |
| A cheap preview gate before drafting | **No** | Ornithopter regressions caught only there |
| A light-aware (glimpse) preview for events carried by light | **No** | Workbench hid the candle in Exp. 2; the beam failure was visible at glimpse |

## 6. What remains the primary bottleneck?

**Knowing what a viewer will perceive.** Neither director, nor I, could predict that a warm beam would read as the radio's glow,
that slower moves would lose the room, or that a figure at the frame edge would be credited with a cause. Every change still
needs an observation, and observation is (a) expensive per call, (b) limited to stills (no motion, no sound) and (c) only models,
with no human ground truth yet. Rendering is second (draft 5 s/frame with the beam; a zero-energy light added to every shot
defeated the render cache for variant A). Direction itself is cheap.

`human-evaluation.md` sets out a protocol for the missing ground truth: same probes, same grading, full motion and sound, run as
periodic calibration rather than a per-revision gate.

## Registered predictions

| | Prediction | Result |
|---|---|---|
| P-C1 | figure → radio held in B, C; not in A, original | ✗ as pre-specified (hedged mentions in A, original) / ✓ strict |
| P-C2 | morning link held in A and C, not B | ✗ (A 0/3; B 2/3) |
| P-C3 | both levels coexist in C (≥ 2/3) | ✓ 3/3 (but also 2/3 in B: not due to the beam) |
| P-C4 | full chain in C only | ✗ (also in B) |
| P-C5 | in C, morning-as-cause salient ≥ 1/3 less than accessible | ✓ (0 vs 1.0) |
| P-C6 | false radio explanations most frequent in A | ✓ (2.33 vs ≤ 0.33) |
| P-H2a | night and dawn acquired by ≥ 80% | ✓ (100%) |
| P-H2b | setting displaced from summaries in B, C | ✗ |
| P-B1 | FL11 lost at acquisition in B | ✓, but also in the original: never acquired anywhere |
| P-B2 | cut: same knowledge, lower salience | ✗ (no salience gap either) |
| P-D1 | cheap levels pick L4's variant | ✓ weakly (C; L4 strict C, lenient tie) |
| P-D2 | L0–L3 ≤ 20% of L4 | ✗ (23%) |
| P-E1 | both Ornithopter revisions beat the original | ✗ |
| P-E2 | no confident preference tk vs tb | ~ (tk > tb, small, one shot) |
| P-E3 | kick response passes in tk only | ✓ |
| P-E4 | L0 flags removed in both | ✓ |
| P-E5 | knowledge value in measured sync, not comprehension | ✓ |

## Cost of the whole loop

| Phase | Model tokens (measured) | Render (CPU wall, measured) |
|---|---|---|
| Diagnosis | 0 (reused: 573k validated, ~400k estimated not validated) | 0 |
| Direction (2 matched directors; my own direction not visible) | 205k | 0 |
| Knowledge retrieval | 0 (deterministic, 0.1 s) | 0 |
| Knowledge validation | inside the Ornithopter evaluation | — |
| Preview (glimpse; 4 beam-tuning shots included) | 0 | 3,076 s |
| Final (draft, variants A and C) | 0 | 4,313 s |
| Evaluation L0 | 0 | 0 |
| Evaluation L1 / L2 / L3 | 90k / 238k / 106k | 0 |
| Evaluation L4 (12 observers + 2 graders) | 1,400k | 0 |
| Human intervention | 0 | — |
| Avoided | 1,786 s (B = Director's Cut) + 606 s (cache) + ~4,800 s (drafts not made; one judge) | |
| **Total** | **2.04M of 2.1M** | **7,389 s of 10,800 s** (≈ 15 Wh est.) |

**The budget was revised once, before it was exceeded.** It was set at 1.8M tokens before the per-call overhead was known. On
measuring ~85k per call, I kept the registered three observers per film and raised the limit to 2.1M (reason in `budget.json`).
I paid for it by dropping the causal L3, merging graders into one call per model, and replacing the two Ornithopter pairwise
calls with one three-way judge. The Ornithopter L4 that the escalation rule asked for was not affordable, and the studio stopped there.

## Limitations

- Every observer is a model looking at stills. No claim here is about motion, sound or people.
- n = 3 observers per film; 1 judge for the Ornithopter; 3 decisions for the cascade comparison.
- I wrote the variants, the truth sheets, the probes, the retrieval triggers and the analysis code. Independence comes from the
  observers, graders and judge (fresh agents, blind to variant identity and predictions). The lenient/strict choice was made in
  code before results; the strict reading is a sensitivity check I added after seeing them, and is labelled as such.
- The timing probe can construct the answer it measures.
- The exp2-frozen git tag could not be pushed (the remote refused tags); the hash manifest and commit are the freeze.
