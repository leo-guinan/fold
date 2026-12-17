# Fold Music

Songs kept as their parts and the relationships between them, so one thing can be changed without rebuilding the rest. Built from Leo's brief *Fold Music: A Future Radio Studio extension* (2026-12-17). This file says what works, how to use it, and what doesn't exist yet.

```
node studio/bin/studio.mjs music editor                          # build the editor, print its address
node studio/bin/studio.mjs music                                 # songs kept as packs
node studio/bin/studio.mjs music build more-than-enough          # render what's missing; write pack, song map, mix, stems
node studio/bin/studio.mjs music edit more-than-enough NOTE.SET \
  '{"part":"tenor","phrase":"song","note":"song-5","set":{"pitch":67}}'
node studio/bin/studio.mjs music impact more-than-enough more-than-enough    # which shots of the film that changes
node studio/bin/studio.mjs render more-than-enough --tier preview            # only those shots render
```

## Where it sits in fold

| Piece | What it is | Built on |
|---|---|---|
| `src/songpack/schema.ts` | The song pack document and its rules | plain JSON |
| `src/songpack/edits.ts` | Edits as events: checked, recorded, refused with a reason | fold's `World` and `Log` |
| `src/songpack/graph.ts` | Dependency graph, content ids, the report of what an edit reaches | same idea as the studio's shot cache |
| `src/songpack/synth.ts` | Renderer contract, and `fold-synth`, the deterministic built-in one | — |
| `src/songpack/session.ts` | Renders what's missing; stems, mix, song map | `SongMap` from `src/music.ts` |
| `src/songpack/files.ts` | The pack folder, MusicXML, MIDI, WAV, zip | `encodeWav` |
| `src/songpack/unfold.ts` | Experimental: one recorded line back to notes | — |
| `studio/music/editor/` | The editor, built into one page that needs no server | — |
| `studio/lib/music.mjs`, `studio/bin/music.mjs` | Packs on disk, the phrase cache, the ledger, picture impact | the studio's store, ledger, sampler |

An edit is an ordinary fold event. The document at any version is the fold of the log up to it, so the original is never overwritten, undo and restore are new events, and refused edits stay on record.

**The song and the picture share one chain.** A pack writes the same `song.map.json` a production already reads, except nothing in it is detected: beats, words and onsets are the written ones. Change a note and the chain is: one phrase render → that part's stem → its level in the song map → the shots that use it.

Levels in an authored map are measured against a fixed reference. `tools/songmap.py` scales each stem to its own loudest passages, which would make an edit in one phrase shift every shot of the film.

## The pack

```
more-than-enough.fold/
  manifest.json              format, schema, version of the song, and the hash of every file
  composition/               tempo.json, score.musicxml, score.mid, lyrics.txt
  parts/<part>/              part.json (role, instrument, mix), notes.json (score and gaps), performance.json; stem.wav
  instruments/profiles.json  settings, capabilities and rights of each instrument
  timeline/                  phrases.json (bars, chords), arrangement.json (order)
  renders/                   receipts.json (what made each sound, and its hash); reference.wav, mix.wav, phrases/<id>.wav
  history/                   revisions.json (the original and every edit), provenance.json
```

- **JSON is the truth.** MusicXML and MIDI are written for other software and never read back, because neither can hold everything here.
- **Opening a pack replays its history** and checks the result against the layer files. If a file was changed by hand, or a sound isn't the one in the receipts, it says which and doesn't open.
- **In this repository the audio is left out.** The receipts name the renderer and the hash of each sound, and a test remakes the mix and compares.
- **Times are beats from the start of a phrase**, on a quarter-beat grid. Finer timing (up to 60 ms early or late) belongs to the performance, not the score.
- **Every note is `authored` or `inferred`** (with its method and confidence), and `gaps` mark where something was heard that couldn't be written down. Correcting an inferred note makes it authored.

## What reaches across a phrase

- An instrument that slides (`glide`) needs the last note of the phrase before, so changing that note re-renders the next phrase too.
- Notes ring past the phrase, so renders are overlapped, never butted together. A changed tail changes the stem under the next phrase but re-renders nothing.
- A render's id covers only what its renderer can hear. On a choir tone, *light* to *night* renders nothing (same vowel); *light* to *glow* renders one phrase.

## Songs that begin as a recording

A part's instrument can be a recording (`capabilities.kind: 'recording'`). The pack names the stem by its hash, each phrase remembers the beat it was sung at (`source`), and neighbouring phrases cross-fade over 16 ms, so in their first order they are the recording again. From there:

- Phrases can be moved, repeated or left out, and a section can be lifted out as its own pack with `clip` (`src/songpack/clip.ts`). A clip keeps the sung pickup before its first bar and says which pack, version and phrases it came from.
- Notes under a recording are a description of it, all marked `inferred`. Editing them changes the score, not the sound, until the part is given an instrument.
- The tempo can't change while any part is a recording.
- `words` holds each sung word at the time it was heard, finer than the score's grid, marked `heard`, `close` or `filled`. They go into the song map for boards.

`node studio/music/editor/sections.mjs <song dir> <out dir>` builds the editor for a whole recorded song, one section at a time. Separating and listening happen outside this repository (Demucs, a lead/backing RoFormer, Whisper, Basic Pitch); the script reads their results. **Recordings, lyrics and packs of real songs don't belong in this public repository**; keep them beside it.

## Adding a singing voice

Implement `Renderer` (`src/songpack/synth.ts`): an id, a version, a tail length and `render(request) → Int16Array`, which may be asynchronous. Give its instruments `words: true` and they receive the syllables. Pass it to `new Session(pack, { 'my-singer': renderer })`. The pack format doesn't change, and a test does exactly this with a stand-in. Set `deterministic: false` for a service that gives a new take each time. Record consent in the instrument's `rights` before using an identifiable person's voice.

## The fixture

*More Than Enough (chorus fixture)*: eight bars, G major, 92 BPM; lead, alto, tenor, bass and a small kit. The tune, harmony and words are new, written for this repository, and CC0. **It isn't Leo's song**: only the title is. Source: `studio/music/more-than-enough/score.mjs`. The film (`studio/productions/more-than-enough`) gives each performer one thing in the workshop: the radio is the lead, the candle the alto, the lamp over the ledger the tenor, the ornithopter's wings the bass; each sung word moves a bead on the abacus.

## Acceptance criteria

| Criterion | Where it is checked |
|---|---|
| Parts play in sync and add up to the reference | `songpack.test`: stems sum to the mix within one 16-bit step; `editor.test`: the page's Web Audio graph matches it within two |
| One note edit is audible, timed right, and touches nothing else | `songpack.test`: one note differs in the score; sound differs from that note on, and four parts are bit-identical |
| Mute, solo and gain act on real audio | `editor.test`, on the rendered graph |
| Swapping an instrument keeps notes and timing | `songpack.test` |
| Unchanged renders are reused, changed ones invalidated | `songpack.test`, by count and by reason |
| Export and import round-trip score, sound and versions | `songpack.test`, with and without audio; `editor.test`, through a file |
| The original survives editing | `songpack.test`: restoring renders nothing and gives the same samples |
| Authored, inferred and missing are told apart | `songpack.test`; drawn solid, dashed and dotted in the editor |

## Measured (2 vCPU cloud container, 2026-12-17)

| | Everything | One note changed |
|---|---|---|
| Song: phrase renders | 18 of 20 (the kit's first three phrases are identical, so they share one) | 1 of 20 |
| Song: part audio made | 93.9 s | 5.2 s |
| Song: time | 0.84 s | 0.05 s |
| Film at `pixel`/`mv`: shots | 4 | 1 of 4 |
| Film: time | 660 s | 164 s (149 s of it the one shot) |

Other edits, out of 20 phrase renders: loudness of one note, 1; a new instrument for the tenor, 4; a mixer move, 0; a syllable with the same vowel, 0; restoring any earlier version, 0; a new tempo, every one that isn't already made. Tempo is where this structure gives no advantage. Medians of 7 for the song times; the film was timed once.

A pack is 25 MB with its audio and 0.02 MB without. The mix is −14.6 LUFS, peaking at −3.0 dBTP. These are this renderer's costs: a singing model would cost far more per phrase, so the proportions carry over and the seconds don't. Nothing here has been compared with whole-song generation yet.

## Limits, plainly

- **Nothing sings words.** The choir tones follow vowels, guessed from spelling, and the editor says so. There is no beatboxing or rap; the kit is synthesised.
- **No person has judged the sound.** Timing, balance and loudness were measured, not listened to.
- **Unfolding is weak.** It handles one isolated line at a known tempo. Against the fixture's own score, pitch and onset were right for 27 of 27 notes on a plucked lead, and 15 of 27 on the choir lead, with many false splits (59 notes returned). It doesn't separate a mix, find chords or hear lyrics.
- **One tempo and one metre per song**, quarter-beat grid, one voice per pitched part.
- **The picture follows loudness and onsets, not pitch.** A note edit that doesn't change a part's level leaves the shots alone.
- **Samples are identical between Node and Chromium** (both V8). Other browsers may differ in the last bit; the ids don't, because they hash inputs.
- **Not built:** importing MusicXML, folds of whole songs or episodes, shared editing, and the research comparison with whole-song generation.
