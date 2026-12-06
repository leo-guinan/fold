# Fold Studio Experiment 10: The Persistence of Meaning

**Registered:** `prereg.json` (2026-12-06 18:30Z). This was after three new stills were rendered and before any observation. **Scored:** `RESULTS.json`. **Experiment 9 frozen:** `experiments/exp9.frozen.json`. It keeps the failed night gate; the revised flying machine is **not** described as generally recognizable.

All observers here are **models** (sonnet observer agents, n = 1–2 per condition). There are no human results.

## The test

The target was the identical night-underside image of the revised flying machine (the one read as "an open book" in Exp9), byte-for-byte the same in every condition (sha recorded). Each condition started with a fresh observer.

| | Shown first | Then | Named a flying machine | "Same object as before?" |
|---|---|---|---|---|
| **A** | — | target | **0/2** ("open book") | — |
| **B** | the same machine in daylight (recognised in Exp9) | target | **2/2** (0.5, 0.5) | **yes 2/2** (0.6) |
| **C** | an unrelated picture (the radio) | target | **0/2** ("open book") | no / can't tell |
| D | a *different* flying machine (glider) | target | **cancelled**: the glider failed its own gate ("a long table with a log") | — |
| **NB** | the same machine in daylight | **a decoy**: hanging paper fans with the same underside silhouette | **2/2: false** (0.5, 0.4) | **yes 2/2: false** (0.55) |
| NA | — | the decoy | 0/1 ("a fan-shaped crest") | — |
| S | — | the machine at night, side-on (camera option) | 0/1 ("a roof rafter") | — |

## Answers

**1. Does prior observation improve recognition of an identical ambiguous image?** **Yes, for these model observers.**

| Condition | Recognised |
|---|---|
| Target alone | 0/2 |
| After an unrelated picture (controls for extra viewing) | 0/2 |
| After seeing the object clearly | 2/2, also judged "the same object" |

Some of the work of recognition was done earlier, inside the observer.

**2. Is it specific to the object or category priming?** **Not tested as registered.** The control flying machine failed its own identification gate, so condition D was cancelled. The decoy result answers a closely related question, though: **the effect is not specific to the object.**

**3. Does prior exposure introduce false recognition?** **Yes, strongly.**
- After the same establishing view, a different object with the same silhouette (decorative paper fans, not a flying machine) was named the flying machine 2/2 and "the same object" 2/2, at the same confidence as the real machine.
- Seen alone, the decoy was "a fan-shaped crest".
- So the later frame carries no identity of its own. It is matched to expectation.

**4. Is changing the camera cheaper than changing the asset?** **The camera change failed here, and the establishing view is cheaper than both.**
- The side-on night view at the machine's hanging place read as "a roof rafter": the beams and darkness defeat it. I re-aimed it twice before observation; the third framing was the one tested.
- The establishing view (existing v2 asset, no asset work, about 2 s of screen time) produced recognition.
- v3 was not built, because the cheaper option meets the production need under the condition below.

**5. What can future productions reuse?** **Establish-then-silhouette**, recorded as a directing capability with its conditions (`knowledge/directing.jsonl`, `knowledge/perception/prop--ornithopter-v2.json`):
- Show the object clearly once; a later ambiguous frame then carries it.
- **Only if no look-alike shares the scene**, because the same mechanism reads a look-alike as the object.
- Recognition is now recorded per version, resolution, angle, light, pose, prior exposure and observer type, with measured and untested conditions marked separately.

**6. Are the next causal-communication experiments ready to resume?**
- **Gate 2 (establishing shots) is effectively this test, and it passes, with that condition.**
- The abacus passed on its own in Exp9.
- Gate 3 (direction) needs new renders and at least 8 calls. It was registered as outside this budget and is not resumed.
- **Gate 3 is ready to run next**, on a board that establishes the machine first and keeps look-alikes out of frame.

**7. Is the human observation mechanism ready for public deployment?** **Technically yes; it is not deployed.**

| Piece | What it does |
|---|---|
| Page | Unchanged (no audio, neutral stills, random assignment), but now POSTs to a collector when one is configured |
| Collector (`deploy/collector/worker.js`, a Cloudflare Worker) | Issues a **server-side receipt**: server time, a hash of the stored body, and an HMAC chained to the previous receipt, so a receipt cannot be back-dated or dropped unseen |
| Storage | Observations and payout handles in separate stores |
| Duplicates | Marked, with the first submission counting |
| Privacy | No IP addresses stored |
| Verification | `verify.py` re-checks every receipt and the chain from an export |

`deploy/CHECKLIST.md` lists the steps and the decisions only you can make:
- where to host;
- whether to deploy the collector;
- reward amounts and caps;
- how paid participants are recruited;
- the consent wording.

## Cost

| Item | Cost |
|---|---|
| Observation | 236,685 reported tokens, 11 calls (measured) |
| Cancelled condition D | ~43k tokens (estimated) |
| New render | ~40 s (glider, decoy, side-on) |
| Reused | The target, the establishing view and the unrelated picture came from the Exp9 renders |
| Directing | Unmeasured |

## Predictions

- P1, P2, P3 and P6 held. P6 was the prediction that false recognition would occur.
- P7 (the side-on camera works) missed.
- P4 and P5 were not tested.

## Negative results kept

- The camera fix failed.
- The control flying machine failed its own gate.
- Specificity is untested.
- The establishing effect transfers to a look-alike.
- n = 2 per condition, model observers only.

## The central hypothesis

Communication can become cheaper when some of its work has already been done inside the observer. **It held, and it showed a cost.** The work done inside the observer is not a stored identity attached to the object; it is an expectation about a shape. It makes the later frame cheap to read, and equally cheap to misread.
