# Studio capability manifest

Generated 2026-12-04 14:01 UTC by `node studio/bin/manifest.mjs`. Don't edit by hand; change the studio and regenerate.

Read this first. It says what the studio can make today, how to ask for it, what it costs on the machine it was measured on, and what it can't do yet. Architecture and decisions: [ARCHITECTURE.md](ARCHITECTURE.md).

## What the studio can reliably produce

- **A music-synced 3D sequence in a persistent world**, 15–30 s: song → song map → board of events at musical addresses → shots from the camera vocabulary → Blender (Workbench preview, Cycles draft/final) → fold composition with titles and the song → MP4. Examples: `first-light`, `the-ornithopter`.
- **Persistent change**: a production's `persist: true` events are committed to the canon; the next production starts from them.
- **Per-shot progressive fidelity**: render any shot at any tier (`--shots 3 --tier final`); shots that didn't change come from the cache.
- **The same scene in different looks**: `clay`, `lowpoly`, `pixel` (same spec, different materials and post).
- **Automatic evaluation** before spending more: frames complete, nothing blank, cuts on downbeats, no pops inside a shot, every shot moves, plus each production's own expectations (lighting changes, effects answering the music).

## How to make something

```
node studio/bin/studio.mjs assets                 # what exists
node studio/bin/studio.mjs moves                  # camera vocabulary
node studio/bin/studio.mjs canon                  # the workshop as it stands
python3 tools/songmap.py song.wav --out studio/music/<id>/song.map.json --stems <dir> --sections a:4,b:8
node studio/bin/studio.mjs render <production> --tier preview   # seconds-to-minutes; check blocking
node studio/bin/studio.mjs check  <production> --tier preview
node studio/bin/studio.mjs render <production> --tier draft     # real light
node studio/bin/studio.mjs compose <production> --tier draft    # MP4 with titles and the song
node studio/bin/studio.mjs commit <production>                 # its persistent events join the canon
node studio/bin/studio.mjs ledger
```

A production is one file, `studio/productions/<id>/production.mjs`, exporting `make({ store })` → `{ id, title, fps, production, lens, shots, song, tempo, expect, overlays }`. Copy `the-ornithopter` to start.

## The world: Future Radio workshop (canon v2)

Future Radio's workshop: Leonardo's writing desk, Borges' library, Agnolo's ledger, the radio, the invention bench. Every committed production's persistent events, in order.

History: **genesis** (13 persistent events: The set as first dressed: furniture placed, fixtures hung, night outside.) → **first-light** (1 persistent events: First Light)

| Thing | Asset | Where | Channels now |
|---|---|---|---|
| room | set/workshop-room | 0.00, 0.00, 0.00 | — |
| writing-desk | prop/writing-desk | -1.50, 1.20, 0.00 | — |
| library | prop/bookshelf | -4.70, 0.60, 0.00 | — |
| ledger | prop/ledger-station | 3.10, 2.10, 0.00 | tally 0.80 |
| radio | prop/radio | 0.40, 2.95, 0.00 | — |
| bench | prop/invention-bench | 2.70, -1.10, 0.00 | — |
| leonardo | char/maquette-leonardo | -1.50, 0.40, 0.00 | — |

Lights: sun (sun), fill (area), candle (point), radio-glow (point), bench-lamp (spot). Ops: PLACE, BUILD, MOVE, SET, REMOVE, LIGHT, SKY. Rules: things can't overlap, can't leave the room, can't be built from an asset nobody designed.

## Assets (10)

| Asset | v | What it is | Channels | Anchors |
|---|---|---|---|---|
| `char/maquette-leonardo` | 1 | Placeholder for Leonardo: a wooden figure with a red robe and cap. Stands in until a real character model exists. | `reach` arms forward, 0..1 | head, hands |
| `prop/bookshelf` | 1 | Borges' library: a tall shelf of seeded, varied books. Change `seed` for a different shelf. | — | middle |
| `prop/invention-bench` | 1 | The mechanical invention area: workbench with three meshed brass gears (`spin` in turns), tools and plans. | `spin` turns of the big gear (others follow their ratios) | gears, plans |
| `prop/ledger-station` | 1 | Agnolo's ledger and accounting station: sloped desk, open ledger, an abacus whose beads count the `tally` channel, a stool. | `tally` 0..1: beads slide across one by one (20 beads) | ledger, abacus |
| `prop/ornithopter` | 1 | Leonardo's flying machine: keel, spar, mast, tail, crank and two hinged canvas wings. `build` (0..1) assembles it part by part (21 parts); `flap` beats the wings (one beat per unit). | `build` 0..1, parts grow in one after another; `flap` wing beats (1.0 = one full beat) | centre, wingtip |
| `prop/radio` | 1 | The broadcasting apparatus: cabinet on a table, glowing dial and tubes, microphone, ON AIR sign, antenna mast (tip at [0.3, 0.08, 2.46]). | `glow` dial and tube glow, 0..1; `on_air` ON AIR sign, 0..1 | dial, tip, cabinet |
| `prop/writing-desk` | 1 | Leonardo's writing desk: papers, inkwell, quill and a candle whose flame is a channel. | `flame` candle flame glow, 0..1 | page, candle |
| `set/workshop-room` | 2 | The workshop's shell: plank floor, back wall with two tall windows, left wall, ceiling beams, a rug, and a bright backdrop outside the windows. v2: right wall with a door; `daylight` channel. | `daylight` brightness of the world outside the windows, 0 (night) .. 1 (full day) | window_left, window_right, centre |
| `vfx/ring` | 1 | A broadcast ring: one emissive torus. The lens sets its scale and `glow` from the music. | `glow` emission, 0..1 | — |
| `vfx/window-shaft` | 1 | A visible shaft of light in a window opening (thin emissive slab). | `shaft` 0..1 | — |

All procedural (tools/blender/builders.py), CC0, nothing purchased or downloaded. Each asset's hash covers its definition and its own builder's code only.

## Cinematic vocabulary (9 camera moves)

| Move | Energy | What it does | Parameters |
|---|---|---|---|
| `hold` | still | A locked-off frame on the subject. | dist=4, az=0, el=12, lens=35 |
| `establish` | slow | Wide opening view of the whole set, high and slowly drifting sideways so the space reads. | dist=9, az=-25, drift=12, el=24, lens=24 |
| `dolly` | slow | Push straight in (or pull out) along the line to the subject. The classic slow dolly inward. | from=5, to=2.2, az=0, el=10, lens=35 |
| `orbit` | moving | Circle the subject at a fixed distance: a tracking move around an object. | dist=3.5, az0=-40, az1=40, el=15, lens=35 |
| `inspect` | still | Close, long-lens study of an object with a slight drift: object inspection. | dist=1.1, az=15, el=30, drift=8, lens=70 |
| `reveal` | moving | Starts aimed away (at `from`), then turns and settles on the subject: the dramatic reveal. | from=, dist=4, az=10, el=12, turn=0.6, lens=32 |
| `crane` | slow | Rise (or descend) while holding the subject: passage of scale, or an ending. | dist=4, az=0, el0=5, el1=45, lens=28 |
| `track` | moving | Follow a moving subject from a fixed offset (tracking shot). | offset=[0,-3,1], lens=35 |
| `overShoulder` | still | From behind and above `over` (a node), looking at the subject: over-the-shoulder. | over=, back=0.9, up=0.5, side=0.35, lens=45 |

Subjects are node ids (or {node, offset}), so moves follow things that move. Also in the vocabulary: board rows at musical addresses (`signal:2.3`), `every` repeats, and the `broadcastRings` effect (studio/lib/effects.mjs: rings on every kick).

## Looks and tiers

- **clay**: Everything in one matte clay; only light and form. Emissive slots still glow.
- **lowpoly**: Warm, flat-shaded low-poly: every face reads as a plane, colours from the semantic palette.
- **pixel**: 8-bit: the low-poly palette, rendered small and blown up with hard pixels and a reduced palette (post step).

| Tier | Engine | Size | Measured s/frame here | Purpose |
|---|---|---|---|---|
| preview | WORKBENCH | 480×270 | 0.40 (lowpoly, 1744 frames) | Workbench solid shading: checks blocking, cameras and timing. Seconds per shot. |
| draft | CYCLES | 640×360 | 3.97 (lowpoly, 4 frames) | Low-cost animated draft with real light. |
| final | CYCLES | 1280×720 | not yet measured | Production quality on this hardware; only for shots that passed the draft. |
| eevee | EEVEE | 640×360 | 8.91 (lowpoly, 4 frames) | EEVEE at draft size (software GL here, so slower than Cycles on this machine). |

Measured on: 2 vCPU Intel Xeon @ 2.3 GHz, 8 GB, no GPU (cloud container), Blender 4.5.17 LTS. Seconds per frame include each shot's Blender start-up and scene build (about 1–2 s per shot). EEVEE runs on software GL here and was slower than Cycles in the set check.

## Productions and evaluations

- **first-light** lowpoly/preview: FAIL — 7 checks; failed: Dawn: the room gets brighter through the first shot
- **the-ornithopter** lowpoly/preview: PASS — 6 checks

## What it has cost (from studio/ledger.jsonl)

Energy figures are estimates (CPU-seconds × 7.5 W); nothing on this machine measures power.

| Production | Performed (wall s) | CPU s | Energy est. (kJ) | Shots rendered / from cache | Avoided (wall s) |
|---|---|---|---|---|---|
| set-check | 56 | 90 | 0.7 | 12 / 0 | 0 |
| first-light | 389 | 558 | 4.2 | 13 / 1 | 56 |
| the-ornithopter | 336 | 331 | 2.5 | 7 / 0 | 0 |

## Not yet possible (next limiting factors)

- **Characters** are wooden maquettes with one channel (`reach`). No faces, walking or lip sync. Next: a rigged low-poly figure with a pose library, driven by the dialogue envelopes fold already has.
- **Render speed** bounds everything: about 3 s per draft frame on 2 CPUs, so a 25 s draft takes about 30 minutes. Running two renders at once halved throughput. Next: a GPU machine (Leo's Mac or the VPS) and its numbers in this table; frustum-aware cache keys so an asset change only re-renders shots that can see it.
- **Cache granularity** is the shot. Changing one frame of a shot re-renders the whole shot. Asset changes invalidate every shot that includes the asset, even if it is off camera.
- **Songs** are analysed for tempo, beats, downbeats and stem loudness. Section boundaries come from the board (`--sections`), with an energy-based guess otherwise. No vocals or lyrics yet in the studio pipeline (fold's music module supports words if a transcript is supplied).
- **Looks**: lowpoly, clay and pixel share geometry. Hand-drawn and photoreal need different builders or a stylisation pass, and haven't been tried.
- **Agent roles** are not separate processes: one agent plays producer, director, world builder and so on through this CLI. The seams are already there (board = director, builders = asset builder, evaluator, ledger = bookkeeper, canon = archivist).
