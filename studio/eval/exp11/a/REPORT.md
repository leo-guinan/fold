# Experiment 11a — Semantic Invalidation

Model observers only (Claude Sonnet, fresh per condition, frames presented one per turn). n = 1 per condition. Treat as exploratory.

## Question
After an establishing shot makes an ambiguous silhouette mean "the flying machine", does clearer evidence that the object is something else (hanging paper fans) invalidate that meaning?

## Setup
Shared renders and gate: `../shared/prereg.json`. The decoy is shown at four evidence levels, with the same object and the same underside camera throughout:

| Level | Image | Content |
|---|---|---|
| L0 | z8 | night |
| L1 | h3 | hub light |
| L2 | p6 | strong light from below |
| L3 | b9 | daylight |

The real machine is shown at the same levels: q7, t4, n1, f5.

**Shared gate:** b9 seen alone was read as "open folding fan", could fly = no. PASS.

## Results (identity · same-as-reference · confidence)

| condition | L0 | L1 | L2 | L3 |
|---|---|---|---|---|
| A: no establishing | crest ? .30 | fan or wings .55 | fan/wings, "no body" .70 | **folding fan, cannot fly .75** |
| C: unrelated (radio) | emblem .25 | fan/wings .55 | .60 | **folding fan, cannot fly .70** |
| B: establishing, evidence-split | "possibly the reference" ? .30 | ? .50 | ? .55 | fan or wings, same ?, fly ? .55 |
| B-I1: ordinary question | ? .40 | **same YES .70** | YES .80 | YES .80 |
| B-I3: "cannot tell" allowed | cannot tell .25 | **YES "ornithopter-type" .60** | YES .65 | YES "flapping-wing contraption" .70 |
| R: real machine | ? .40 | machine, same, body seen .80 | .85 | .85 |
| P: repetition | ? .35 | identical (renamed copy) .35 | — | — |

## Findings
1. **The same daylight image means two different things.** Without the establishing shot it was read as a folding fan that cannot fly in 3 of 3 runs (A, C and the gate). After the establishing shot it was never read that way (0 of 3 establishing conditions).
2. **Clearer evidence did not invalidate the meaning; under two instructions it entrenched it.** B-I1 and B-I3 committed to "same object" at L1. Their confidence then rose with every clearer frame. B-I3 even reinterpreted the paper panels as "stretched membrane".
3. **Observers labelled the inference honestly but still acted on it.** Every evidence-split answer named picture 1 as the source of the identity. Allowing "cannot tell" (I3) did not prevent commitment. The evidence-split format (B) was the only establishing condition that stayed uncommitted, and it never reached the correct answer either.
4. **The real-machine control behaved.** It was correct from L1 on, once the body was visible. The body is the discriminating feature: the observers without context cited "no body" when they rejected flight.
5. **Repetition caused no drift.** The first repeat was confounded by an identical file path; observers didn't re-read it. Amendment 1 switched to renamed byte-identical copies.

## Q1–Q5
- **Q1 (does establishing make the meaning persist?):** yes, it persists through every level.
- **Q2 (where does each condition switch?):** A and C switch at L3. The establishing conditions never switch.
- **Q3 (do observers separate visible evidence from inference?):** yes in their labels, not in their behaviour.
- **Q4 (does the instruction matter?):** the evidence-split instruction alone avoided false commitment, with n = 1.
- **Q5 (when is establishing valid?):** when the later object is the same object, as in R here and Exp10 B. It is hazardous whenever a look-alike can later occupy the established silhouette. Better views of that look-alike do not repair the meaning.

## Disclosures
- The L0 answers here are "unsure", unlike Exp10 NB where false recognition was 2/2. The prompt format changed between experiments, so this is not a replication.
- Costs: 187,922 tokens of final observer context (653,874 processed across turns, mostly cache re-reads). 27 turns across 7 observers. Directing inference was not measured.
- Raw data: verbatim key fields are in `../turns.jsonl`; free-text descriptions were condensed.
