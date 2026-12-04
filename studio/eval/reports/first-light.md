# Evaluation: first-light

## Technical validation [measured]

**lowpoly-draft**: ✓ No shot too dark to read (mean luma ≥ 0.08); ✓ Every cut on a downbeat (within one frame); ✓ No shot repeated verbatim; ✓ Output matches the spec'd edit frame by frame; ✗ Picture answers the kick within ITU-R BT.1359 detectability (+45/−125 ms), from pixels — {"sound_advanced_ms": 166.7, "bt1359": "unacceptable", "response": 0.00592, "baseline": 0.00127, "onsets": 14, "resolution_ms": 41.7}; ✓ Every appearance or disappearance has a cause in the log (object permanence)

**pixel-draft**: ✓ No shot too dark to read (mean luma ≥ 0.08); ✓ Every cut on a downbeat (within one frame); ✓ No shot repeated verbatim; ✓ Output matches the spec'd edit frame by frame; ✗ Picture answers the kick within ITU-R BT.1359 detectability (+45/−125 ms), from pixels — {"sound_advanced_ms": 166.7, "bt1359": "unacceptable", "response": 0.00775, "baseline": 0.00148, "onsets": 14, "resolution_ms": 41.7}; ✓ Every appearance or disappearance has a cause in the log (object permanence)

**lowpoly-preview**: ✓ No shot too dark to read (mean luma ≥ 0.08); ✓ Every cut on a downbeat (within one frame); ✓ No shot repeated verbatim; ✓ Output matches the spec'd edit frame by frame; ✗ Picture answers the kick within ITU-R BT.1359 detectability (+45/−125 ms), from pixels — {"sound_advanced_ms": 166.7, "bt1359": "unacceptable", "response": 0.00165, "baseline": 0.00033, "onsets": 14, "resolution_ms": 41.7}; ✓ Every appearance or disappearance has a cause in the log (object permanence)

## Intended vs perceived narrative [graded]

| Proposition | Type | On screen in shots | lowpoly/draft shots visual sonnet | pixel/draft shots visual opus | lowpoly/draft shots av opus | lowpoly/draft shots visual opus | lowpoly/draft sparse visual opus | lowpoly/draft events visual opus | lowpoly/draft shots visual opus | lowpoly/preview shots visual opus |
|---|---|---|---|---|---|---|---|---|---|---|
| FL1 The place is an old workshop or study: a desk, tall bookshelves, a rad | setting | 1, 6 | ●● | ◐◐ | ●● | ●● | ●● | ●● | ●● | ●● |
| FL2 It begins at night or in darkness, lit by a small candle on a desk. | literal | 1 | ◐◐ | ●● | ◐◐ | ◐◐ | ◐◐ | ◐◐ | ◐◐ | ✕✕ |
| FL3 Dawn comes: light through the windows grows until the room is bright. | change | 1, 2 | ◐● | ●● | ●● | ●● | ●● | ●● | ●● | ✕✕ |
| FL4 The radio wakes up: its valves and dial begin to glow. | change | 2 | ●● | ◐◐ | ●● | ●● | ●● | ●● | ●● | ○◐ |
| FL5 The candle is put out once daylight has come. | change | never | ○○ | ○○ | ○○ | ○○ | ○○ | ○○ | ○○ | ○○ |
| FL6 Beads on an abacus are moved one at a time, counting. | change | 3 | ◐◐ | ○○ | ○○ | ○○ | ○○ | ◐◐ | ○○ | ○○ |
| FL7 Rings or waves rise from the radio's antenna: something is being broad | change | 5, 6 | ●● | ◐◐ | ●● | ●● | ◐◐ | ●● | ●● | ●● |
| FL8 The robed figure raises his arms. | change | 6 | ○○ | ○○ | ○○ | ◐◐ | ○○ | ◐◐ | ◐◐ | ○○ |
| FL9 Gears on the workbench turn. | change | 6 | ○○ | ○○ | ○○ | ○○ | ○○ | ○○ | ○○ | ○○ |
| FL10 The rings come from the radio: the radio being on is why they appear. | causal | 5 | ●● | ○○ | ●● | ●● | ◐◐ | ◐◐ | ●● | ◐● |
| FL11 The broadcast starts because day has come (a morning broadcast begins) | causal | 1, 2, 5 | ✕✕ | ○○ | ○○ | ○○ | ○○ | ○○ | ○○ | ○○ |
| FL12 Order: darkness → dawn → radio warms up → counting → rings/broadcast → | order | 1, 2, 3, 4, 5, 6 | ●◐ | ●◐ | ●◐ | ●◐ | ●◐ | ●◐ | ●◐ | ◐✕ |
| FL13 Mood moves from quiet, dark and still to warm and celebratory. | mood | 1, 5, 6 | ◐● | ◐◐ | ◐◐ | ◐◐ | ◐◐ | ◐◐ | ◐◐ | ◐◐ |
| FL14 One robed figure is the main character; he sits at the desk and watche | character | 1, 4, 6 | ◐◐ | ◐◐ | ◐◐ | ◐◐ | ◐◐ | ◐◐ | ◐◐ | ◐◐ |

● transmitted ◐ partial ✕ distorted ○ lost; two symbols per cell = Opus grader, Sonnet grader.

## What blind observers reported [model]

**lowpoly/draft, shots, blind-visual (sonnet)**: mood — Quiet and dim and mysterious at the start, becoming warm and hopeful, with wonder in the final ring shots and a calm ending. This is interpretation from lighting and colour.
- Strongest: 5.75-10.25 s Clear transformation of the device with a steady push-in; 15.62-17.88 s The ring is a new visual event and creates curiosity; 0.25-3.54 s Dark to warm reveal is readable
- Weakest: 10.62-12.88 s Almost static, unclear subject; 13.12-15.38 s Near-identical frames, little happens
- Confusing: 10.62-12.88 What the board of red and green dots is and how it relates to the device; 15.62-17.88 What the ring is, what produces it, and why the camera tilts; 5.75-10.25 Why the device changes colour; whether it is lighting or the device turning on

**pixel/draft, shots, blind-visual (opus)**: mood — Interpretation: begins quiet and dim, cool, perhaps lonely or pre-dawn (0.25-1.92); warms to a calm, cosy, glowing interior (3.54 onward); a mildly reverent or magical note as the box glows with flame-like lights and a halo appears at the ceiling (7.25-17.88); ends settled and calm on the wide warm room (20.83). Overall: dark to warm, stillness to quiet wonder.
- Strongest: 3.54 s Clear, readable transformation from blue dark to warm light; establishes the room and character.; 10.25 s Box glow at its peak with three flames on top; striking, warm focal image.; 17.88 s The ring of light at the ceiling is a new, intriguing element.
- Weakest: 12.88 s Shot 3 is static and hard to read; the dot panel shows no change and its subject is unclear.; 15.38 s Shot 4 repeats the box with no visible change; little new information.; 1.92 s Figure tiny and murky; the opening is dim and grainy.
- Confusing: 5.75 What the box is (oven, TV, shrine, cabinet, screen) is unclear; the red rectangle on its front at 5.75 is unexplained.; 7.25 Why it begins to glow and what the three small flames are (candles?) is not shown.; 10.62 The panel of red and green dots and the white/blue slab are hard to identify; how this spot relates to the rest of the room is unclear.

**lowpoly/draft, shots, blind-av (opus)**: mood — Interpretation: quiet, still and slightly lonely at the start (dark blue room, small figure, 0.25 s), warming into a calm cosy morning (3.54–5.21 s), a gentle build of anticipation as the device warms up (5.75–10.25 s), a pause (10.62–15.38 s), then a lift of wonder or release as the ring rises and spreads (15.62–17.88 s), settling back into calm warmth with the figure (18.12–20.83 s).
- Strongest: 3.54 s The dark-to-warm lighting change is clear and attractive; lands within the soft intro (S1).; 10.25 s End of the push-in: device large, tubes bright, sense of something about to happen.; 17.12 s The ring expanding with a tilting camera is the most dynamic image, and it coincides with the entry of lead and snare at 15.49 s.
- Weakest: 11.38 s Shot 3 is static and ambiguous; the subject (light panel) is not connected to anything else seen.; 14.62 s Shot 4 re-shows the device with nearly no change for about 2.5 s, just before the climax.; 18.12 s The figure is foregrounded but shows no action or reaction, so the climax has no human payoff.
- Confusing: 10.62 Shot 3: it is unclear what the pale table/bed with a dark stripe is, where this corner is in the room, and what the red/green light panel does. No change happens in it.; 13.12 The red rounded object in the foreground is ambiguous (stool, tablecloth, lampshade?), and the shot repeats the device from shot 2 with no new event.; 15.62 What the ring is (signal, halo, light fixture) and whether it is diegetic is not established.

## Musical coherence

[measured] See the kick-response check above (picture vs onsets, from pixels; cuts vs downbeats).

[model, from audio features, not listening] music_sync 4 — Every cut (≈5.5, 10.5, 13.0, 15.5, 18.0 s) falls on a downbeat; the drums/bass entry at 5.49 s coincides with the cut to the device, and the lead+snare entry at 15.49 s coincides w; emotional_av_alignment 3 — Soft pad intro aligns with the quiet dawn; the groove entry with the device focus; the fullest section (lead+snare, S3) with the ring climax; the audio drops out at ~20.5 s as the ; music_interpretation 3 — Structure is interpreted: sections map to light-up, device warming, and the ring broadcast; the ring at the lead entry reads as visualising the melody 'going out'. Middle shots mer

## Cinematic quality [model]

lowpoly/draft, 5 observers. Mean (sd); camera movement could not be judged from stills (unavailable for every observer).

| Dimension | Score | Best evidence | Suggested improvement |
|---|---|---|---|
| composition | 3 (0.0) | 0.25 s, 10.25 s, 20.83 s | Use framing in shot 5 that keeps the ring and device together and make shot 3 more purposeful. |
| subject_visibility | 3 (0.0) | 0.25 s, 5.75 s, 15.62 s | Make the figure larger and unclipped; light the key subject. |
| camera_framing | 3 (0.0) | 0.25 s, 5.75 s, 15.62 s | Justify the tilt and the board close-up. |
| lighting | 3.4 (0.5) | 0.25 s, 3.54 s, 10.25 s | Add a visible light source for the initial dim state. |
| color_coherence | 3.8 (0.4) | 3.54 s, 10.25 s, 20.83 s | Keep accents tied to meaning, such as device glow. |
| readability | 3 (0.0) | 0.25 s, 10.25 s, 10.62 s | Make the board's purpose clear and give the ring more definition. |
| visual_hierarchy | 3 (0.0) | 5.75 s, 10.25 s, 15.62 s | Use light and scale to lead the eye in wide shots. |
| stylistic_consistency | 4 (0.0) | 0.25 s, 10.62 s, 15.62 s | None needed. |
| shot_transitions | 2.2 (0.4) | 5.21 s, 5.75 s, 12.88 s | Add an establishing angle before the board and match direction between shots. |

## Predicted engagement [model: a prediction, not a retention measurement]

Strongest moments by shot (observers naming it): shot 1 dawn-wide (5), shot 2 radio-push (5), shot 5 antenna-crane (5).

Weakest moments by shot: shot 3 abacus (5), shot 4 over-leonardo (5), shot 6 pull-out (3), shot 1 dawn-wide (2).

Where attention may decline: 11.38-12.88 s Static board with no change; 13.88-15.38 s Static device again; 11.38 s Static, low-information shot of the panel.; 14.62 s Box shot repeats without change..

## World coherence

- [measured] Object permanence: every appearance or disappearance has a cause in the log; deliberate changes: none besides effect nodes.
- [model] world_coherence 3.2 (n=5).

## Improvement opportunities (closed-loop ready)

Grouped by shot and likely responsible component (a keyword heuristic, to be confirmed). Findings without a timestamp are kept in findings.jsonl as unlocated and left out here. The number of independent observers who raised it is a rough signal of how robust the finding is.

| Shot | Interval (s) | Component | Observers | Example | Partial re-render |
|---|---|---|---|---|---|
| 4 | 12.99–15.49 | camera | 6 | Shot 4 repeats the box with no visible change; little new information. | shot 4 only |
| 1 | 0–5.49 | lighting | 6 | Whether the lighting change is time passing or someone turning on lights is ambiguous. | shot 1 only |
| 3 | 10.49–12.99 | camera | 5 | Shot 3 is static and hard to read; the dot panel shows no change and its subject is unclear. | shot 3 only |
| 6 | 17.99–21.0 | asset | 4 | The figure appears large at the frame edge and its action at the desk is unreadable | shot 6 only |
| 3 | 10.49–12.99 | unknown | 3 | The panel of red and green dots and the white/blue slab are hard to identify; how this spot relates to the rest of the room is unclear. | re-board (changes timing; re-render affected shots) |
| 5 | 15.49–17.99 | lighting | 3 | What the ring is (signal, halo, light fixture) and whether it is diegetic is not established. | shot 5 only |
| 6 | 17.99–21.0 | effect | 3 | The figure never visibly does anything; it is unclear whether they cause, notice or react to the device or ring. | shot 6 only |
| 6 | 17.99–21.0 | camera | 3 | A glowing line across the upper frame and a ring near the ceiling: unclear whether this is the same ring that expanded in shot 5 or a ceilin | shot 6 only |
| 4 | 12.99–15.49 | unknown | 3 | Nearly identical to 13.33 with no new information. | re-board (changes timing; re-render affected shots) |
| 5 | 15.49–17.99 | effect | 3 | The function of the overhead ring is unclear (antenna, chandelier, or something else). | shot 5 only |
| 2 | 5.49–10.49 | lighting | 2 | Why it begins to glow and what the three small flames are (candles?) is not shown. | shot 2 only |
| 5 | 15.49–17.99 | camera | 2 | Tilted framing and the ring of light at the ceiling: unclear whether it is a lamp, a halo, or a supernatural event. | shot 5 only |
| 1 | 0–5.49 | camera | 2 | The figure is very small and low-contrast in shot 1; hard to tell what it is doing. | shot 1 only |
| 6 | 17.99–21.0 | board | 2 | The figure is foregrounded but shows no action or reaction, so the climax has no human payoff. | re-board (changes timing; re-render affected shots) |
| 3 | 10.49–12.99 | asset | 2 | The board of red and green dots and the striped sheet are not placed in the room's geography; unclear what they are or how they relate to th | shot 3 only |

Whole-production weaknesses (dimension scored ≤ 2 by an observer):

- **causal_clarity** (8 observers): The lighting change, the device turning on and the ring appear without a shown cause.
- **narrative_clarity** (7 observers): A dark room brightens, the device activates, a ring appears, then a wide view. The overall point and the meaning of the board and ring are unclear.
- **shot_transitions** (6 observers): Cuts from wide to box are clear, but the cut to shot 3 loses geography (where is the panel?), and shot 5's tilt is disorienting.
- **pacing** (5 observers): Shots run about 2.5-5 s; shots 3 and 4 hold static content too long relative to their information.
- **emotional_transmission** (3 observers): A gentle, cosy waking mood comes through with a slight lift at the ring, but no character emotion is shown, so the arc is weak/generic.
- **repetition** (2 observers): The glowing box is shown in three shots with similar framing, and shot 4 adds no change; the opening/closing wide bookend is purposeful.
- **readability** (1 observers): Room, windows, rug, bookshelf and desk read; the box, the dot panel and the ceiling ring are ambiguous.

## Computational cost

- lowpoly/draft: render 1958 s; evaluation 263,410 tokens over 6 observer runs
- pixel/draft: render 385 s; evaluation 88,154 tokens over 2 observer runs
- lowpoly/preview: render 175 s; evaluation 87,891 tokens over 2 observer runs

## Reliability and limitations

- Observers saw stills; motion, camera movement and sound were not observed. Pacing judgements rest on timestamps.
- Model judgements predict, they do not measure audience response.
- Propositions were written by the same agent that wrote the productions; an independent writer may decompose the intent differently.