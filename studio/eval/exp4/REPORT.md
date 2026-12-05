# Experiment 4: the minimum viable observer

Budget set before any model call: 1.2M tokens, 0 render-seconds, 0 human minutes (`budget.json`). Used: **1,147,803 tokens,
0 renders**. Experiment 3 is frozen (`studio/eval/experiments/exp3.frozen.json`, 210 files). The freeze records which of its
results were pre-registered (lenient analysis) and which were post-hoc (strict sensitivity). Profiling predictions were
registered before profiling (`profile.prereg.json`), and success criteria before any benchmark case reached an observer
(`criteria.prereg.json`).

**In one paragraph.** The ~85k-token observer is mostly the agent harness, not observation. A general-purpose agent carries
~70k tokens of context before it does anything. The same model in an agent with two tools carries 20k. Images are cheap
(~0.18k per extra small frame), extra turns barely register, and the model size makes no difference. Batching 16 questions into one
minimal-agent call brings an observation to **~3.2k tokens: about 26 times cheaper than an Experiment 3 observer**, with no
loss of accuracy on held-out cases. It is still not under 8.5k *per call*, which is what I registered. Deterministic checks
answered every motion, timing, sync and null question correctly for zero tokens. The vision model got the two motion
questions wrong, and it got both wrong confidently. A router that sends 10 of 23 benchmark questions to deterministic checks
and the rest to model observers answered every scorable question correctly. That result rests on 23 cases, 7 of them
held out, and the manifest's accuracies come from those same cases. **2 of 7 registered criteria passed** (routing missed its cost bar by 1.4 points).

## 1. Why does an observer invocation cost about 85,000 tokens?

The only per-call measure available is the harness's `subagent_tokens`. Calling a model directly fails here: the command-line
client is not signed in inside the container. So these numbers are the context size the harness reports. Cached and uncached
input, reasoning tokens and the billed amount can't be separated.

| Run | Agent | Task | Tokens | Time |
|---|---|---|---|---|
| P0 | general-purpose (all tools), sonnet | reply "ok" | 70,403 | 4.0 s |
| P0h | general-purpose, **haiku** | reply "ok" | 71,049 | 4.8 s |
| P0e | Explore | reply "ok" | 63,342 | 3.3 s |
| **P0s** | **statusline-setup (Read, Edit only)**, sonnet | reply "ok" | **20,069** | 2.8 s |
| P10t | general-purpose | 10 reads of a one-line file | 76,957 | 18.1 s |
| P12s | general-purpose | 1 sheet of 12 frames | 77,266 | 4.2 s |
| S1 | two-tool | 1 frame (320×180) | 25,279 | 3.4 s |
| S12 | two-tool | 12 separate frames | 27,269 | 7.3 s |
| S12s | two-tool | the same 12 as one sheet | 26,191 | 4.1 s |
| S50 | two-tool | 50 separate frames | 33,918 | 19.5 s |
| F0 | fork (inherits this conversation) | reply "ok" | **434,615** | **0.9 s** |

- **~50k tokens of every general-purpose call is tool and listing context:** tool definitions (including connector tools), the
  skill listing (20 KB in a child session's transcript), agent listings and the system prompt. An agent with two tools drops
  71% of it.
- **The model doesn't matter:** haiku and sonnet report the same overhead (71.0k vs 70.4k). It is harness context, not model size.
- **Images are cheap:** ~0.18k per extra 320×180 frame. The first image costs ~5k, which includes the read itself and a longer
  reply. One sheet of 12 frames costs about the same as 12 separate frames.
- **Turns don't multiply the count:** ten tool calls added 6.6k. The figure behaves like final context size, not a sum over turns.
- **Logical size is not compute:** the fork reported 435k tokens and finished in 0.9 s. That is almost certainly a cache read of
  the parent's context. Experiment 3's observers (~90k each) were ~70k of harness plus ~20k of task.
- Experiment 3's "~85k per call, whatever the task" is explained. It was an accounting of context, and most of that context was
  irrelevant to observing.

## 2. What is the minimum viable cost of instantiating a useful observer?

| Configuration | Tokens per call | Per observation | Accuracy |
|---|---|---|---|
| Exp 3 L4 sequential observer (general-purpose) | ~90k | ~90k | — |
| Minimal agent, one case per call (V4) | 27.1k | 27.1k | held-out 3/3 |
| Minimal agent, 7 cases per call (V3) | 35.5k | **5.1k** | held-out 7/7 |
| Minimal agent, 16 cases per call (V1) | 50.7k | **3.2k** | dev 10/12 |
| Deterministic checks | 0 | 0 (CPU 0.2 s) | 18/20 (10/10 motion, sync, null) |

- **The floor per call is ~20k tokens of harness**, reached with the most restricted agent type this session offers.
- I defined an observer agent with only the Read tool (`.claude/agents/observer.md`), but agent definitions load when a session
  starts, so it is untested. The next session can measure it.
- **Batching is the lever:** one call answering 7 independent questions agreed with one-call-per-question on 3/3, at a fifth of
  the cost per question. Haiku showed the batching risk: it copied the same observation text into two cases.
- **K1 and Q7 (≤ 8.5k per call) failed as registered.** Per observation, the cost fell by about 26 times.

## 3. Which observations require intelligence, and which can be compiled into deterministic computation?

**Compiled** (`checks.py`, `det.py`; directing knowledge classified in `studio/knowledge/compiled.json`):

| Check | From | Result on the benchmark | Vision observer on the same question |
|---|---|---|---|
| Camera judder / velocity | hfov/3, 7-second rule | 2/2 | **wrong**: said "small and even" on a 46°/s pan |
| Subject dwell | dwell < 1.0 s | 2/2 | 2/2 |
| Sampling aliasing | wing-pose spread at the observer step | 2/2 | **wrong**: said the aliased wings change (camera motion misled it) |
| Beat response | pixel latency vs ITU-R BT.1359 | 2/2 | abstained, correctly (no sound) |
| Null comparison | pixel equality | 2/2 | 2/2, at confidence 0.6 |
| Event staging (candle, light, reach) | spec channels | 6/6 | — |
| Cause precedes effect (staging) | reach within 1.5 s and 1.3 m | **v0: 2/4** (1.0 m radius missed both reaches); v1 6/6 films, post-hoc | — |
| Camera roll | new | no film triggers it | — |

**Needs an observer:** whether a viewer *reads* what is staged. Examples: the figure operating the radio, a beam of sunlight on
it, the candle going out, a preference between revisions. Raised arms on the faceless maquette were unreadable to every
observer, which is the film's failure, not the observer's. **Needs people:** motion quality as felt, musical coherence,
emotion. The router never substitutes a model for these.

Not compiled because the evidence is thin: face-the-camera, withhold-the-payoff, exclude-unpaid-distractors and the
over-the-shoulder finding. These stay research questions. No subjective finding was turned into a rule.

## 4. Which observer configurations offer the strongest cost-adjusted reliability?

- **Deterministic checks** for staging, motion, timing, sync and identity: 18/20 correct for 0 tokens. The 2 misses are the v0
  causal-staging threshold.
- **Minimal agent, sonnet, batched** for legibility: 6/6 on routed dev cases and 3/3 held out, at 3–5k per case. It abstained on
  every sound question and made no false attribution.
- **Haiku is not sufficient:** 7/12 on dev; it credited the figure in variant A and saw a beam in a film without one.
- **Confidence is not calibrated** for any vision configuration: sonnet was right 75% of the time at confidence ≥ 0.6 and 100%
  below it (n = 11). Escalation therefore can't rest on self-reported confidence alone.
- **Not available here:** a video- or audio-capable model and a smaller dedicated vision model. Motion-aware and audiovisual
  observers were tested only through deterministic stand-ins. Event-aligned sheets were used throughout; a sparse-vs-aligned
  comparison wasn't affordable.

## 5. How much apparent understanding is constructed by the evaluation procedure itself?

- **In Experiment 3, the higher-level cause was entirely constructed.** Morning → broadcast was formed by 0 of 12 observers while
  watching, yet 33–67% stated it when asked about timing. Cued-only knowledge was 7–12% of all story knowledge.
- **Probes also retrieve real information that isn't salient,** and a null control tells the two apart. Asked directly about
  light on the radio, sonnet found the sunbeam in 3/3 runs, where 0/6 sequential observers had mentioned it. On the film with
  no beam it correctly said there was none. That was retrieval, not invention. Haiku, asked the same, invented a beam on the
  null film.
- **Rule adopted** (manifest, router, observer prompt): a prompted answer counts as understanding only if the same question
  gets a correct "no" on a null control. Observers now separate observed evidence (with frame times), inference, alternatives
  and speculation, and must cite the frames for causal answers.

## 6. Can the studio reliably select the cheapest sufficient observer?

On this benchmark, yes:
- The router (`route.py`, reading `observers.json`) sent 10/23 cases to deterministic checks, 10 to the batched minimal observer,
  2 preference questions to pairwise judges and 1 narrative question to the full sequential protocol.
- Every routed case with ground truth was answered correctly: 18/18 scorable, plus the consensus preference.
- Routed cost: ~319k tokens, against 621k for one minimal call per case and 1.78M for one general-purpose call per case.
  That is 51%, just over the registered 50% (K4 ✗). Nearly all of it is the three escalations (2 × 85k pairwise, 117k
  sequential); the 20 routine cases cost ~32k.
- Escalation works as designed. A legibility answer below confidence 0.5 goes to the pairwise judge and then to a human; a
  musical-coherence question goes straight to a human. Because no human results exist, the router reports the decision as open
  instead of substituting a model.

"Reliably" is not established:
- The manifest's accuracies come from these 23 cases, n is tiny, and the router's rules were written knowing the dev results.
- Confidence-based escalation rests on uncalibrated confidence.
- The next benchmark (new films, new cases) has to be the test.

## 7. What can future productions avoid because this experiment was performed?

- **General-purpose agents for observation:** use the two-tool agent (−71% per call), or the Read-only observer once a session
  loads it.
- **One call per question:** batch independent questions (−80 to −88% per question; agreement 3/3).
- **Vision for motion, timing, sync or identity:** `checks.py` covers them for free and the model got them wrong.
  Run `python3 studio/eval/exp4/checks.py <production>` before commissioning any observer.
- **Haiku for decisions.**
- **Treating probe answers as understanding** without a null control.
- **Re-profiling the harness:** the numbers are in `profile.runs.json`.
- **Building a human session from scratch:** `human/index.html` is ready. It assigns one causal variant first per participant,
  asks for a spontaneous description before any question, records time per step, and saves a file with no name.

## Registered results

| | Prediction / criterion | Result |
|---|---|---|
| Q1 | fixed overhead ≥ 60k | ✓ 70.4k |
| Q2 | two-tool agent ≥ 30% cheaper | ✓ −71% |
| Q3 | 50 images add < 15k | ✓ +13.8k (on the two-tool agent) |
| Q4 | 10 turns add < 10k | ✓ +6.6k |
| Q5 | fork ≥ P0 + 50k | ✓ 435k (in 0.9 s) |
| Q6 | haiku within 10% of sonnet | ✓ |
| Q7 / K1 | a usable call ≤ 8.5k | ✗ 20k floor per call (3.2k per batched observation, post-hoc reading) |
| K2 | minimal observers ≥ 0.8 and ≤ 1/3 the general cost | ✗ accuracy ✓ (6/6), cost 0.339 vs 0.333 |
| K3 | deterministic checks 100% on covered classes | ✗ 18/20 (causal staging v0) |
| K4 | routing ≤ 50% of one call per case, no held-out loss | ✗ 51% (319k vs 621k); no held-out loss (7/7) |
| K5 | held-out ≥ dev − 0.15, false-negative limits met | ✓ 7/7 vs 10/12 |
| K6 | batched vs single agree ≥ 80% | ✓ 3/3 |
| K7 | haiku within 0.1 of sonnet | ✗ 0.58 vs 0.83 |

## Cost

| Phase | Tokens (measured, `subagent_tokens`) |
|---|---|
| Profiling (11 calls; the fork alone 435k) | 926,358 |
| Benchmark construction, deterministic checks, router, manifest, knowledge compilation | 0 model tokens (CPU < 1 s; my own work isn't visible to the meter) |
| Benchmark evaluation (V1, V2, V3, V4: 6 calls) | 221,445 |
| Human | 0 (none available) |
| **Total** | **1,147,803 of 1,200,000** |

Profiling overran its 450k allocation because of the fork, which the spec asked for. The evaluation plan was cut to fit:
batched observers only, and no general-purpose or per-case runs on dev.

## Open

- **Billed cost and cache share:** can't be observed without direct model access.
- **The Read-only observer agent:** needs a fresh session to load. It may get below the 20k floor.
- **No human results:** the interface is ready.
- **Benchmark v0.1 is small** (23 cases, 7 held out) and built by the same agent that wrote the router and checks. A second
  benchmark from new films should validate the manifest before anyone relies on it.
- **The causal-staging threshold (1.3 m)** was fixed after seeing v0 fail. It needs new cases.
- **Video- or audio-capable observers** were not available.
