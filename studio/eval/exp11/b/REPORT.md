# Experiment 11b — The Cost of Changing Meaning

Model observers only (Claude Sonnet, fresh per condition). n = 1 per condition. Treat as exploratory.

## Primary: Gate 3, Direction — PASS
Each observer saw an establishing pair (radio r5 and machine m3), then three moments of a night wide shot. The scene contained no decoy, and the t0 frame was byte-identical across variants.

| connector | travel reported | basis | cause (confidence) |
|---|---|---|---|
| none | nothing (.25) | order only | cannot tell (.20) |
| symmetric line | radio → machine (.70) | where the line grows from, not its shape; "diamond tip could be a receiving end" | beam reached it (.55) |
| tapered arrow + source disc | radio → machine (.80) | arrowhead + order | beam acted on it (.60) |
| reversed arrow | **machine → radio** (.60) | arrowhead; overrides the radio-lights-first order | "model activates radio" (.35) |

- **Direction comes from the cue:** the arrow and reversed arrow produced opposite answers, each matching its arrowhead.
- **Recognising the objects is not enough:** with no connector, both objects were recognised but no causal story was formed.
- **The flight outcome did not read:** all 4 observers read the machine's mid-air "after" pose as resting on a shelf or pedestal.

## Secondary: correcting a false establishing
Each condition opened with m3 then z8 (the decoy, night). Prior results reused from Exp10: A = NA, B = B 2/2, C = NB, false 2/2.

| | follow-up frame | then the ambiguous frame again (renamed copy) |
|---|---|---|
| D: small detail (h3) | same YES .60 | YES .60 |
| E: clearly lit decoy (b9) | **same YES "machine seen from the end" .65** | YES .60 |
| F: substitution (s7) | ceiling fan = the earlier shape; floor object = the machine; "one object or two?" .60 | **"probably that ceiling fan … may be a different object from the machine" .55** |
| M: misleading red seat (c2) | same YES .75, red block cited | — |
| P: repetition | identical .30 | identical .30 |

| hypothesis | result |
|---|---|
| H11-1 a small detail does not correct | **supported**: it strengthened the false reading |
| H11-2 a clearly lit decoy corrects | **not supported**: the image read as a fan 3/3 without context became the machine here |
| H11-3 a substitution event corrects | **partial**: the meaning moved to "the ceiling fan", but could-fly stayed unsure |
| H11-4 a correction persists | **supported** where one happened (F) |
| H11-5 a misleading detail strengthens | **supported**: .75, the highest of any follow-up |
| H11-6 repetition changes nothing | **supported** |

## The cost of changing meaning
The cheap corrections, one light or a better-lit view of the decoy (about 3 s of render each), failed and deepened the error. Only the narrative correction partly worked: staging both objects in one frame (one restaged shot). It moved the meaning rather than refuting it.

The cheapest option is prevention. Don't establish a silhouette that a look-alike will later occupy. Without the establishing shot, the observers read the decoy correctly at L3.

Costs: 123,827 tokens of final observer context (373,220 processed across turns); Gate 3 took 106,082. Three Exp10 conditions were reused instead of re-observed. Directing inference was not measured.

## Disclosures
- **Amendment 1:** renamed repeats were introduced after observing the path-identity problem. D had one extra same-path repeat before the amendment.
- **Presentation:** Gate 3 frames were shown together; the secondary frames were shown one per turn.
- **Raw data:** verbatim key fields are in `../turns.jsonl` and `runs/`; free text was condensed.
