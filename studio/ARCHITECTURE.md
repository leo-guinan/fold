# Fold Studio: architecture map

*Construct reality once. Observe it many times. Extend it through use.*

This is the map of what exists, written for the next agent. For what the studio can do today and what it costs, read [MANIFEST.md](MANIFEST.md) (generated).

## 1. Fold as it was found (2026-12-04)

`fold` is a small (≈1,000 lines), dependency-free TypeScript engine. Its core idea is the one this studio needs:

| Module | Holds | Status for the studio |
|---|---|---|
| `log` | append-only event log, time-ordered, refusals kept | **reused as is**: the workshop's history *is* a log |
| `world` | ops, rules, `stateAt(t)` by pure fold, frame tree, replay audit | **reused**: the workshop is a `World`; its canon is folded |
| `time` | keyframe `Track`, `Timeline`, `Envelopes`, `Stager` | reused (camera maths borrows the easing) |
| `cut` | edit lists (output T → scene t), layouts | reused for 2D; 3D shots are a parallel, simpler list (see §3) |
| `render` | `Production`, `View`, `Style` contracts, `renderFrame` | **extended**: a 3D lens is the counterpart of a style |
| `sound` | sound sources, live and offline rendering, WAV | reused: the song plays through it in composition and export |
| `host` | browser `Player`, export hooks | reused: the composition page is an ordinary fold page |
| `audit` | replay/determinism/caption checks | reused by the evaluator |
| `music` (branch `music`, unmerged) | `TempoMap`, `Signals`, boards at musical addresses, `onTheMusic` rule, cut/motion audits | **built on**: this branch starts from `music` |

Other branches (`live-stream`, `weekly-show`) change `world.ts` for logs that grow while playing. They don't conflict in purpose, but they touch the same file, so merging this branch and those needs one careful pass.

Rendering cost before this work: Chromium canvas, about 0.6 s of film per second of wall clock (SYSTEMATIC CINEMATIC chorus: 20.6 s rendered in 12 s).

## 2. Environment found

- 2 vCPU Xeon @ 2.3 GHz, 8 GB, **no GPU**, Ubuntu 24.04, ffmpeg 6.1, Node 22, Python 3.13.
- No Blender installed. **Installed Blender 4.5.17 LTS** from download.blender.org (sha256 verified against the published checksum) at `/opt/blender`, linked as `blender`. Pinned: the version is part of every cache key.
- All three engines run headless: Workbench and EEVEE through software GL (Mesa), Cycles on CPU. On this machine Cycles at 8 samples with denoising (≈3.9 s per 640×360 frame, measured over 1,104 frames) beat EEVEE (≈8.9 s per frame, washed out); final tier (1280×720, 32 samples) ≈39 s per frame, so **Cycles is the draft and final engine here; Workbench is the preview**. On a machine with a GPU, re-measure: EEVEE will likely win.
- No power counters (RAPL/NVML). Energy is estimated and labelled as such everywhere.

## 3. What was added

```
src/scene3d.ts     Lens3D (state → posed 3D frame), SceneSpec (sampled, plain JSON), validation, slicing per shot
src/cinema.ts      camera vocabulary (MOVES: hold, establish, dolly, orbit, inspect, reveal, crane, track, overShoulder)
src/plate.ts       ImagePlate + plateStyle: frames rendered elsewhere, composed under native fold drawing
tools/songmap.py   audio → song map (tempo, beats, downbeat, sections, stem signals, onsets); numpy + ffmpeg only
tools/blender/     fold_blender.py (validated spec → Blender → frames + receipt), builders.py (procedural assets)
studio/
  assets/<kind>/<name>.json   versioned assets: id, builder, params, channels, anchors, size, deps, provenance
  looks/*.json                semantic material slots → shading, colour management, post (pixel)
  tiers.json                  preview / draft / final / eevee render settings
  worlds/workshop/            the Future Radio workshop: ops, rules, canon.json (its committed history), lens
  productions/<id>/           one file per production: board, shots, effects, expectations, overlays
  music/                      synth.py (CC0 test songs with ground truth), song maps
  lib/                        store, render (cache + Blender), ledger, evaluate, compose, effects
  compose/                    the composition page (plate + type + song), bundled by esbuild
  bin/studio.mjs              the CLI; bin/manifest.mjs regenerates MANIFEST.md
  ledger.jsonl                the bookkeeper's record (committed)
  cache/, out/                renders and films (not committed; reproducible)
```

### The data path

```
song.wav ─songmap.py─▶ song.map.json ─▶ TempoMap / Signals
canon.json ─fold─▶ initial state ─┐
board rows (musical addresses) ───┼─▶ World log (checked, caused) ─fold(t)─▶ state
                                  │                                          │
shots (camera vocabulary) ────────┴──────────▶ lens.frame(T) ◀───────────────┘ (+ effects from Signals)
                                                  │
                         sampleScene(fps) ─▶ SceneSpec ─validate─▶ split at cuts ─▶ per-shot key
                                                  │                                     │
                                       cache hit ◀┴▶ miss: blender -b fold_blender.py ──┘ → frames + receipt
                                                  │
              compose page (fold Player: plate + type + SongSound) ─tools/export.mjs─▶ MP4
                                                  │
                         evaluate (thumbnails, cuts, pulses) · ledger · commit persistent events → canon
```

## 4. Decisions (all reversible) and why

1. **Blender is a lens's renderer, not a new engine.** Fold still owns time, state and causality. Blender receives a sampled, declarative spec and owns only pixels. So a 2D style and a 3D render can observe the same log, and the existing audits still mean something.
2. **Sample at the render rate, key linearly.** The spec carries every changing value at every frame, so Blender reproduces exactly what the fold computed: no re-easing, no drift. Specs are small anyway (First Light: 504 frames ≈ 90 KB).
3. **Declarative specs; code only in reviewed builders.** Specs name assets ("prop/radio") and numeric channels. Builders are Python, registered by name, version-controlled and hashed. Drivers must be Blender *simple expressions* (checked at build time), so rendering never needs script auto-execution. The path to new capabilities: write a builder (sandbox it later if agents write them unreviewed), give it an asset JSON, and it's in the vocabulary.
4. **Reality vs representation.** Builders ask for semantic material slots (`wood`, `brass`, `glow`) and never choose colours. Looks map slots to shading and add post steps. The same spec renders as lowpoly, clay or pixel. The pixel look renders at a quarter of the size and is blown up with hard pixels: one sixteenth of the pixels, the cheapest way to tell the story.
5. **Persistence through the canon, not saved .blend files.** The workshop's state is the fold of `canon.json` (each committed production's `persist: true` events, in order). A production starts from the canon as it stood *before* it, so re-making an old production reproduces it exactly, and the next production inherits what it left behind.
6. **Per-shot content-addressed cache.** A shot's key = its channels + the hashes of the assets it uses + look + tier + adapter code + Blender version. An asset's hash covers its definition and **only its own builder's source** (we split builders.py per `@builder`), so writing the ornithopter didn't invalidate First Light, and fixing the gear axle invalidated only shots containing the bench.
7. **Accounting from the first render.** Every render, hit, post step, evaluation and composition goes into `ledger.jsonl`, with performed and avoided cost kept apart.
8. **One agent, several roles.** Producer, director, world builder and the rest are seams in the code (board, builders, evaluator, ledger, canon), not processes. No coordination overhead until a second agent actually needs one.
9. **Test songs are synthesised.** Two CC0 songs with known beats let the analyser be graded against ground truth (worst beat error 18 ms; tempo within 0.07 BPM; correct downbeat). Real songs (Leo's) slot in through the same `songmap.py`.
10. **Placeholders for characters.** Leonardo is a wooden maquette with a `reach` channel, so nothing blocks on character modelling.

## 5. Assumptions and unresolved constraints

- **Where the studio content lives.** It's on this fold branch under `studio/` so engine and studio could be built and tested together. The Future Radio content (workshop, productions) probably belongs in `future-radio-studio` eventually, with the generic parts (`scene3d`, `cinema`, `plate`, the Blender adapter, the store/cache/ledger) staying in fold. Leo decides.
- **Hardware.** All numbers are from a 2-CPU container. The production machine (Leo's Mac, the VPS) needs its own row in the manifest. Blender's path can be set with `FOLD_BLENDER`.
- **Shared CPU.** Two renders at once on 2 CPUs halved throughput. Renders should be queued, not run in parallel, until there's more hardware.
- **Licensing.** Every asset is procedural and CC0, made in this repo. Nothing was purchased or downloaded except Blender itself (GPL, a tool, not an asset).

## 6. Fold Music (2026-12-17)

Songs the studio makes itself are kept as packs (`src/songpack`, `studio/music/<id>/<id>.fold`) and edited as fold events. [music/FOLD-MUSIC.md](music/FOLD-MUSIC.md) has the map. Decisions that touch the rest of the studio:

- **A pack hands productions an ordinary `song.map.json`**, so boards, rules, effects and audits work unchanged. Its levels use a fixed reference, so a local edit stays local in the picture.
- **The phrase is to the song what the shot is to the film**: the unit of rendering, caching (`studio/cache/music`) and accounting (`kind: "music"` in the ledger).
- **Renderers are adapters.** The built-in synthesiser is deterministic and can't sing words; a singing service would join as another `Renderer`.

