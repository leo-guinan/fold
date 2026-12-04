# Fold Studio evaluation engine v0.1

Measures whether a production was rendered correctly *and* whether it communicates its intent to someone who wasn't told it. Results: [reports/comparative.md](reports/comparative.md), [reports/first-light.md](reports/first-light.md), [reports/the-ornithopter.md](reports/the-ornithopter.md); machine-readable: `reports/summary.json`, `findings.jsonl`, `runs/`.

## Principles, as implemented

| Principle | How |
|---|---|
| Correctness is not quality | The technical observer (`technical.py`, code) and the model observers are separate, and reports label every number **[measured]**, **[model]** or **[graded]**. |
| Knowing the story is not receiving it | Blind observers are fresh agents given only an opaque folder of timestamped stills (no title, intent, spec, audio, cost or renderer). Intent is compared afterwards, by separate graders who see reconstructions shuffled as R1..Rn. |
| Unavailable is not zero | The rubric's scale includes `unavailable`. All 17 observers used it for camera movement. No model here can hear audio or watch video, so music judgements are made from beat-tracker features and labelled as such. |
| Preserve raw evidence | `runs/raw/<job>.json` keeps every observer's and grader's answer verbatim, with its pack, model and cost. |
| Model judgement ≠ audience response | Engagement fields are reported as predictions. No human audience data exists yet. |

## Pieces

| File | Role |
|---|---|
| `rubric.json` | 19 dimensions on 0–5 with an anchor per level, each versioned and declaring what it needs (`frames`, `motion`, `timing`, `audio`). |
| `specs/*.json` | One versioned spec per observer (blind-visual, blind-av, intent-aware, technical, economic): inputs, withheld information, questions, dimensions, evidence rule, model, budget, output schema, limitations. |
| `intent/*.json` | Atomic propositions of each production's intent (setting, literal, change, causal, order, mood, character), with the shots each is on screen in (or `never`). |
| `packs.py` | Observation strategies from existing frames: `sparse`, `events`, `shots`, `dense`; audio features; controlled defects `dark`, `shuffle`, `missing`, `repeat`, `desync`. Opaque ids, neutral paths. |
| `technical.py` | Deterministic checks: exposure, cuts vs downbeats, verbatim repetition, edit vs spec frame by frame, visual response to the kick from pixels (vs ITU-R BT.1359 thresholds), sync relative to the reference render, object permanence vs the log, persistence across productions. |
| `observe.py` | Prepares model-observer jobs (cache key = observer spec version + versions of the dimensions it uses + pack + model + replicate), ingests and validates answers, records evaluation cost in the studio ledger as `evaluate-model`. |
| `grade.py` | Intent-aware grading (two graders on two models), narrative metrics and grader agreement. |
| `report.py` | Per-production and comparative reports, quality-to-compute frontier with dominated configurations, control sensitivity, reliability, and `findings.jsonl` (shot, interval, defect, likely component, partial-rerender scope). |

Query findings as a director: `node studio/bin/studio.mjs findings --production first-light --component camera --min 2`.

## Running

```
python3 studio/eval/packs.py build
python3 studio/eval/technical.py
python3 studio/eval/observe.py prepare     # then run each job's prompt (/tmp/obs-jobs/<job>.txt) with a fresh agent
python3 studio/eval/observe.py ingest
python3 studio/eval/grade.py prepare       # then run each grader prompt with a fresh agent
python3 studio/eval/grade.py metrics
python3 studio/eval/report.py
```

The runner is the one available here: one fresh Claude Code subagent per job. With an API key, `observe.py` could call models directly; the job files are the contract.

## Known limitations

- 1–3 observers per configuration. Enough to see large effects (First Light preview vs draft), not small ones.
- Observers are told to read only their pack; isolation is not enforced by the sandbox.
- The same agent wrote the productions and the propositions; an independent decomposition may differ.
- The component attribution in findings is a keyword heuristic.
- Token counts come from the runner; inference dollars and energy aren't visible here.
- The engine has not yet been shown to rank a real *improvement* above its original. Do that before any closed-loop revision.
