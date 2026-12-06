# Fold Studio Experiment 7: A Shared Visual Language

**Registered:** `prereg.json` (2026-12-05 19:46Z). This was before the registered scenes were rendered, before any observation and before the held-out causal cases ran. **Scored:** `RESULTS.json`. Spontaneous descriptions were coded by a **blind scorer agent**: texts shuffled, no variant labels (`runs/scored.json`). **Experiment 6 frozen:** `experiments/exp6.frozen.json`. It keeps the registered 6/9 and records the two suspected label errors separately.

## Answers to the final questions

**1. Can a distinctive visual representation communicate a world's causal history?**

**Not shown here, and this test could not show it.**
- The teal vocabulary was noticed in every sheet that contained it and in none that did not.
- It connected nothing: the blind scorer coded 0 of 14 descriptions as stating the causal relation.
- The reason is upstream of the vocabulary. In 13 of 14 descriptions the observer could not identify the source or the receivers:
  - the radio was read as a hearth, stove, monitor or screen;
  - the flying machine as a fan, a ring or nothing.
- I chose a single held wide night shot so the variants would match exactly. At the resolution observers saw, that shot made the objects themselves illegible. **A relation is between things, and the things must be recognizable first.**

**2. Can observers learn the representation and reuse it?**

**Unanswered.** Causal reconstruction on the new scene was 0 of 2 in every condition: relevant demo, unrelated demo and no demo. None of them identified the counting board or the machine. A scene that fails cold object legibility cannot detect learning either way. The registered result is "no transfer", and it does **not** show that the vocabulary can't be learned.

**3. Does teaching reduce the marginal cost of later communication?**

**No saving can be claimed.**

| Cost | Amount |
|---|---|
| Teaching: demo render | 263 s |
| Teaching: extra sheet per observer | ~1k reported tokens |
| Marginal cost after teaching | Unchanged, because nothing was learned |

So the studio has not yet accumulated a language its audience can learn. What it has accumulated is a sharper account of what such a language needs:
- legible objects;
- an asymmetric, directional glyph;
- marks on recognizable parts of the objects;
- a legibility gate before any learning test.

## Registered criteria

| | Criterion | Result |
|---|---|---|
| V1 | Cold: C states the relation spontaneously (≥ 1/2), N does not; prompted C > N | **FAIL**: spontaneous 0/2 in C and 0/2 in N. Prompted: C 1/2, N 0/2; the prompted success is not counted as understanding. |
| V2 | C ≥ B | PASS, but vacuous (0 ≥ 0) |
| V3 | C > A (Exp6 halos) | **FAIL** (0 vs 0) |
| V4 | False attributions ≤ N + 1 | PASS: B 1, C 1, A 0, N 0. Both errors are the direction read backwards. |
| V5 | Transfer: relevant demo > both others | **FAIL** (0 / 0 / 0) |
| V6 | Causal check v2.1 ≥ 9/10 on new held-out cases | **PASS** (9/10) |
| V7 | Night preserved (luma within +10% of N); teal survives the pixel palette | **PASS**: B +0.7%, C +5.6% (A's lamps: +21%); ~2,900 teal pixels per C frame |
| V8 | Budget | **PASS**: 341,986 reported tokens; 2,691 s render |

**Predictions: 5 of 11 held** (Q3, Q4, Q9, Q10, Q11).

## What the observers did see

- **The vocabulary registers as distinct.** Observers called it a "cyan diamond", a "cyan beam" and "a long cyan line with bright nodes at both ends". Nothing else in the room was described in teal, so the colour and shape collisions that hurt Exp6's rings are gone.
- **Direction was lost three times.** The link was read as running from the receiver to the source. Two causes:
  - The line is symmetric, with a diamond at each end.
  - The source mark sits at the antenna tip near the ceiling beam, where it read as "a ceiling light".

  Stills also lose the line being drawn out from the source.
- **The persistent connection became an object.** It was read as "a rod", "a flying machine or beam", something that "enters from the right". It was not read as a relation between two things.
- **Prompted answers stayed cautious.** "Cannot tell" dominated. The decoy (bookshelf) was never named as responding, and the figure was never blamed.

## Artistic cost

Teal marks and lines are local emitters with no lamps. They kept the night:
- the C variant's mean brightness is +5.6% over the no-vocabulary control;
- Exp6's halos with lamps were +21%.

The palette step keeps the teal. Whether the vocabulary is good or ugly as a picture is for people: the human pilot asks for a picture-only preference, separate from understanding. There are no human results yet.

## Benchmark integrity

Labels now have three parts:
- **intended:** what the author meant to stage;
- **actual:** the staged geometry, from an *independent* verifier plus inspected top-down plots;
- **perceptual:** what a viewer is expected to read, recorded but not scored.

The verifier uses a different hand model and targets from the asset anchor points (`integrity.py`, `labels.json`). Reference labels are object-level actual staging. They were frozen before the check ran.

- **Exp6 held-out, re-labelled.** The two suspected errors were confirmed by the verifier and the plots: in one case the hand is beside the door, in the other the figure faces away. The registered 6/9 stands. A post-hoc rescore with the checks7 version is 9/9, reported separately.
- **Threshold change.** The transition step went from > 0.05 to ≥ 0.02. It was set on 4 *new* development cases (13/13 across development) and never on held-out cases.
- **New held-out set: 9/10.** The miss is new and real. The check counts touching the *desk corner* while turned away as lighting the *candle*, 0.78 m off. Small parts need part-level targets.
- **A labelling-policy gap was found while labelling.** Object-level and part-level staging disagree for the radio dial and the abacus. The policy was fixed before scoring and recorded.

## Communication expenditure

| Item | Value |
|---|---|
| Scene / demonstration / transfer duration | 12 s / 8 s / 10 s |
| Evidence items | A 6 · B 7 (transient) · C 9 (persistent) · N 0 · transfer 5 |
| Observation | 179,226 cold (8 calls) + 134,987 transfer (6 calls) + 27,773 blind scorer |
| Render | 2,691 s, including one 380 s inspection render before registration that sized the marks |
| Propositions reconstructed | 0 |
| False attributions | 2 |
| Directing | Unmeasured |

**Incident.** The first launch of the 8 cold observers hit the account's weekly usage limit before giving any answers. The session also stopped mid-render. Both were rerun; no observer was contaminated by the interruption.

## Human calibration

There are still **no human results**. `fold-human-pilot-0.4.zip` adds these steps after the film and the A/C windows:
1. one assigned 12-second vocabulary scene (A, B, C or N), with a free account of what caused what first;
2. then a picture-only preference between the A and C scenes.

The 0.3 page dropped the window-preference answers in film mode. That bug is fixed in 0.4.

## Conditional directing knowledge

- **Make objects legible before relations.** Establish each object close enough to recognize before the shot that relates them.
- **Give links direction.** Use asymmetric glyphs: taper toward the receiver, and make the source mark different from the receiver mark. Put marks on the recognizable part of the source (the dial, not the antenna tip).
- **A persistent connector risks being read as an object.** Pair it with the objects' own visible responses.
- **Gate learning tests on cold legibility.** One cheap observer first.
- **Compiled into machinery:**
  - teal survival and luma cost (`runs/artistic-cost.json` method);
  - label verification and plots (`integrity.py`);
  - causal staging v2.1 (`checks7.py`).
- **Not compiled:** object identifiability. That needs an observer, and in the end people.

## Unresolved

1. Do the vocabulary's relations read once the objects are legible: closer framing, establishing shots, full resolution?
2. Can it be learned? Rerun the transfer test only after it passes a cold legibility gate.
3. Does teaching cut marginal cost? This is untestable until (2) succeeds.
4. Part-level targets for small parts in the causal check.
5. Artistic preference, which needs people.
