# Fold Studio evaluation v0.1: comparative report

Productions: First Light (lowpoly draft, 8-bit draft, Workbench preview) and The Ornithopter (lowpoly draft, Workbench preview). Nothing was re-rendered for this evaluation. Sources are marked **[measured]** (deterministic code), **[model]** (model observers: predictions, not audience response) and **[graded]** (intent-aware graders judging model reconstructions against the intended propositions).

## What was observable

| Observer | Received | Withheld | Unavailable |
|---|---|---|---|
| Blind visual | still frames (12–36) on contact sheets, timestamped | title, intent, spec, log, audio, cost, renderer | continuous motion; all sound |
| Blind audiovisual | the same frames + beat-tracker audio features (text) | as above, and the waveform | hearing the music: music scores are feature-based estimates |
| Intent-aware grader | intended propositions + shuffled reconstructions R1..Rn | frames, look, strategy, model, control identity, cost | — |
| Technical | spec, log, every frame, song map | — | perceptual judgement |
| Economic | aggregates and the ledger | — | value to an audience |

No model in this environment can watch video or hear audio, so full audiovisual observation is **unavailable**. Every observer scored camera movement "unavailable" (17/17): stills cannot show motion.

## Quality-to-compute frontier (First Light and The Ornithopter, shot-sheet observers)

| Production | Configuration | Render (s) | Observers | Story retained [graded] | Events | Causes | Mood | Visual mean [model] | Dominated by |
|---|---|---|---|---|---|---|---|---|---|
| first-light | lowpoly/draft | 1958 | 3 | 0.55 | 0.54 | 0.50 | 0.58 | 3.15 | — |
| first-light | pixel/draft | 385 | 1 | 0.38 | 0.40 | 0.00 | 0.50 | 2.89 | — |
| first-light | lowpoly/preview | 175 | 1 | 0.30 | 0.28 | 0.38 | 0.50 | 3 | — |
| the-ornithopter | lowpoly/draft | 2395 | 2 | 0.61 | 0.53 | 0.88 | 1.00 | 3.22 | — |
| the-ornithopter | lowpoly/preview | 335 | 1 | 0.60 | 0.52 | 1.00 | 0.75 | 3.11 | — |

**Read with care:** 1–3 observers per configuration. On First Light the three repeated observers of the draft agreed closely on story retained (0.55 each), so differences of about 0.1 or more there are probably real. On The Ornithopter the two models differed (0.70 vs 0.52), so differences under about 0.2 are not established.

**What the frontier shows.** First Light: fidelity paid off for the story. The Workbench preview kept 0.30 of the story against 0.55 for the draft, because this story is carried by light (the dawn, the glowing radio) and Workbench ignores scene lights. The 8-bit version kept 0.38 and lost every causal link (0.00): an observer could no longer tell that the rings came from the radio. The Ornithopter: fidelity did not pay off for the story. The preview kept 0.60 against 0.61 for the draft, at 14% of the render time, because this story is carried by objects and movement. The draft was ahead only on mood (1.00 vs 0.75, one observer). No configuration is strictly dominated, but for story transmission the Ornithopter draft is not demonstrably better than its preview.

"Story retained" is the share of intended propositions a blind observer reconstructed (transmitted = 1, partial = ½), averaged over observers and both graders. "Dominated by" lists a configuration that cost no more to render and was at least as good on every measure here and better on one (5-point tolerance on 0–1 measures).

### Per dimension [model], mean (sd) over observers

| Dimension | first lowpoly/draft | first pixel/draft | first lowpoly/preview | the-o lowpoly/draft | the-o lowpoly/preview |
|---|---|---|---|---|---|
| composition | 3 (0.0) | 3 | 3 | 3 (0.0) | 3 |
| subject_visibility | 3 (0.0) | 3 | 3 | 2.5 (0.5) | 3 |
| camera_framing | 3 (0.0) | 3 | 3 | 3 (0.0) | 3 |
| lighting | 3.3 (0.5) | 3 | 3 | 3.5 (0.5) | 3 |
| color_coherence | 3.7 (0.5) | 3 | 3 | 4 (0.0) | 3 |
| readability | 3 (0.0) | 2 | 3 | 3 (0.0) | 3 |
| visual_hierarchy | 3 (0.0) | 3 | 3 | 3 (0.0) | 3 |
| stylistic_consistency | 4 (0.0) | 4 | 4 | 4 (0.0) | 4 |
| shot_transitions | 2.3 (0.5) | 2 | 2 | 3 (0.0) | 3 |
| narrative_clarity | 2 (0.0) | 2 | 2 | 2.5 (0.5) | 3 |
| causal_clarity | 2 (0.0) | 1 | 1 | 2 (0.0) | 2 |
| world_coherence | 3.3 (0.5) | 3 | 3 | 3 (0.0) | 3 |
| emotional_transmission | 2.7 (0.5) | 3 | 2 | 3 (0.0) | 2 |
| pacing | 2.3 (0.5) | 2 | 2 | 2 (0.0) | 2 |
| repetition | 3 (0.0) | 2 | 2 | 3 (0.0) | 3 |

`·u` = some observers said "unavailable".

## Observation strategies (First Light lowpoly draft, one Opus observer each)

| Strategy | Frames shown | Pack KB | Observer tokens | Seconds | Retained | Events | Causes | Mood |
|---|---|---|---|---|---|---|---|---|
| sparse | 12 | 686 | 88,088 | 73.3 | 0.45 | 0.45 | 0.25 | 0.50 |
| events | 20 | 1098 | 88,837 | 72.0 | 0.55 | 0.60 | 0.25 | 0.50 |
| shots | 24 | 1322 | 88,433 | 69.7 | 0.55 | 0.55 | 0.50 | 0.50 |

Token counts are nearly constant across strategies (≈ 86–92k): most of each run is the observer's fixed context and instructions, not the images. Cheaper packs barely save inference here; they matter more when many productions are batched per observer.

## Cheapest sufficient observation, by evaluation

| Evaluation | Cheapest input that is sufficient | Evidence | Insufficient |
|---|---|---|---|
| Narrative (events, order) | event-aligned frames (20) or shot sheets (24) | both retained 0.55 of the story; sparse (12) retained 0.45 [graded] | sparse frames: missed events between samples |
| Causes | shot sheets | shots 0.50 vs events 0.25 and sparse 0.25 [graded]: seeing each shot's before and after matters | event frames, sparse frames |
| Exposure, repetition, edit vs spec, permanence | every frame as 48×27 thumbnails, in code | all controls caught, 35 s CPU for 10 conditions [measured] | any model (slower, and missed shuffle/missing) |
| Sync to the music | every frame + onset times, in code; relative to a reference render | caught a 300 ms shift (−292 ms) [measured] | stills + audio features to a model (music_sync 4 → 3, weak); absolute thresholds alone (passed the desync) |
| Camera movement, motion quality | video | — | stills: every observer said unavailable |
| Musical feeling, timbre, emotional fit to sound | audio a model can hear | — | not available in this environment |

## Controlled defects: do the evaluators notice?

Technical column lists only checks that pass on the reference render and fail on the defective one.

| Defect | Technical detected [measured] | Model scores moved [model] | Model named it | Story retained [graded] | Change vs reference |
|---|---|---|---|---|---|
| dark | yes (No shot too dark to read) | lighting -1.0, subject_visibility -1.0, readability +0.0 | dark, black | 0.43 | -0.12 |
| shuffle | yes (Every cut on a downbeat; Output matches the spec'd edit frame by frame; Sync unchanged from the production's own reference render) | narrative_clarity +0.0, causal_clarity -1.0, shot_transitions +0.0, world_coherence +0.0 | jump, back to | 0.46 | -0.09 |
| missing | yes (Output matches the spec'd edit frame by frame; Sync unchanged from the production's own reference render) | narrative_clarity +0.0, causal_clarity +0.0 | — | 0.38 | -0.18 |
| repeat | yes (No shot repeated verbatim; Output matches the spec'd edit frame by frame) | repetition -2.0, pacing +0.0, narrative_clarity +0.0 | repeat, repetit, identical, loop | 0.59 | +0.04 |
| desync +300 ms (audio features) | yes: relative shift -291.7 ms; the absolute BT.1359 check *passed* | music_sync 4 → 3 | — | — | — |

## Reliability

- **Repeated observers** on First Light lowpoly (Opus ×2, Sonnet ×1): dimensions with sd ≥ 0.4 (on a 0–5 scale): lighting (0.47), color_coherence (0.47), shot_transitions (0.47), world_coherence (0.47), emotional_transmission (0.47), pacing (0.47).
- **Graders** (Opus vs Sonnet, per reconstruction, same verdict on a proposition): mean 0.86, worst 0.67.
- Presentation order was randomised per grader; observers never saw other runs' scores; renderer identity and cost were hidden.
- Observers were *instructed* to read only their pack; that isolation was not enforced.

## Improvement vs regression (experiment improvement-r1)

Shot 4 of First Light was re-boarded from this evaluation's evidence and re-rendered (shot 4 only; 5 shots from cache). Criteria were registered before results. See [../experiments/improvement-r1.result.md](../experiments/improvement-r1.result.md).

- Pairwise judges: improvement preferred in both orders; regression rejected in both orders; identical copies judged identical. **Discrimination established for comparison.**
- Independent scoring (n = 3): shot-4 complaints changed from "nothing new" to "gesture ambiguous"; causal clarity unchanged. **Not sensitive enough to steer by on its own.**
- Graded story retained 0.52 → 0.56.

## Cost of evaluating vs rendering

- Technical observer, all 10 conditions: 34.74 s CPU [measured].
- Model observers: 37 runs, 1,775,782 tokens, 1315 agent-seconds [measured by the runner].
- Graders: 633,809 tokens over 6 runs.
- Renders evaluated (wall s): first-light lowpoly/draft 1958, first-light pixel/draft 385, first-light lowpoly/preview 175, the-ornithopter lowpoly/draft 2395, the-ornithopter lowpoly/preview 335.
- Inference cost in dollars and energy is not visible from inside this harness; tokens are recorded instead.
