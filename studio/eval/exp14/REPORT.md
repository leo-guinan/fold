# Experiment 14 — Independent Adjudication (and the physical-interaction kit)

Model observers only (Claude Sonnet). n = 1–2 per cell, exploratory. No human observations have been collected across 14 experiments; that remains the main limitation.

## Research arm: STOPPED at a registered prerequisite
**New look-alike pair:** a procedural closed book and a small wooden box, with the same footprint and the same dark top.
- **Distinguishing structure:** page edges and a rounded spine, against a lid seam, brass clasp and hinges.
- **Distinguishing context:** an inkpot and quill beside the book, against an iron key beside the box.

| gate | result |
|---|---|
| G1: clear-view identity | **PASS 2/2**: "closed book" (.95), "closed lidded box" (.80) |
| G2: restricted top view is ambiguous | **PASS**: "same kind" |
| G2: side view discriminates | **FAIL ×2** under the registered rule. Both observers answered "same kind", but both described the right difference ("page edges" against "a clasp/label"; "more like a box" against "a book with visible pages") |

Because of the failed gate, the architectures (persistent, independent, combined, adjudicated) and the enforced-invalidation test were **not run**. Questions 1–5 are unanswered for this pair.

The failure is in my gate, not the evidence. "Same kind?" had no fixed level of abstraction: "flat closed rectangular object" makes book and box the same kind. The fix is to register the discrimination gate at the identity level ("name each object") before running. The pair, the files and the protocol are ready.

## Production arm: minimal physical interaction (built and validated)
**New, with v1 preserved:**
- `prop/rope`
- `prop/hook`
- `char/maquette-leonardo-v2`: one arms channel covering down, carry and overhead support, plus hands
- hand-locked placement computed from the arm geometry
- attach/detach: the rope taut to the machine, then a dangling stub

**Per-action check:** 5 of 6 actions were named correctly in isolation. The set-down frame read as "falling", and one repair fixed it.

**Gate 4 physical prerequisite: PASS.** Two independent observers each established:
- the machine hanging on the rope;
- Leonardo supporting it with a raised arm;
- the rope released and Leonardo taking the weight;
- the machine lowered in stages ("easing it down");
- the machine set on the floor and released.

Both named Leonardo as the cause (.70 each). This is the first legible physical intervention in Experiments 12–14.

## Gate 4: symbols against a legible physical cause
| connector | cause reported | what the arrow was taken to mean | confidence |
|---|---|---|---|
| none (baseline: the two prerequisite observers) | Leonardo | — | .70 / .70 |
| K: consistent, from Leonardo | most likely Leonardo | misread: the source disc looked like the arrow's head; "cannot tell" | .40 |
| X: contradictory, from the radio | the rope releasing, with Leonardo's arm against the machine | correctly read as the radio's signal acting on it, but called "an overlay or a claim rather than something I observed" | .35 |

- **No override.** The misleading symbol didn't override a legible physical cause (0 of 1). The observer recognised the symbol and discounted it as unobserved.
- **But confidence dropped.** Both connectors lowered causal confidence (.70 → .40 and .35). The contradictory one also demoted Leonardo from mover to a supporting arm.
- **Staging flaw:** the consistent arrow's source disc beside Leonardo's head reads as an arrowhead. I found this after observation and didn't re-stage.

## Economics
| | tokens | render |
|---|---|---|
| Pair gates | 88k | 42 s |
| Production validation | 29k | — |
| Gate 4 | 128k | 64 s |
| **Total** | **245k** of the 460k budget | |

Directing, billed inference and physical computation were not measured.

## Final questions
1. **Does independent interpretation generalise beyond the machine and fans?** Not tested: the gate stopped the arm.
2. **Can independent adjudication combine continuity with current evidence?** Not tested.
3. **Can enforced invalidation do better than a promise to revise?** Not tested.
4. **What does validated understanding cost?** Only the gate costs are measured: 88k tokens for this pair.
5. **When should a system commission an independent observer?** Not tested.
6. **Can the studio show physical intervention clearly enough to test symbolic misdirection?** **Yes** (2/2). A misleading symbol did not override it (1/1), but it lowered confidence and shifted the explanation.

## Disclosures
- **Repairs:** two registered repairs, each used once: the side view and the set-down frame.
- **Token booking:** X's tokens were first booked as an estimate, then corrected to the reported figure.
- **Small samples:** n = 1 per symbolic condition and 2 for the prerequisite.
