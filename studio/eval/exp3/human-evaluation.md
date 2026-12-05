# Human evaluation: a protocol for independent validation (not yet run)

Every observer so far is a model looking at still frames. Experiment 3 found two ways this misleads:
still-frame sampling can hide motion entirely (The Ornithopter's wingbeat was invisible at a 0.5 s step),
and still observers can't judge timing, judder or how picture and music feel together. Human viewers are
the only independent check on those, and on whether model observers' preferences track people's at all.

## What a human session measures

The same four knowledge states as the model protocol (`observe3.py`), so the two can be compared item by item:

1. **Watch once**, full motion with sound, at normal speed. No pausing.
2. **Salient:** "Tell me what happened, in two or three sentences." (typed, before any other question)
3. **Free recall:** "Now list everything you remember, in order."
4. **Cued probes**, one at a time, never naming an object, event or cause: how the light or time of day
   changed; what the figure did; what changed and why; why things happened when they did.
5. **Pairwise** (a second film): "Which of the two did you understand better, and which would you rather
   watch again? Why?" Order randomised per viewer.
6. **Motion check:** "Did anything look jerky, too fast to follow, or gone before you could see it?" with
   timestamps if they can give them. This is what L0 predicts (`motion.py`) and stills cannot test.

Acquired knowledge (what they noticed shot by shot) needs interruption, which changes viewing; collect it
from a separate group who pause at each cut and say what's new.

## Design

- **Blind:** viewers never learn which version is which, or that versions exist until the pairwise step.
- **Between-subjects** for recall (each viewer sees one version first), within-subjects for pairwise.
- **Sample:** 8 viewers per version detects a 0.4 difference in a proposition's recall rate only roughly;
  treat early sessions as calibration of the model observers, not as verdicts.
- **Grading:** the same propositions and the same blind grader prompts as `grade3.py`, so human and model
  transcripts are scored identically; a second human grader on a 20% sample to check the model graders.
- **Consent and privacy:** viewers' responses are stored without names; no recording of faces or voices
  unless they agree to it.

## What it would cost, and what it would buy

About 10 minutes of viewer time per session, plus recruiting. Nothing here is automated, and the
studio's operating constraints say to minimise human attention, so this is a periodic calibration, not a
per-revision gate: run it when the cascade's cheap levels and L4 disagree, or once per new kind of
change (motion, music, light), and record the result as evidence for or against the model observers.

## First questions it should answer

1. Do people see the beam of morning light in First Light variant C as sunlight, a lamp, or the radio's own glow?
   (Model observers read it as the radio's glow; that may be a still-frame artefact.)
2. Do people see the Director's Cut shot 5 reveal judder that L0 predicts, and do they read the abacus?
3. Does the original Ornithopter's wingbeat read as flapping in motion? (Stills cannot show it.)
4. Do people's pairwise preferences agree with the model judges' on the decisions already made
   (First Light r1, the Director's Cut, the Ornithopter revisions)?
