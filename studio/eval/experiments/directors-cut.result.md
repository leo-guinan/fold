# Experiment 2: the observer-aware director (First Light: Director's Cut)

Registered 2026-12-04T19:24:22Z before any evaluation of the cut. Films: `first-light-lowpoly-draft.mp4` (original) and `first-light-dc-lowpoly-draft.mp4` (Director's Cut). Same world, assets (hashes identical), song, duration (21 s), major events and render configuration.

## Result against the registered criteria

| Criterion | Pass | Observed |
|---|---|---|
| pairwise: Director's Cut preferred over the original in both orders by two judge models (4 judgements); a null pair (cut vs identical cut) yields no consistent preference | ✅ | cut chosen 4/4; null pair: ['no difference', 'no difference'] |
| graded_retained: graded story retained ≥ original + 0.10 (blind graders, reconstructions mixed and shuffled) | ❌ | 0.595 → 0.685 |
| graded_causal: graded causal propositions (FL10, FL11) higher than the original | ✅ | 0.417 → 0.583 |
| targets: at least 3 of FL5, FL6, FL8, FL9 move up (lost → partial or better) in a majority of graded reconstructions | ✅ | {"FL5": "0.00 \u2192 0.58", "FL6": "0.33 \u2192 0.17", "FL8": "0.50 \u2192 0.75", "FL9": "0.42 \u2192 0.50"} |
| sync: technical pixel response to the kick within BT.1359 detectability | ✅ | original 166.7 ms (unacceptable) → cut 0.0 ms (undetectable) |
| cost: draft render time within ±20% of the original's 1,958 s; zero new assets | ✅ | render 1958 s → 1788 s (-9%); assets unchanged: True |

**5 of 6 passed.** (The cost row counts the final draft pass; with the shot 5 re-take the cut took 2,007 s, +2.5%, still inside ±20%.) Graded story retained rose 0.595 → 0.685 (+0.09), just short of the registered +0.10. Grader agreement on verdicts: 0.845.

## Blind comparison

| Judge | Order | Chose | Confidence | Dimensions favouring the original |
|---|---|---|---|---|
| opus | dr AB | **cut** | 0.8 | none |
| sonnet | dr AB | **cut** | 0.8 | none |
| opus | dr BA | **cut** | 0.72 | none |
| sonnet | dr BA | **cut** | 0.68 | none |
| opus | nul AB | **no difference** | 0.9 | none |
| opus | nul BA | **no difference** | 0.97 | none |

Every judge preferred the cut on every dimension (narrative, causal, subject readability, character legibility, anticipation, emotion, cinematic quality, predicted engagement). Identical copies were judged identical in both orders. Example reason: "Both versions share the setting, the dawn light, the panel insert, the antenna rings and the final wide pull-back. Y adds the figure's action: it shows the figure reaching at the desk, turning to the radio, and reaching to the radio as it lights up. That gives the changes a visible cause and makes t"

**Absolute scores** (3 independent observers per film, same half-second sampling, 42 frames each) [model]:

| Dimension | Original | Cut |
|---|---|---|
| narrative_clarity | [3, 3, 2] | [3, 3, 2] |
| causal_clarity | [2, 2, 2] | [3, 3, 2] |
| subject_visibility | [3, 3, 3] | [3, 3, 3] |
| readability | [3, 3, 3] | [3, 3, 3] |
| pacing | [2, 2, 3] | [3, 3] |
| emotional_transmission | [3, 3, 3] | [3, 3, 3] |
| composition | [3, 3, 3] | [3, 3, 3] |
| lighting | [4, 4, 4] | [4, 4, 4] |
| visual_hierarchy | [3, 3, 3] | [3, 3, 3] |
| repetition | [3, 3, 3] | [3, 3, 3] |

Causal clarity and pacing rose; nothing else moved. As in improvement-r1, independent 0–5 scores are coarse; comparison is the sensitive instrument.

**Musical coherence** [measured]: picture response to the kick original 166.7 ms (unacceptable) → cut 0.0 ms (undetectable). Cuts on downbeats in both. The cut has 10 frames of fast-pan judder in shot 5 (technical check), invisible to still-frame judges.

## Shot-by-shot observer state

Share of the intended propositions an observer holds after each shot (graded by two models) [graded]. Original: one shot-gated sequential observer and six independent prefix observers; cut: one sequential observer.

| After shot | Original, sequential | Original, independent | Cut, sequential |
|---|---|---|---|
| 1 | 0.286 | 0.25 | 0.304 |
| 2 | 0.393 | 0.411 | 0.304 |
| 3 | 0.411 | 0.304 | 0.196 |
| 4 | 0.446 | 0.446 | 0.375 |
| 5 | 0.571 | 0.589 | 0.321 |
| 6 | 0.696 | 0.643 | 0.375 |
| 7 | — | — | 0.464 |
| 8 | — | — | 0.482 |

Self-conditioning (sequential − independent, original): [0.036, -0.018, 0.107, 0.0, -0.018, 0.053]: small, mean +0.03.

**What each shot added** (sequential observers, propositions gained):

*Original:* 1 dawn-wide → FL1, FL2, FL3, FL12, FL13, FL14; 2 radio-push → FL1, FL4; 3 abacus → FL6, FL11; 4 over-leonardo → FL14; 5 antenna-crane → FL7, FL10; 6 pull-out → FL9, FL11, FL12

*Cut:* 1 night-room → FL1, FL2, FL3, FL12, FL13, FL14; 2 candle-out → nothing new; 3 to-the-radio → nothing new; 4 switch-on → FL1, FL4, FL10; 5 the-count → FL6; 6 waiting → FL10; 7 broadcast → FL7, FL10; 8 everyone-wakes → FL9

**Why the cut's sequential curve ends lower (0.48 vs 0.70) though every other measure favours it:**

- The cut made Leonardo the visible cause of the radio waking. Observers credit him, and the intended morning → broadcast link (FL11) dropped from 0.75 to 0. A legible cause displaced a subtler intended one.
- Running summaries are capped at two or three sentences; the cut's longer causal chain pushed the night and dawn setting out of the final summary (the same observer stated it after shot 1). Sequential curves measure what stays salient, not everything that was seen.
- The abacus count was lost (see change log, C4).
- One sequential observer per film: lowest-confidence measure in this report.

## Directorial change log

| Change | Shot | What | Fixes | Predicted | Observed |
|---|---|---|---|---|---|
| C1 | 1 | Opening wide frames the desk, the figure, the radio and the windows, and leaves out the workbench | gears read as a 'golden heap', an expectation never paid off; the figure was tiny | observers name a figure at a desk and a radio in shot 1 | golden heap gone from confusion lists; gears 0.42 → 0.50 |
| C2 | 2 | The candle goes out on screen, in a medium shot, as daylight reaches the desk (the event moves from 7.98 s to 4.23 s) | candle out was never on screen (FL5) | FL5 transmitted | candle-out 0.00 → 0.58 |
| C3 | 3–4 | The figure crosses to the radio (tracking shot), reaches, and only then does the radio wake (the glow moves from 5.48 s to 8.6 s) | radio waking without a cause ('switching on or catching the sun? did the figure turn it on?') | observers say the figure turns the radio on; causal understanding rises | 4/4 judges cite it; causal 0.42 → 0.58; displaced FL11 |
| C4 | 5 | A reveal pans from the radio to the abacus, which a lamp lights from the front and frames closer; the count starts when the radio wakes | abacus read as a 'board of lights', with no geography and no link to the radio | FL6 (counting) transmitted at least partially; abacus or counting named | counting 0.33 → 0.17 (worse) |
| C5 | 6 | Anticipation: a slow push toward the antenna tip before the broadcast | keeps the waiting function of the old shot 4 with a readable subject | observers predict something will come from the antenna | predictions of a signal before the payoff; judges favour cut on anticipation |
| C6 | 7 | Broadcast crane with less tilt; rings born large and bright on the kick | camera roll confusion; pixel response peaking 167 ms after the kick | measured visual response within BT.1359 detectability (−125…+45 ms) | 167 ms → 0 ms |
| C7 | 8 | The figure turns to face the room and raises his arms; pull-out reveals the gears turning on the beat | raised arms read as 'writing at the desk'; gears never identified | FL8 (arms) and FL9 (gears) transmitted more often | arms raised 0.50 → 0.75 |

Unplanned changes made during the cheap validation, before any evaluation: the night fill light raised (70 → 110 W) for readability; the bench lamp re-aimed at the abacus (existing light); the tracking camera moved to Leonardo's other side (preview showed him lost behind the desk); rings held until the broadcast downbeat (preview showed them during the waiting shot); the reveal slowed after the draft showed 15 frames of judder (a re-take of shot 5, 221 s). The last one probably cost the abacus: the camera now settles on it only in the final ~0.4 s.

## Cost by phase

| Phase | Work | Tokens | Render |
|---|---|---|---|
| Diagnosis | 1 sequential + 6 prefix observers on the original | 573k | 0 (existing frames) |
| Direction | epistemic specs, board, cameras (this session) | not visible from inside the harness | — |
| Cheap validation | 2 previews (cut ×2 iterations, original refresh) + 2 judges | 173k | 304 s Workbench |
| Rendering | cut draft + one re-take | — | 2,007 s (original 1,958 s) |
| Evaluation | 6 absolute observers, 6 pairwise judges, 1 sequential, 4 graders | 1090k measured + ≈ 540k unmeasured (6 absolute observers) | 0 |

Evaluation now costs more in model work than the cut cost in rendering. The cheapest step that predicted the verdict was the preview gate (2 judges, 173k tokens, ~5 min of Workbench).

## Directing knowledge

Nine conditional hypotheses are recorded in `studio/knowledge/directing.md` (and `.jsonl` for agents), each with context, function, outcome, confounds, cost, confidence and a follow-up. None is stated as a rule.

## Recommendations for the next controlled experiment

1. **Isolate one change at a time.** Seven changes shipped together, so no single change can be credited. Next: C3 alone (cause before effect) against the original, then C3 plus dawn light reaching the radio as he switches it on, to test whether both causes can be kept.
2. **Fix the abacus by asset, then by direction**: a legible abacus (visible rods, depth) with the current reveal, and the original asset with a 1.5 s hold. That separates asset legibility from shot timing.
3. **More sequential observers (≥ 3 per film)** and summaries without a length cap, so knowledge curves measure what was seen rather than what fits in three sentences.
4. **Repeat on The Ornithopter** to test whether "cause before effect" generalises beyond this film.
5. **A light-aware cheap gate:** a 160×90 Cycles render at 4 samples (seconds per shot) for events carried by light, since Workbench hid the candle.

## Limitations

- Every observer is a model watching stills; motion, sound and real audience response were not observed.
- The director (this session) wrote the intent propositions, the diagnosis and the cut; independence comes only from the judges, observers and graders, all fresh agents.
- 6 absolute observers' token use was not reported by the runner and is estimated.