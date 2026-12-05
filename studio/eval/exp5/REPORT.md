# Fold Studio Experiment 5: Autonomous Production and Temporal Advantage

**Production:** *Systematic Cinematic*, an original music video for the Future Radio song SYSTEMATIC CINEMATIC (220 s). File: `studio/out/systematic-cinematic/systematic-cinematic-pixel-mv.mp4` (1280×720, pixel look, 24 fps). The song audio is not committed.
**Registered:** `prereg.json` (2026-12-05 13:42Z, before any production work). **Scored:** `RESULTS.json`, `runs2/SCORE.json`.

## Answer to the final question

**Yes, the studio can now make a new piece of entertainment more independently. It is only partly more efficient, and the parts that transferred are mostly mechanical, not perceptual.**

- **Independence.** One human intervention: the song. No creative decision was asked. There were two revisions: one came from a cheap gate observation, the other from the director's own look at the result.
- **What made it possible.** Earlier computation the studio already had:
  - the engine and canon;
  - the per-shot render cache;
  - the event-log `log` export;
  - L0 motion checks (Exp3);
  - the compiled checks and observer manifest (Exp4);
  - the batched Read-only observer agent;
  - the directing knowledge base.

  The checks caught a real shipping defect before the final render: a one-frame camera flash at 18 cuts. The gate observation caught a lighting misreading before a full render, not after it. Before Exp3 to Exp4, both would have cost a re-render or shipped.
- **What failed to transfer.**
  - **Perceptual legibility.** Blind observers recovered only 2 of the 4 story beats from sampled frames (P5 failed). The radio does not read as the signal source, and the room "coming alive" happens in events that sparse frames miss.
  - **Frozen tools assumed a constant-tempo synthetic song.** `technical.py`'s downbeat grid and its "kick" channel broke on a real drifting recording (P3 failed as registered).
  - **The causal-staging check.** The 1.3 m threshold was never tested on a positive case. It measures distance to an object's origin and ignores level changes, so it would have answered the door case wrongly (P4 failed).

## Registered criteria

| | Criterion | Result |
|---|---|---|
| P1 | Whole-song video, no human creative input | **PASS** |
| P2 | ≤ 2 human interventions | **PASS** (1) |
| P3 | Frozen technical.py + checks.py pass | **FAIL** as registered. The downbeat grid and missing kick channel are tool faults; post-hoc v2 passes all six checks (kick 41.7 ms). |
| P4 | Bench v0.2: DET 100% incl. 1.3 m on new scenes; vision ≥ 0.8 | **FAIL**. Vision 13/15 = 0.87 (13/14 with the void case removed). DET 11/11 where it answers. The threshold was untested on positives and would have been wrong on one. |
| P5 | Two blind observers recover ≥ 3 of 4 beats | **FAIL**. Both observers got 2 of 4: night workshop and door to daylight, but not the radio as the source or the room coming alive. |
| P6 | Observation ≤ 200k reported tokens | **PASS** (136,559 total, including setup and evaluation; 45,558 for production) |
| P7 | No new assets | **PASS** (0 new; the room asset revised to v3) |
| P8 | A compiled check catches a defect before the final render | **PASS** (L0 one-frame cut flash; inroom.py camera in a wall) |

## Transfer predictions

| | Prediction | p | Result |
|---|---|---|---|
| T1 | Dwell flag on the first board | 0.6 | Miss. Reveals were avoided up front, so knowledge was applied before the check could fire. |
| T2 | Fast-pan or judder flag | 0.7 | Hit, wrong mechanism. The flag was the cut-sampling bug. |
| T3 | Reach to the radio reads as cause | 0.75 | Hit (0.75 at the gate, 0.80 on the bench) |
| T4 | Dawn through the door is read on a targeted question | 0.55 | Hit. Both blind observers also mentioned it spontaneously. |
| T5 | Rings pass the kick check first time | 0.7 | Miss as registered. The check never ran; v2 passes. |
| T6 | 0 new assets, ≥ 1 new capability | 0.8 | Hit |
| T7 | Observation ≤ 120k | 0.6 | Miss (136.6k). Five calls, each 22–46k, not ~15k. |
| T8 | ≤ 1 revision round, from targeted observation | 0.5 | Miss. R2 came after the final render, from the director. |

4 hits, 4 misses: calibration is about right for the stated p values. The misses cluster where the tools met a real recording and where per-call cost was assumed to be fixed overhead.

## Knowledge transfer: retrieved, rediscovered, new

Only studio-specific findings are counted. General filmmaking knowledge, such as cutting on the beat, is excluded.

- **Retrieved and applied** (from `directing.jsonl`):
  - reveal pans cost dwell;
  - cause-before-effect staging;
  - effects born large on the beat;
  - observer sampling steps that avoid aliasing (used for the bench wings case);
  - fixing a flag without checking what the shot communicated loses meaning.
  - **Value:** T3 and T4 held. T1 didn't fire because the reveal-pan finding had already been applied.
- **Rediscovered:**
  - night lighting has to stay dark outside. This is a variant of "light on a glowing object is misread", relearned at gate cost.
  - level changes are not covered by `cause_precedes`. This was known as post-hoc in Exp4, and it bit here.
- **New:** six entries were added to the knowledge base:
  - frame-snapped cuts;
  - camera inside the room;
  - night needs a dark outside;
  - sparse frames miss the premise;
  - celebration at a table reads as work;
  - a reach is not an opening.

## Benchmark v0.2 and router

There are 17 cases, built only from this production. The observer config was frozen before any model saw them (`observer-config.frozen.json`).

**Coverage:**
- known defect classes: judder, aliasing, null comparison, near-null comparison;
- new ambiguous visuals: celebration, door light;
- unseen causal staging: self-wake, door crack;
- controlled negatives and identical controls;
- outside capability: beat, feel;
- a narrative case: source.

**Vision results:**
- 13/15 correct;
- no wrong causal attributions;
- correct abstentions on beat, feel and source.

**Benchmark error (preserved):** the synthetic cut-flash case was mis-built. Replacing the first frame after the cut with the frame before it makes the cut one frame late; it does not put a frame out of place. The observer's confident "no" was correct for those pixels. I found this by inspecting the miss, and I audited only misses, so the correction is biased in the observer's favour. Both scores are reported.

**Router (frozen exp4 `route.py`):**
- 11 cases routed correctly.
- No route for 4 kinds: time of day, object motion and frame continuity. Vision answered three of those correctly anyway.
- 3 unnecessary escalations: deterministic staging answered self-wake, door crack and door light at 0 tokens, and the router sent them to vision.
- Missed defect classes: cut flash and level-change staging.
- No inappropriate confidence once the void case is removed.
- "Feel" goes to a human: prepared, with no results.

`observers-0.2.json` adds a DET-staging observer and the gaps above. Thresholds were not changed.

## Economics

Infrastructure and marginal costs are kept separate. Token figures are reported harness tokens. Billed and cached costs are not observable here.

**Infrastructure (earlier experiments, not charged to this film):**

| Experiment | Reported tokens |
|---|---|
| Exp2 | ~2.3M |
| Exp3 | 2.04M |
| Exp4 | 1.15M |

Their render ledgers are in `studio/ledger.jsonl`.

**Marginal cost of this film:**

| Item | Cost |
|---|---|
| Observation | 45,558 tokens (setup 14,927 + gate 30,631) |
| Evaluation | 91,001 tokens |
| Preview render | 1,839 s |
| Final render | 7,742 s |
| Revisions | ~600 s compose + ~10 min of lost final |

Directing inference is not metered.

**Avoided work:**

- **Demonstrably avoided:**
  - a full re-render, or a shipped defect, from the cut flash (≈7,742 s);
  - finding R1 after the final rather than at the gate (≈7,742 s, less the ~600 s lost).
- **Probably avoided (no counterfactual board was run):**
  - dwell and reveal defects;
  - ring sync tuning.
- **Omitted without validation:**
  - pairwise and L4 judging (Exp3 spent 1.4M on L4);
  - any human evaluation.
- **Newly required:**
  - beat refinement for a drifting recording;
  - room v3 door rig;
  - the mv render tier with pixel_samples;
  - inroom.py;
  - frame-snapped cuts;
  - the compose option without section captions;
  - technical.py v2 (beat list, low channel);
  - the studio `log` command.

## Human calibration

There are no human results. This is a stated limitation, and model preferences are not used as a substitute. The film is in the rating interface at `human/index.html?mv`, with the question "Would you watch another film from this studio?" (protocol fold-human-0.2).

## Unresolved bottlenecks

1. **Story beats need a persistent visual state.** The premise depends on events (the signal, the flight) that leave no trace in a frame. This is the main artistic risk.
2. **`cause_precedes`** needs surface distance and level-change coverage, and a positive test of the threshold.
3. **`technical.py`** should use the song's beat list and named onset channels by default. Freeze v2 for the next experiment.
4. **Router:** add routes for time of day and object motion to DET-staging, and send causal questions to DET first.
5. **Per-call observation cost** is driven by images, not overhead. Smaller sheets would cut it.
6. **The celebration and door beats** are illegible and should be restaged in a revision.
7. **No human evaluation; directing tokens are unmetered.**

## For Leo

- The end card reads "THE FUTURE / is a production". There is no song credit line and no on-screen lyrics. Add a credit if you want one.
- The mp3 is gitignored and not published.
