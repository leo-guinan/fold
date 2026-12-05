# Fold Studio Experiment 6: Narrative Persistence

**Registered:** `prereg.json` (2026-12-05 18:42Z). This was before B and C were rendered, before any observation, before the held-out causal cases were run and before any human data. **Scored:** `RESULTS.json`, `runs/observations.json`. **Experiment 5 frozen:** `experiments/exp5.frozen.json`.

## The two questions, kept apart

**1. Can a director reduce the observation needed to reconstruct a story by making events leave persistent consequences?**

**Partly. Persistence made the consequence robust, but it did not make the cause legible.**

- **"The workshop comes alive" survived observation timing in the persistent variant.**

  | Variant | Sheets that recovered it |
  |---|---|
  | C (persistent consequences) | 4 of 4 sampling strategies, including both sparse 4-frame sheets |
  | B (same events, transient) | 3 of 4 |
  | A (original) | 1 of 4 |

  The deterministic graph predicted this ordering from the spec alone. With 4 frames and a random phase, the chance of catching the evidence was 0.29 for B and 1.0 for C.
- **"The radio is the source" was recovered in 0 of 12 sheets, in every variant and every strategy.** No observer said a signal travels from the radio to the objects: 11 answered "cannot tell" and 1 answered "no".
  - The travelling ring from the antenna is transient in B and C alike.
  - The persistent halos say *what* changed, not *who* changed it.

**Persistence transmits state; causation needs a persistent or co-visible link between cause and effect.** That is the main finding, and it was not predicted: H2, H3 and H7 failed.

**2. Does it make the entertainment better for humans?**

**Unresolved.** There are no human results. I have not substituted model judgements. One thing measured against an artistic aim: the persistent lamps raise the night scenes' mean luma from 57–65 (A) to 88–114 (C). The persistent consequence works against the night the story still needs. A human pilot package for viewing A against C is prepared (see Human calibration).

## Registered criteria

| | Criterion | Result |
|---|---|---|
| C1 | Previously missed beats recovered (C: source and alive in ≥ 3 of 4 strategies) | **FAIL**: source 0/4; alive 4/4 |
| C2 | Robust across sampling (C: source in both sparse sheets; B in ≤ 1) | **FAIL** on source. On alive the predicted effect appeared: C 2/2, B 1/2, A 0/2 sparse sheets. n is tiny. |
| C3 | False causal attributions: C ≤ A + 1 | **PASS**: 0 of 36 probe answers in every variant |
| C4 | No technical regression | **PASS**: no L0 flags, cameras in the room, 0 frame-continuity flags, no shot darker than A. C is brighter, which is the artistic cost above. |
| C5 | Comparable render cost: ≤ 3000 s; C ≤ 1.15 × B per frame | **PASS**: 1,466 s of new render; C/B = 1.12 |
| C6 | Explicit accounting | **PASS** (see Economics) |
| C7 | Causal check v2 on new held-out cases: ≥ 8 of 9 | **FAIL**: 6 of 9 (see below) |

Because C1 and C2 failed, there was no full re-render, as registered.

**Predictions: 5 of 10 held.** Hits: H1, H4 (lenient), H5, H8, H9. Misses: H2, H3, H6, H7, H10.
- **H6 miss:** observers read A's rings and the radio's glow as the room becoming "active". The narrative spec had not declared that evidence.
- **H7 miss:** the graph's availability was ≥ 0.9 for the cause in 5 sheets, and observers recovered it in 0. Geometric availability is necessary but not sufficient, as the spec warned.

## Levels of reading (C, across 4 sheets)

| Level | Result |
|---|---|
| Event occurred (spec) | All propositions |
| Evidence visible (graph) | W1–W4 available at every strategy |
| Recognized: "rings appear over objects" | 4/4 spontaneously |
| Cause recognized: "the radio did it" | 0/4 strict; 1/4 lenient ("may be linked to the radio") |
| Consequence recognized: "the room became active" | 4/4 targeted; 4/4 lenient spontaneous; 1/4 strict |
| Turn-up recognized: figure operates the radio | 1/4, and only in the dense sheet, in all three variants. It is transient, so it is an observation-timing failure, not a production failure. |
| Intended emotional experience | Unresolved: no humans |

The director coded the spontaneous descriptions without being blind to the variant. Lenient coding counts hedged interpretations; strict coding requires an assertion. Both are reported.

## Production failure vs observation failure

- **The radio as source.** This is a production failure: no strategy recovered it, not even dense or event-aligned sampling.
  - Observers called the halos "ceiling lamps", "discs" and a "ring-shaped lamp".
  - The broadcast rings rising from the antenna look like the halos, and the bench's gears are rings too.
  - So the shape that was meant to link source and receivers is shared by other things in the world.
- **The turn-up.** This is an observation failure: dense sheets read it in every variant. I did not revise it to suit sparse models.
- **The abacus halo.** It sits over the ledger table rather than around the counting board, a placement slip visible in `runs/abc-compare.png`.

## Mechanical infrastructure (done before evaluation)

- **technical.py v2 frozen** (`technical_v2.frozen.py`). It uses the song's beat list and named onset channels.
- **Router v0.3** (`route6.py`, `observers-0.3.json`):
  - time of day, object motion and staged events route to deterministic checks;
  - causal-legibility questions go through a staging gate first. If no agent is staged, there is nothing to read; if one is, a viewer has to judge legibility.
- **Frame continuity:**
  - The flash case is now built correctly: `flash_case` produces A A X A A.
  - A pixel check flags a frame that differs from both its neighbours. It caught 2 of 3 constructed flashes and passed both the late-cut and clean-cut controls. It missed a flash between two similarly lit dim shots. Its threshold was set beforehand and has not been tuned.
- **Causal staging v2** (`checks6.py`) measures hand-to-surface contact (props' boxes; the door's hinged panel), orientation, level transitions and competing surfaces.

  | Case set | v2 | v1 |
  |---|---|---|
  | Development (11 cases) | 11/11, after one rule added during development (competing surfaces) | 2/11 (9 not covered) |
  | Held-out (9 cases) | **6/9** (fails the registered 8) | — |

  The three held-out misses:
  - **A real blind spot.** A one-bead abacus step of exactly 0.05 sits below the transition threshold, and the film moves one bead per bar.
  - **Two cases I keyed by intent but staged wrongly.** In one, the hand never reaches the door; in the other, the figure faces away from the bench.

  The check reported staging correctly in those two; my keys were wrong. Across the two sets I made the same facing mistake 3 times in 20 hand-written cases.
- **The Exp5 door case.** The v2 check finds real staged contact: the hand is 0.16 m from the door panel. The Exp5 observer still couldn't read it. Staging and legibility are different questions.

## Visual causal graph

`graph.py` builds the graph from the spec, the event log and `narrative.json`. The graph links:
- events (actor → target);
- state transitions;
- evidence items, each typed as state, motion or transition;
- camera visibility (a frustum and minimum on-screen size test, with no occlusion);
- observation windows;
- propositions.

**What it flagged before any render:**
- In A, the "signal reaches the objects" and "room comes alive" evidence does not occur at all in the window. Exp5's "room alive" was the machine's flight, much later in the film.
- In B, that evidence is available to a 4-frame observer with probability 0.11 and 0.29.
- Its availability predictions matched the observers on the consequence (W4) but not on the cause (W3).

So it finds missing evidence, and it cannot tell whether evidence that is present will be understood.

## Economics

**Measured marginal cost of the experiment:**

| Item | Cost |
|---|---|
| Observation | 266,264 reported tokens (12 single-sheet calls, 21.7k–22.8k each) |
| New render | 1,466 s (B 901 s, C 565 s) |
| Measured cache reuse | 1,314 s: the A window was 6 hits from the Exp5 render; C shots 8–9 were 2 hits from B |
| Directing inference | Unmeasured, not zero |
| Billed and cached tokens | Not observable |

The Exp5 "avoided full re-render" figures were counterfactual estimates. The freeze manifest now labels them hypothetical. None was claimed here.

## Conditional directing capability (not a rule)

- **Use persistent evidence** when a consequence must survive arbitrary viewing timing: thumbnails, trailers, sparse review, a viewer glancing away. In that test it made "the room changed" robust at +12% render per frame.
- **It does not carry causation.** For "X caused Y", show source and effect in one frame, or leave a persistent link that only they share (a colour, a cable, a beam). Do not rely on a transient travelling signal.
- **Transient events are fine** where the beat is meant for continuous viewing (the turn-up, in time with the music). In this test, dense sampling read it in every variant.
- **Costs:**
  - persistence can work against mood (night luma +50%);
  - marks must not share shapes with props or with other effects.
- **Compiled into machinery:**
  - availability of declared evidence per sampling strategy (`graph.py`);
  - staging contact, orientation and transitions (`checks6.py`);
  - frame continuity;
  - the luma cost of persistent lights (`tech6.py`).

  Not compiled: whether the evidence is understood. That needs observers, and in the end people.

## Human calibration

This was the priority, and the result is: **no human results.** The prepared interface is updated to protocol fold-human-0.3:
1. The viewer watches the full film with sound.
2. They give a spontaneous account first.
3. Targeted questions follow: was the radio the source, did the room change, plus music fit, engagement, feeling and "watch another?".
4. They watch the A and C radio sequences in counterbalanced order and give a preference.

It is packaged privately for Leo as `fold-human-pilot-0.3.zip`. Any results will be pilot calibration.

## Unresolved

1. **Causal legibility of a broadcast.** Next test: a persistent, unique link against the halos.
2. **Artistic effect of persistence on people.**
3. **Causal check v2 has a threshold blind spot** for small level steps. Fix it on a new development set, not the held-out cases.
4. **The frame-continuity check** misses a flash between two similarly lit shots.
5. **The spontaneous coding** was not blind.
