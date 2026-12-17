# Changelog

## 1.0.0 (2026-12-17)

The first major release. It gathers six weeks of work that lived on separate branches (`music`, `live-stream`, `weekly-show`, `studio-blender`, `fold-music`) into one line. Everything in 0.1.0 still works the same; the version is major because fold is no longer just a 2D animation engine.

### Engine
- **Live** (`src/live.ts`, [docs/LIVE.md](docs/LIVE.md)): a show with no end. `Stage` is the single writer on show time, `Director` turns signals into beats, `Follower` keeps a renderer's copy a moment behind, and journals record it all. `World.compact` folds old events into a checkpoint, verified against the full log before it commits. `Log.add` inserts by binary search instead of re-sorting.
- **The Week** ([docs/WEEK.md](docs/WEEK.md)): a weekly edition for the live stage, built from receipts (`demos/week`, `tools/week.mjs`).
- **Music** (`src/music.ts`): the song as the clock. `TempoMap` follows a drifting tempo beat by beat, `Signals` reads stem levels, and `compileBoard` places events at musical addresses, each with its cause. `onTheMusic` refuses events that have none. Also lyric alignment, music audits and `SongSound`.
- **3D** (`src/scene3d.ts`, `src/cinema.ts`, `src/plate.ts`): a lens poses the same log as a 3D frame and samples it into a validated, plain-JSON scene spec. A camera vocabulary of nine moves is aimed at things by id. Image plates are composed under fold's own drawing.
- **Song packs** (`src/songpack/`, exported as `songpack`): a song kept as layers (composition, arrangement, performance, instruments, recordings, history), not one audio file.
  - Edits are checked fold events, and refusals stay on record.
  - A content-addressed dependency graph renders only the phrases an edit reaches, and says why.
  - Recorded stems can sit beside written parts. Sections can be clipped into packs of their own.
  - Packs export and import as MusicXML, MIDI, WAV and a zip that only opens if its history replays.
  - Includes a deterministic built-in synth behind a renderer adapter (it can't sing words) and an experimental line-to-notes reader.

### Studio (`studio/`, not in the npm package)
- **Fold Studio**: Blender 4.5 as a lens's renderer. The Future Radio workshop is a persistent world with a canon, and every render, cache hit and evaluation goes into a ledger. Includes looks (lowpoly, pixel, clay), render tiers and an evaluator. See [studio/ARCHITECTURE.md](studio/ARCHITECTURE.md) and [studio/MANIFEST.md](studio/MANIFEST.md).
- **Experiments 1–14** (`studio/eval/`): observers, preregistrations, reports and directing knowledge.
- **Fold Music** ([studio/music/FOLD-MUSIC.md](studio/music/FOLD-MUSIC.md)): `studio.mjs music` commands, the song editor (one page, or one section at a time for a long recording), an original CC0 practice chorus, and a production that follows it shot by shot.

### Housekeeping
- Python caches are no longer tracked.
- Tests: 88, all passing, including the Blender render test (Blender 4.5.17 LTS).

### Not in this release
- The explain layer made for *CORPORATE.exe* (`src/explain.ts`, `demos/corporate-exe/`) was never pushed. It exists only as a patch from that session.
