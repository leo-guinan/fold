# Experiment 12 — The Minimum Distinguishing Observation

Model observers only (Claude Sonnet, fresh per cell, randomised neutral filenames). n = 1 per cell. Treat as exploratory.

## Observation menu
Eight optional observations were rendered for both targets with the same cameras and light:

| # | observation |
|---|---|
| 1 | brighter |
| 2 | higher resolution |
| 3 | hub close-up |
| 4 | side view |
| 5 | straight up, showing the body or its absence |
| 6 | wide daylight view with both objects |
| 7 | the attachment |
| 8 | three moments over time |

**Validation:** all 8 items separate the decoy from the real machine when the two are shown side by side.

## Main comparison
The opening frame for both targets is the night underside view.

| | decoy | real |
|---|---|---|
| A: fixed L1–L3 (3 obs) | **false recognition** .85 | correct .90 |
| B: fixed wide view, both objects (1 obs) | **correct rejection** .80 | correct .82 |
| C: active, 1 obs | asked "brighter" → **false** .75 | asked "brighter" → correct .78 |
| D: active, ≤3 obs | brighter, then hub → **false** .70 | brighter → correct .82 |
| E: cold (no establishing), active, ≤3 obs | brighter, then attachment → **correct rejection** "ceiling fan on a downrod" .80 | hub, attachment, side → flying machine .60 |

## What the observers asked for
- **Active observers with establishing asked for "brighter" first** in 4 of 4 runs. That is more detail within the same scope.
- **Passive observers would have asked for the hub,** to find the reference's red block.
- **Nobody asked for the two views that remove the ambiguity directly:** the wide view with both objects, and the view from below showing body or no body.
- **With establishing, "missing evidence" meant confirming the reference.** Observers wanted to see the red block and the room. Once they had it, they explained absences away by viewpoint. D's hub close-up showed no red and no body, and it still ended "same, the angle hides it".
- **Cold observers asked discriminating questions:** how is it mounted, is there a body, does it move. The cold decoy observer saw a downrod and said "ceiling fan".

## Economics
| | served observations | render | decoy correct |
|---|---|---|---|
| A: fixed reveal | 3 | reused | 0/1 |
| B: one co-visible view | 1 | 2.5 s | 1/1 |
| C, D: active with establishing | 1–2 | ~3 s each | 0/2 |
| E: cold active | 2–3 | ~3 s each | 1/1 |

Active observation was cheaper than the fixed reveal but no more accurate. The cheapest correct route was a director's choice: one co-visible shot.

Higher resolution cost about 23 s of render per view and was never requested. Observer context ran about 25–30k tokens per observer, with little difference between conditions. Inference computation, billed cost and directing were not measured.

## Gate 4: Causal communication (separate arm)
**Legibility: PASS** (hanging high → resting on the floor, .85).

| sequence | cause of the move | confidence |
|---|---|---|
| A: dependent, no connector | cannot tell; the order only suggests a link | .15 |
| B: Leonardo takes it down | cannot be determined; his reach didn't read as an action | .15 |
| C: correct arrow | the radio's signal, flagged as inference | .30 |
| D: arrow contradicting Leonardo | radio or figure, undecided, signal slightly favoured | .30 |

- The arrows doubled the weight given to the depicted cause.
- No observer asserted a cause without visible contact, so the A-sequence answer is the justified one.
- The visible agent wasn't legible as a cause. A clean override test needs a contact pose (hands on the machine) before it can be run.
- Observers also noticed a staging flaw: the half-drawn arrow at t1 pointed at the window.

## Hypotheses
| hypothesis | result |
|---|---|
| H1 more detail in the same scope doesn't resolve the decoy | supported |
| H2 incompatible relationships or structure invalidate the wrong reading | supported where seen: the co-visible view (B) and the downrod (E) |
| H3 active observation is more efficient | **not supported with establishing**; it worked only cold |
| H4 a conflicting symbol introduces a false causal reading | partial: weight shifted toward the radio, no commitment |

## Final questions
1. **Can an observer identify the distinguishing observation?** Cold, yes. After establishing, no: they chose views that confirm the reference, not views that separate the alternatives.
2. **Is active observation cheaper than raising fidelity?** It uses fewer observations, but here it was not more accurate.
3. **Does resolution need detail or scope?** Scope, or a relational check such as the mount. Detail didn't resolve it, even though validation showed the detail views contain the answer.
4. **Can a wrong symbol override visible event order?** It shifts weight. Override was not cleanly testable here because the competing visible cause was weak.
5. **Which mechanisms let a director establish, preserve and revise meaning?** Establish with a reference shot. Preserve uncertainty with dark, partial views. Misdirect with a look-alike after establishing. Reassign with a co-visible two-object shot. Signal relationships with tapered arrows, which observers will check against event order.
6. **What validity conditions should travel with an established identity?** Observers anchored by establishing look for confirmation. They will explain away absent features, so an established identity is valid only while no look-alike can occupy the silhouette.

## Disclosures
- **Placeholder incident:** the Gate 4 legibility prompt went out with unfilled placeholders. The observer read nothing and was then sent the real paths.
- **Amendment 2:** the Gate 4 cause field ("machine") was read as the radio. All four observers got the same clarification.
- **Menu wording:** I wrote it, so item 5 may not say "body" to a reader.
- **Independence:** n = 1 per cell, and the assets and history are shared with Exp11, so the two are not independent.
