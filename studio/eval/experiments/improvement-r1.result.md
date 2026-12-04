# Experiment improvement-r1: can the evaluators tell an improvement from a regression?

Registered 2026-12-04T19:06:18Z (before any result). Evaluated 2026-12-04T19:13:32Z.

first-light-r1: shot 4 (12.99–15.49 s) re-boarded. Leonardo turns to the radio and reaches for it; a side-on two-shot holds him and the radio together. Nothing else changes (shots 1–3, 5, 6 are cache hits of the original).

| Criterion (registered) | Pass | Observed |
|---|---|---|
| pairwise_improvement: r1 preferred over the original in both orders | ✅ | ['other', 'other'] |
| pairwise_regression: original preferred over the 'missing' control in both orders | ✅ | ['original', 'original'] |
| pairwise_null: no consistent preference: 'no meaningful difference' in both orders, or opposite preferences in the two orders | ✅ | ['no difference', 'no difference'] |
| absolute_shot4: fewer r1 observers than original observers raise a shot-4 weakness (no new information / repetition / unclear) — original baseline counted from the 3 matched runs | ❌ | 3/3 original vs 3/3 r1 observers raised a shot-4 weakness |
| absolute_causal: mean causal_clarity for r1 ≥ original + 0.5 (on 0–5) | ❌ | causal_clarity 2.00 → 2.00 |
| graded: graded story retained for r1 ≥ original (blind grader, mixed and shuffled with the original's reconstructions) | ✅ | story retained 0.518 → 0.560 |

## Pairwise judges (Opus, stills, both orders)

- **null** (BA): chose **no difference** (confidence 0.97); 0 differences listed; first: {}
- **null** (AB): chose **no difference** (confidence 0.97); 0 differences listed; first: {}
- **regression** (BA): chose **original** (confidence 0.7); 5 differences listed; first: {"t": 5.6, "shot": 2, "X": "Shot 2 cuts straight from the wide room to a static close-up of a table/board with rows of red and green pegs (5.62-7.88 s).", "Y": "Shot 2 is a new push-in on the radio-li
- **regression** (AB): chose **original** (confidence 0.72); 5 differences listed; first: {"t": 5.75, "shot": 2, "X": "Shot 2 is a slow push-in on the radio set (5.75-10.25 s): it starts dim and brown and becomes bright, with the tubes on top glowing and the dial and screen lit, so we see 
- **improvement** (BA): chose **other** (confidence 0.75); 3 differences listed; first: {"t": 13.12, "shot": 4, "X": "Medium-wide framing: the red-robed figure stands at the writing desk (papers, inkwell) with bookshelf behind and the glowing radio apparatus visible to the right; figure 
- **improvement** (AB): chose **other** (confidence 0.7); 4 differences listed; first: {"t": 13.12, "shot": 4, "X": "Close framing on the glowing radio on its cabinet beside a window, with a red rounded shape (cropped, likely the figure's back or a stool) in the left foreground; no char

## Per-dimension scores (original → r1) [model]

- narrative_clarity: [2, 2, 2] → [3, 3, 2]
- causal_clarity: [2, 2, 2] → [2, 2, 2]
- pacing: [2, 2, 3] → [2, 3]
- repetition: [3, 3, 3] → [3, 3, 3]
- emotional_transmission: [2, 3, 3] → [3, 3, 3]
- shot_transitions: [2, 2, 3] → [3, 3, 3]

## Propositions whose verdict changed [graded]

- FL1: original ◐●◐●◐● → r1 ◐●◐●●●
- FL3: original ●●●●◐● → r1 ●●●●●●
- FL6: original ✕○✕○◐◐ → r1 ✕○✕○✕○
- FL8: original ◐◐◐◐○○ → r1 ◐◐◐◐◐◐
- FL9: original ○○○◐○○ → r1 ○◐○◐○◐
- FL11: original ○○○○✕✕ → r1 ○○◐◐○◐
- FL13: original ◐◐◐◐◐◐ → r1 ◐●◐◐✕◐

## Shot-4 complaints

- original j95f1d8c825c2f0db: ['14.62: Shot 4 repeats information already given in shot 2 with no new event.', '14.62: Near-static repeat view of the already-glowing device.']
- original j25b00e3e9e3efd26: ['14.62: Shot 4 repeats the device already seen with almost no change; red foreground object distracts.', '13.12: The red round object in foreground (table, stool or cushion) is ambiguous and not seen clearly elsewhere.']
- original j37859751563046ac: ['13.12: Near-identical frames, little happens', '13.12: The red round object at left and the new angle; the geography is unclear']
- r1 j17bbe1f4e0113a14: ["15.38: Figure's action is small and hard to read at this scale.", "14.62: The figure's gesture is ambiguous: unclear what is being touched or operated."]
- r1 j39e112f1ed2235bc: ["15.38: The figure's gesture is small and ambiguous, so the character's role is weak.", "14.62: The figure's arm gesture is ambiguous: writing, pointing, operating the device, or conducting? It is not connected to the device by contact."]
- r1 j24cbc4fc1e47880d: ["13.12: Figure's action is unclear; low contrast of activity.", "13.12: Figure's action (writing, listening, gesturing) is ambiguous."]
## Reading (written after the results; not part of the registered verdict)

- **Can the evaluators tell an improvement from a regression and from no change?** Yes, when they compare. The pairwise judge preferred r1 in both orders, preferred the original over the regression in both orders, reported no difference between identical copies with no invented differences (confidence 0.97), and placed the difference at shot 4 (13.12 s) without being told where to look.
- **Independent (absolute) scoring did not register the improvement** at n = 3. Shot-4 complaints didn't disappear; they *changed kind*: from "repeats the device, nothing happens" (original, 3/3) to "the figure's gesture is ambiguous: writing, pointing, operating? not connected to the device by contact" (r1, 3/3). Narrative clarity rose (2,2,2 → 3,3,2) and shot transitions rose (2.3 → 3.0); causal clarity didn't move (2.0), because the reach causes nothing visible.
- The registered count-of-complaints criterion was too coarse to see that shift. For future experiments: classify complaints by type (no information / ambiguous meaning / unreadable / repetitive) before counting.
- **Consequence for closed-loop production:** gate revisions on blind pairwise comparison against the previous version, with a null pair and a known regression in the same batch as controls. Absolute scores are too coarse and noisy at this sample size to steer by.
- **Evidence-based next revision (not made):** give the reach a visible consequence. Leonardo touches the radio and something answers (the dial flares, or ON AIR lights on contact), so the gesture reads as cause. This changes shot 4 and possibly the opening of shot 5.

## Cost

Revision render: 223 s (shot 4 only; the other five shots came from cache, 1,758 s avoided). Evaluation: 3 observers 264k tokens; 6 pairwise judges 491k tokens (13–20 s each); 2 graders 196k tokens. The 3 original observers were cache hits (265k tokens avoided).
