# Fold Studio Experiment 8: Establishing Meaning

**Registered:** `prereg.json` (2026-12-06 16:53Z). This was after rendering the Gate 1 stills and before any observation. The part-level criterion was added and frozen before its held-out run. **Scored:** `RESULTS.json`. **Experiment 7 frozen:** `experiments/exp7.frozen.json`. It keeps causal reconstruction at 0/14, and notes that the vocabulary is *not* shown to be unlearnable.

**Gate 1 failed. Gates 2–4 and the transfer test were stopped**, as the policy registered in advance requires.

## Answers

**1. Under which conditions are the studio's assets recognizable?**

| Asset | Recognized | Not recognized | Status |
|---|---|---|---|
| Radio | Night, front close-up: 2/2 in the pixel look (320×180), 2/2 in low-poly (640×360). The glowing dial is the cue. | Side view (az 60); day pixel ("TV or radio-like"); wide night (0/14 in Exp7) | **Reliable** front, night, close |
| Writing desk | Every close-up tested (5/5) | — | **Reliable** |
| Gear bench | Low-poly 640×360 front close-up, 2/2 ("three cogwheel gears") | Every 320×180 view: "table with clutter", "spiky … like virus models" | **Reliable only above the production resolution** |
| Abacus (ledger) | — | 3/3 read it as "a wall panel with red and green lights" | **Not recognizable as an abacus** |
| Flying machine | — | 0/6 across looks, angles and light, and 0/1 alone in daylight at eye level ("a wooden drying rack or collapsed scaffold"; ornithopter only as an alternative) | **Not recognizable: an asset-level problem** |

**The flying machine's problem is the model, not its staging.** It is flat pale boards and crossed sticks around a mast. The wings read as slats, there is no body and no wing outline, and at rest the wings droop. It needs a revision with a readable silhouette (a body, and a spread wing outline with ribs and a contrasting membrane) before any scene leans on it.

This matters backwards in time. The machine was the "room comes alive" beat in Systematic Cinematic (Exp5), a receiver in Exp6 and Exp7, and the receiver in Exp7's transfer scene. **Parts of three experiments' results now look like noun failures, not grammar failures.**

**2. Does prior observation increase what an identical later frame communicates?** **Not tested.** Gate 2 was cancelled because its receiver (the machine) cannot be identified even in close-up. Establishing a noun that can't be recognized can't be tested.

**3. Can a directional relationship be understood once its entities are established?** **Not tested** (Gate 3 cancelled).

**4. Can observers tell causation from co-occurrence?** **Not tested** (Gate 4 cancelled).

**5. Which experiments were stopped?**
- Gate 1's three wide conditions;
- Gate 2 (establishing shots);
- Gate 3 (no connector / symmetric / asymmetric / reversed connectors);
- Gate 4 (causal vs co-occurrence);
- the transfer re-run.

Avoided work is recorded in two kinds:

| Kind | What | Size |
|---|---|---|
| Genuinely avoided | Registered calls that were never launched: 10 calls at the measured 22.5k reported tokens each | ~225k tokens |
| Hypothetical (not counted) | Gate 3's connector renders and Gate 4: specified, but never costed to the call | — |

**6. What can future productions reuse?**
- Perceptual manifests for the five props (`knowledge/perception/*.json`), kept separate from geometric visibility:
  - tested conditions, successful and failed angles;
  - confusable objects, resolution and lighting requirements;
  - sample sizes.
- Rules from this experiment:
  - Name the nouns with one cheap identification sheet (~22k tokens) before any relationship test.
  - The production look (320×180) loses fine structure: gear teeth become bumps and abacus beads become lights.
  - The radio is a front-at-night object.
  - Revise the flying machine and the abacus before using them to carry meaning.

**7. Is the studio ready to acquire independent human observations economically?**
- **The infrastructure is ready, and inactive.** The human page (protocol 0.5) adds:
  - a SHA-256 observation receipt with timestamp and production/version ids;
  - an optional payout address, kept apart from the answers, with no purchase or wallet required;
  - incentivized and organic sessions flagged and reported separately;
  - spontaneous feedback recorded before targeted questions, as before.
- **Rewards** (`rewards/config.json`) are switched off:
  - `active: false`, all amounts null;
  - caps for retroactive replication, plus a separate intervention-validation reward;
  - payment never depends on ratings, sentiment or agreement;
  - feedback stays private until independently replicated;
  - no smart contracts or tradable instruments.
- **`rewards/ledger.py`** checks completion only. Two synthetic sessions with opposite ratings were both eligible; incomplete and duplicate sessions were not. It records later corroborations, and it never sends funds: with rewards active it only writes a batch for you to authorize.
- **The cheapest first paid task is now obvious: identification stills.** They carry no song, so they can be hosted without publishing the audio. People would answer the question Gate 1 just asked models: what is this object? That calibrates the observer cheaply. Full-film tasks still carry the song, which you have kept private.
- **Activation needs your decisions:** reward amounts, a funded authorization per batch, and where to host.

## Part-level staging (independent of the gates)

- **Named interaction targets** are now in the asset manifests:
  - radio dial and switch (left knob);
  - candle wick;
  - all 20 abacus beads, each with the tally at which it slides;
  - the door handle side.
- **Verdicts:** `checks8.py` distinguishes *operates part* / *touches parent* / *no visible agent*.
- **Labels:**
  - an independent verifier with a different hand model computed part positions itself;
  - disagreements were resolved against the geometry before any run;
  - one case was declared invalid before the run.
- **Results:**

  | Set | Score |
  |---|---|
  | Development | 4/4 (one development case re-staged) |
  | Held-out | **5/8 valid: fails the registered 7/8** |

- **Misses, preserved:**
  - **Bead identity needs hand height.** The figure's hand is modelled at a fixed height, so bead rows 0.07 m apart cannot be separated. The same flaw made one case invalid.
  - **Two door cases sit between thresholds.** The reference policy uses 0.30 m and the check 0.35 m; those cases measured my thresholds, not the staging. Held-out stagings should sit clearly away from thresholds.
- Experiment 7's registered 9/10 is untouched.

## Predictions

- E1 (radio) and E5 (low-poly ≥ pixel) held.
- E2, E3, E6, E8 and P9 missed.
- E4 and E7 were not tested.

## Cost

| Item | Cost |
|---|---|
| Observation | 157,989 reported tokens in 7 calls (4 close-up conditions, 2 confirmations, 1 diagnostic) |
| Render | ~250 s |
| Directing | Unmeasured |
| Avoided by stopping | ~225k tokens |

**Before the observers ran, my own look at the sheets caught two camera mistakes.** The abacus close-up missed the abacus, and the machine was seen edge-on. I re-aimed the machine; the abacus close-up still missed and was excluded. A diagnostic camera also ended up under the floor; those views were dropped before observation.

## Unresolved

1. **Revise the ornithopter and abacus assets**, then re-run Gate 1 for them alone (one sheet each).
2. **Gates 2–4** in order, once the nouns pass.
3. **Transfer and teaching economics** stay unresolved until Gate 3 passes.
4. **Hand height in the staging model**, for bead- and knob-level parts.
5. **No human data yet.** A paid identification-stills task is ready to activate on your decision.
