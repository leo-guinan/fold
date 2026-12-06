# Fold Studio Experiment 9: Semantic Asset Engineering

**Registered:** `prereg.json` (2026-12-06 17:16Z). This was after the revised assets were built and inspected, and before any observation. The part-level addendum was frozen before its run. **Scored:** `RESULTS.json`. **Experiment 8 frozen:** `experiments/exp8.frozen.json`. It keeps the 5/8 part-level score and records the 10 cancelled calls as *estimated* (~225k) tokens, separate from the 158k actually measured.

## Answer to the final question

**Can the studio build assets that keep their meaning at low resolution?**

**Yes for one of two, so far.** The revised **abacus** is recognised as an abacus at the production resolution:
- 2/2 at night and 1/1 in daylight;
- every observer also said what it is for (counting) and named its parts (beads, rods).

The original was "a dark box" and "a notice board" under the same conditions.

The revised **flying machine** improved only in daylight:
- in daylight, 0/1 → 1/1 ("a flying machine or glider model", "a large flying machine with a fanned, ribbed wing");
- at night from below, where the film shows it, it still fails ("an open book seen low and close").

Gates 2–4 are **not ready to resume**: they need both objects.

**Can human observers economically help validate these representations?**

**Not yet known, because there are no participants.** A standalone task is ready (`fold-recognition-task-0.1.zip`):
- no audio;
- neutral picture names, no identities in any file or image metadata;
- randomised order, with one asset version per participant;
- each picture asks for own words, confidence, features and alternatives;
- a receipt, and private answers.

Hosting, answer collection and reward amounts are yours to decide (`HOSTING-AND-FUNDING.md`). Model responses are not standing in for people.

## Registered recognition benchmark

| Object | Original night | Original day | Revised night | Revised day | Gate |
|---|---|---|---|---|---|
| Abacus | 0/1 "dark box" | 0/1 "notice board" | **2/2** abacus | **1/1** abacus | **PASS** |
| Flying machine | 0/1 "ceiling fan" | 0/1 "loom / drying rack" | **0/1** "open book" | **1/1** flying machine | **FAIL** (production condition) |
| Radio / desk (controls) | ✓ | — | ✓ ✓ | — | — |

Scoring followed the registered levels: presence, recognition (functional category, with equivalents), function and parts. Geometric visibility is not scored. Each sheet held one version only, in random order, and observers were never told anything had been revised.

The registered stop rule ended the machine's testing after its first failed night observer. Two confirmation calls were cancelled (~45k tokens, estimated). The abacus confirmation ran on a fresh sheet without the machine, so the stop rule wasn't bypassed.

**Predictions:** S1, S3, S4 and S5 held. S2 (machine at night, p .5) and S6 (both pass) missed.

## Why the machine still fails at night (inspection, no further observers)

From below, against a dark ceiling, only the scalloped wing undersides show. The body, nose and fin are hidden above them, and spiky pale-and-dark slabs read as book pages.

The features that carry its identity are not visible from the angle the film uses. **An asset is recognisable *from somewhere*:** design the silhouette for the angle it will be seen from, or change the staging.

Proposed v3, not built:
- the body visible from below (longer nose and tail past the wings, pale underside);
- a continuous wing outline;
- or stage it lower or side-on at night.

Then re-run only the night gate.

**Two changes were made before observation, after my own inspection**, and are disclosed:
- Both versions are shown at rest. The original diagnostic caught the wings at the top of a beat.
- The wing panels were widened to overlap, because the gaps read as fan blades.

## Semantic levels of detail

One representation was enough for the abacus at both night and day. The machine's failure comes from viewing angle, not rendering style. So there is **not yet a concrete need for multiple representations per asset**, and I did not build a general framework.

What did prove useful is keeping, per asset:
- **stable identity:** asset id plus version, with v1 kept so old productions reproduce;
- **perceptual evidence:** `knowledge/perception/*-v2.json`, separate from the geometry;
- **interaction parts:** in the asset manifest.

## Part-level staging (narrow fix)

**Experiment 8's misses, separated by cause:**
- The two door cases were **policy disagreements**: the references used 0.30 m, the check 0.35 m.
- The bead case was a **representation limit**: the figure's arm has no height channel, so rows 0.07 m apart can't be told apart. It was not an implementation error.

**Fix:**
- one `thresholds.json` used by both the references and the check;
- a designated boundary band (0.30–0.40 m), scored separately;
- a rig-resolution rule: parts that differ only in height below the rig's uncertainty become **"ambiguous part"**, and attribution falls back to the object.

**Results:**

| Set | Score |
|---|---|
| New ordinary cases | **4/4** |
| Boundary cases | 1/2, reported separately (at 0.38 m the two hand models still disagree by ~0.04 m, which is what boundary cases are for) |
| Experiment 8 bead case, post hoc | now "ambiguous part"; Exp8's 5/8 stands |

## Retroactive validation

`rewards/claims.py` records each answer as a timestamped claim on a specific asset version. Later evidence goes in three separate categories:
- organic replication;
- experimental corroboration;
- intervention validation.

Replicated claims stop being private. Model claims are recorded as evidence but are never reward-eligible. Nothing pays out while `active` is false.

**The first record is this experiment's real chain:**
1. Experiment 8's observer called the original machine "a drying rack".
2. Exp8 Gate 1 and Exp9's matched sheet corroborate it (experimental corroboration).
3. The v2 revision was made because of it.
4. A registered blind comparison **partly** validates the revision: daylight improved, night did not.

## Cost

| Item | Cost |
|---|---|
| Observation | 110,829 reported tokens, 5 calls (measured) |
| Cancelled registered calls | ~45k tokens (estimated) |
| Render | ~120 s |
| Directing | Unmeasured |
| Reused | Exp8 stills for the shared radio, bench and desk pictures in the human task |

## Decision on Gates 2–4

**Not ready.** The abacus passes. The flying machine must pass the night production gate first: one v3 build, then one or two observers. Alternatively, change the planned scenes so the machine is shown side-on, where v2 already reads.

## Unresolved

1. Machine v3 for the production viewing angle.
2. The human recognition pilot, which needs your hosting, collection and reward decisions.
3. Human-versus-model calibration, which needs participants.
4. A height channel for the figure's arm, if bead- or knob-level staging matters to a scene.
