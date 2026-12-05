# Directing knowledge (conditional, evidence-backed)

Hypotheses about techniques in a specific context, with what was observed, what else could explain it, what it cost and how sure we are. None of these is a rule. Source experiments: `studio/eval/experiments/`.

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
