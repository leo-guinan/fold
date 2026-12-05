# Directing knowledge (conditional, evidence-backed)

Hypotheses about techniques in a specific context: what was observed, what else could explain it, what it cost and how sure we are. None of these is a rule. Source experiments: `studio/eval/experiments/` (Experiment 2) and `studio/eval/exp3/` (Experiment 3). Retrieval: `studio/eval/exp3/retrieve.py <production>`.

## cause-before-effect-two-shot

**Technique.** Show the agent acting and the effect, in one frame, before the effect is anything else's to explain (C3: walk to the radio → reach → radio wakes; profile two-shot)

**Context.** First Light, 21 s, maquette figure, stills-based observers; effect previously shown alone (push-in on the radio)
**Function.** make a causal link legible
**Observed.** Supported. 4/4 pairwise judges cited it ('the cause of the machine's activation is legible'); graded causal propositions 0.42 → 0.58; the sequential observer said 'reaches out to it and switches it on'.
**Side effects.** It replaced the intended dawn → radio link with a figure → radio link: FL11 ('broadcast because day has come') fell from 0.75 to 0 in the sequential observer. A legible cause can displace an intended subtler one.
**Confounds.** shot count rose 6 → 8; several changes shipped together; this one can't be isolated; maquette slides rather than walks
**Cost.** no new assets; same render time per frame (draft ≈ 3.6 s/frame)
**Confidence.** moderate (consistent across 4 judges and 2 graders; one film)
**Next.** Isolate C3 alone; and test a version where light reaches the radio as the figure switches it on, to keep both causes
**Later evidence (exp3).** Exp3: replicated in First Light variants B and C (figure → radio stated clearly by 6/6 observers). Transfer to The Ornithopter (one reach per bar while parts appear) did not read as building: the still-frame judge saw parts appear beside him. The hypothesis needs agent and effect touching in the same frame, not just coinciding in time.

## on-screen-minor-event

**Technique.** Move a minor event on screen in a medium shot instead of letting it happen between shots (C2: candle put out as daylight reaches the desk)

**Context.** First Light; event previously happened off screen
**Function.** transmit a small state change
**Observed.** Partly supported. Candle-out went 0.00 → 0.58 (graded, whole film). The Workbench preview didn't show it (no flame light): both gate judges read the gesture as 'writing'.
**Confounds.** the gesture is a generic arm raise; it reads as writing without the flame dying
**Cost.** 0 assets; one shot
**Confidence.** moderate for the draft; the preview is not a valid gate for light-carried events
**Next.** Gate light-carried events on a low-resolution Cycles render, not Workbench

## face-the-camera-for-reaction

**Technique.** Turn the character towards the camera for an emotional beat (C7: figure turns to the room and raises his arms)

**Context.** maquette without a face; original showed the reaction from behind
**Function.** make a reaction legible
**Observed.** Partly supported: 'arms raised' 0.50 → 0.75 (graded); the sequential observer saw arms 'slightly bent/raised' but no joy.
**Confounds.** the reach channel lifts the arms forward, not up; no face
**Cost.** 0 assets
**Confidence.** low to moderate
**Next.** A pose that reads as celebration (arms up), or a rig with an expressive head; test the same beat from behind vs from the front

## reveal-pan-to-link-objects

**Technique.** Pan from a known object to an unknown one to place it and link them (C4: radio → abacus reveal)

**Context.** abacus asset reads as a board of lights; reveal turned slowly (85% of a 2.5 s shot) after a faster version made judder
**Function.** geography + causal link (radio → count)
**Observed.** Not supported. FL6 (counting) fell 0.33 → 0.17 (graded) and 0.50 → 0 (sequential). Observers placed the board in the room ('pans past a window to a slanted desk and a board of dots') but didn't read counting. The technical check flagged 10 frames of fast-pan judder.
**Confounds.** slowing the turn left the abacus settled for only the last ~0.4 s; asset legibility: a solid board with beads on invisible rods
**Cost.** 0 assets, but 221 s extra render for the slower re-take
**Confidence.** moderate that this execution failed; says little about reveals in general
**Next.** Hold on the abacus for at least 1.5 s after the pan; separately, make the abacus asset legible (rods, depth) — direction alone can't fix an unreadable asset
**Later evidence (exp3).** Exp3: L0 flags this deterministically (dwell 0.38 s, judder risk in Director's Cut shot 5) at no model cost.

## withhold-the-payoff

**Technique.** Don't show the effect during the build-up (C5: no rings during the 'waiting' shot; rings start on the broadcast downbeat)

**Context.** in the original, rings were already active during the signal section
**Function.** anticipation
**Observed.** Weakly supported: the sequential observer predicted at shot 6 that 'a signal is being received or transmitted' and the next shot 'may show the signal travelling'; pairwise judges favoured the cut on anticipation 4/4.
**Confounds.** anticipation judged from stills
**Cost.** 0
**Confidence.** low
**Next.** Measure predictions at the boundary before the payoff in both versions with ≥ 3 sequential observers

## effect-onset-at-the-beat

**Technique.** Make an audio-reactive effect bright at its birth, not at its peak size (C6: rings born at 1.4× instead of 0.4×)

**Context.** rings brightened the frame only as they grew; measured from pixels
**Function.** perceived sync
**Observed.** Supported (measured): picture response to the kick 167 ms late (BT.1359 unacceptable) → 0 ms (undetectable). No judge could see this (stills, no audio).
**Confounds.** none identified
**Cost.** 0
**Confidence.** high for this effect and frame rate
**Next.** Audit every audio-reactive effect with the pixel-latency check
**Later evidence (exp3).** Exp3 transfer: confirmed on The Ornithopter. Rings born large made the picture answer the kick (undetectable lag); the original and the knowledge-free revision showed no visible response. Confidence: high.

## exclude-unpaid-distractors

**Technique.** Keep things out of the opening frame until they pay off (C1: workbench gears excluded from the opening wide)

**Context.** original opening made observers expect the 'golden heap' to matter
**Function.** focus attention, avoid dangling expectations
**Observed.** Inconclusive: the golden heap disappeared from confusion lists, but gears (FL9) rose only 0.42 → 0.50.
**Confounds.** gears appear only in the last 2 s
**Cost.** 0
**Confidence.** low
**Next.** Show the gears earlier in a context that explains them

## over-the-shoulder-small-foreground

**Technique.** Over-the-shoulder with the character as a cropped foreground shape (original shot 4)

**Context.** maquette without a face; foreground crop at the frame edge
**Function.** show who is watching
**Observed.** Failed in this context: observers read the figure as 'a lampshade or pot'. Anticipation and 'someone listening' did come across.
**Confounds.** maquette readability; crop size
**Cost.** 0
**Confidence.** moderate for this context only
**Next.** Same move with the head larger in frame; don't generalise to over-the-shoulder shots as a class

## preview-gate

**Technique.** Gate a revision on blind pairwise judges comparing Workbench previews before rendering the draft

**Context.** Experiment 2
**Function.** cheap validation
**Observed.** Supported as a direction check: the preview gate (2 judges, 174k tokens, 304 s of preview render) predicted the draft verdict (4/4). It missed what depends on light (the candle).
**Confounds.** one experiment
**Cost.** ≈ 5 min of preview render + 2 judge runs, against ≈ 30 min of draft
**Confidence.** moderate
**Next.** Repeat on The Ornithopter; add a low-sample Cycles thumbnail gate for light-carried events
**Later evidence (exp3).** Exp3: a glimpse-tier (lighting-aware) blind judge ranked both Ornithopter revisions below the original. That stopped two drafts (about 80 min of rendering) before they were made. One judge, confidence 0.5.

## motivation-is-inferred-on-demand

**Technique.** Rely on the time of day (dawn) to motivate a character's action

**Context.** First Light variants B and C; still-frame sequential observers with non-leading probes
**Function.** higher-level cause (why now)
**Observed.** Under a cued question ("why did things happen when they did?") 2/3 to 3/3 observers said morning prompted him. No observer formed it while watching (acquired 0/12), and none put it in a summary (salient 0/12). The link is built when asked, not held while watching.
**Confounds.** the probe may construct the answer it measures; 3 observers per film
**Cost.** 0 to produce; ~1.4M tokens to measure
**Confidence.** moderate
**Next.** If the motivation must be held unprompted, show him reacting to the light (look, pause) before he acts. Test that against the current version, with salience as the measure.

## light-on-a-glowing-object-reads-as-its-glow

**Technique.** Show "the sun reaches the device" with a warm spot light on a device that is about to glow

**Context.** First Light variants A and C: spot beam on the radio before it lights up
**Function.** make the light a visible cause
**Observed.** Failed. 0 of 6 observers clearly saw the sun reach the radio (CX1 0–0.17). L1 read C as "the radio glows more strongly". Light on a self-lit object reads as the object's own light.
**Confounds.** no visible shaft or source in frame; stills only
**Cost.** 0 assets; ~20% slower render per frame
**Confidence.** moderate
**Next.** Make the source visible (a shaft through the window, a sunlit patch crossing the floor) and the light reach the object before it glows. Gate at glimpse tier with an L2 question.

## removing-the-agent-invites-confabulation

**Technique.** Show a device waking on its own while a character is nearby (variant A)

**Context.** First Light variant A: the figure stays at his desk, partly in frame
**Function.** non-agent cause
**Observed.** Observers offered the figure as a possible cause anyway: 2.33 false radio explanations per transcript, versus 0–0.33 elsewhere. The intended cause (sunlight) was rarely given. Without a legible alternative, viewers fill the gap with the nearest agent.
**Confounds.** the beam itself was illegible (see above)
**Cost.** 0
**Confidence.** moderate
**Next.** Keep the agent out of frame when something else is the cause, or make the other cause legible first.

## fixing-motion-flags-without-observation

**Technique.** Revise shots to remove L0 motion flags (fast reveal, fast orbit) without checking what the old shots communicated

**Context.** The Ornithopter: both directors replaced the wide reveal and fast orbits with slower, tighter moves
**Function.** remove judder
**Observed.** Both revisions lost geography and legibility (the room is never shown whole; gears and machine smaller). The blind judge preferred the original. L0 measures a defect stills can't see; it says nothing about what the shot was doing.
**Confounds.** one judge, stills only, confidence 0.5; judder itself is invisible to that judge
**Cost.** 2 plans (~205k tokens) + 2 glimpse renders
**Confidence.** low to moderate
**Next.** Slow a move down while keeping its framing: same start and end, longer duration or eased. Compare with L0 and an L2 question about what the shot shows.

## observer-sampling-aliasing

**Technique.** Sample frames for still-frame observers on a fixed 0.5 s step

**Context.** The Ornithopter: wings driven by sin(2π·flap), one flap per beat at 120 BPM
**Function.** observation design (not directing)
**Observed.** Every sample showed the same wing pose, so "the wings beat" was lost by every observer in Evaluation v0.1. Both directors then changed the film to suit the observer. Fix the observer instead: the Experiment 3 libraries sample every 11 frames.
**Confounds.** none identified
**Cost.** 0 (L0 detects it)
**Confidence.** high
**Next.** Run the L0 aliasing check before any still-frame evaluation; never change a film only for a still-frame artefact.


## Experiment 5 (Systematic Cinematic)

- **frame-snapped-cuts** — Without it, 18 cuts showed the previous shot's camera for one frame (cut time fell between frames). L0 found it in the spec before the final render.
- **camera-inside-the-room** — One preset sat inside the left wall; wide cameras sat above the beams. inroom.py now catches both.
- **night-needs-dark-outside** — A blind observer read the night chorus as dawn (0.35). After R1 (sky 0.2, daylight 0) the same shot read as night (0.85).
- **sparse-frames-miss-the-premise** — Two blind observers on 16 evenly sampled frames got night->day and the door, but not the radio as a source or the room coming alive: the radio reads as a glowing box and the flight falls between samples. Event beats need persistent visual consequences.
- **celebration-at-a-table-reads-as-work** — The observer read 'working with his hands' (0.40): the table hides the gesture and the pose repeats. Step clear of props for a gesture.
- **reach-toward-a-door-is-not-opening-it** — The hand is 0.80 m from the door but the arm crosses the door plane and the swing is too small to see; the observer could not tell. Proximity is not legibility: the effect has to be large and the contact visible.
