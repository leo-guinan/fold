# SYSTEMATIC CINEMATIC: the workshop cut (creative specification)

Written by the studio before any frame was rendered (Experiment 5). Production: `studio/productions/systematic-cinematic/production.mjs`.

## The song, as the studio reads it

The song is 220 s at a drifting 128 BPM, in 117 bars. The studio measured its structure (novelty boundaries on a
drift-following beat map) and took its words from the studio's own earlier transcription
(`production/gitwood-001-board.md`):

| Section | Bars | Time | Words (abridged) |
|---|---|---|---|
| intro | 1–6 | 0.2–11.4 | "Somewhere on the internet" |
| verse 1 | 7–22 | 11.4–41.4 | "Somebody's building something / somebody else is dreaming it / they just haven't met yet … the studio's everywhere" |
| pre 1 | 23–30 | 41.4–56.3 | "Find the spark and follow through / find the ones who feel it too" |
| chorus 1 | 31–40 | 56.3–75.0 | "Systematic, cinematic, making magic automatic / every dream becomes a door / every door a thousand more" |
| verse 2 | 41–57 | 75.0–106.8 | "From the bedroom to the stars … every failure leaves a trace … there's a signal in the sound … all the things you love to do" |
| break + pre 2 | 58–65 | 106.8–121.8 | "The scattered lights align … every little piece of art gives another world a place to start" |
| chorus 2 | 66–73 | 121.8–136.8 | (chorus) |
| bridge | 74–88 | 136.8–164.8 | "Who's the writer? Who's the star? … What if all of them are you? … No audition, no permission … take the story, make it good" |
| gitwood | 89–90 | 164.8–168.6 | "Welcome home to Gitwood" |
| final chorus | 91–103 | 168.6–192.9 | "Every mind a new frontier / everything begins right here" |
| held | 104–109 | 192.9–204.1 | (held note, instrumental) |
| coda | 110–117 | 204.1–220 | "The future's a production / and you're in the credits" |

It's a song about people who make things finding each other: a builder and a dreamer who haven't met, a signal,
doors that open onto more doors, and permission no longer being needed.

## Interpretation

**A song arrives at the workshop at night, and the workshop answers it.**

- **The singer stays outside this world.** The studio's canon makes her a visiting artist from another universe who is
  never drawn in Future Radio's medium. She is present only as her song, coming in through the radio. The film never
  shows her.
- **Leonardo is the builder** ("somebody's building something"). The song is somebody else's dream. They haven't met.
- **He goes to the radio and turns it up.** From then on the room keeps time with the music: rings leave the antenna on
  the beat, the abacus counts bars, the gears turn, and the flying machine he built in *The Ornithopter* wakes, comes down
  from the beams and circles the room.
- **Morning comes through the song.** "Every dream becomes a door": the door opens a crack in chorus 1 and wider in
  chorus 2. In the bridge he walks to it and opens it. On "Welcome home to Gitwood" it swings wide and daylight floods in.
- **In the final chorus** he celebrates and the machine flies to the open door. The coda holds the bright room, still on
  air, with the end card *The future is a production*.

**Look:** the studio's 8-bit pixel look at 320×180, the canvas of this song's earlier Arcade cut, with real light (Cycles)
under the palette. It is the cheapest tier that still shows light, and the light carries the story.

## What the audience should experience

1. Night, quiet, a workshop, someone working alone: curiosity.
2. Something arriving from outside: the radio wakes by itself.
3. The builder answering it: he turns it up, and the room joins in. This is the release at chorus 1.
4. Momentum: the machine flies, morning gathers, the door keeps opening.
5. Arrival: the door opens onto day on "Gitwood", and the finale celebrates.
6. Calm: a bright room, still broadcasting, and the end card.

## Knowledge retrieved before boarding

From `studio/eval/exp3/retrieve.py` and `studio/knowledge/directing.md`:

| Hypothesis | Used how |
|---|---|
| cause-before-effect-two-shot | His hand and the radio in one frame before it glows (shot "turn-it-up"); his hand on the door before it opens wider ("hand-on-door") |
| effect-onset-at-the-beat | Rings born large (`birth: 1.4`) |
| reveal-pan-to-link-objects (negative) | No reveal moves. Every object is held for at least a 2-bar shot (≥ 3.7 s) |
| fixing-motion-flags-without-observation | Wide establishing shots kept and slowed, not replaced |
| light-on-a-glowing-object-reads-as-its-glow | Dawn is carried by the whole room (windows, sky, sun, an open door with a visible bright doorway), not by a spot on the radio |
| removing-the-agent-invites-confabulation | The first door crack and the radio's first glow have no agent on purpose. These are open questions for the observers (benchmark v0.2) |
| face-the-camera-for-reaction | He faces the camera in the bridge and celebrates facing it in the finale |
| observer-sampling-aliasing | Wingbeats run one per beat. Still-frame observers sample every 11 frames, never on the beat |
| preview-gate | Chorus 1 and the section before it are rendered first as the gate |

## Not done (for Leo)

- **No lyrics on screen.** The song's words are not typeset.
- **Credit line:** the end card reads *The future is a production*. Leo should confirm the song credit to add (the
  studio's records call it the visiting artist's song).
