// MORE THAN ENOUGH: the chorus fixture. Eight bars, four two-bar phrases, G major, written for this
// repository (CC0). A placeholder for the real song: the title is Leo's, the tune and words here are new.
//
// Written as rows of [beat, length, pitch, syllable]; beats count from 0 within the phrase.
import { songpack as SP } from '../../../dist/esm/index.js';

const PHRASES = [
  ['leave', 'Leave a light on', [['G', 0], ['Em', 2], ['C', 4], ['D', 6]]],
  ['song', "There's a song", [['Em', 0], ['C', 2], ['G', 4], ['D', 6]]],
  ['have', 'What we have', [['C', 0], ['D', 2], ['Bm', 4], ['Em', 6]]],
  ['enough', 'More than enough', [['Am', 0], ['D7', 2], ['G', 4]]],
];
const P = { E2: 40, 'F#2': 42, G2: 43, A2: 45, B2: 47, C3: 48, D3: 50, A3: 57, B3: 59, C4: 60, D4: 62, E4: 64, 'F#4': 66, G4: 67, A4: 69, B4: 71, C5: 72, D5: 74, E5: 76 };
// the choir moves together: one rhythm and one set of words, three lines of pitches
const WORDS = {
  leave: [[0, 1.5, 'Leave'], [1.5, .5, 'a'], [2, 1, 'light'], [3, 1, 'on,'], [4, 1.5, 'leave'], [5.5, .5, 'a'], [6, 2, 'chair,']],
  song: [[0, 1.5, "There's"], [1.5, .5, 'a'], [2, 1, 'song'], [3, 1, 'for'], [4, 1.5, 'all'], [5.5, .5, 'to'], [6, 2, 'share;']],
  have: [[0, 1.5, 'What'], [1.5, .5, 'we'], [2, 1, 'have'], [3, 1, 'is'], [4, 1.5, 'what'], [5.5, .5, 'we'], [6, 2, 'love,']],
  enough: [[0, 1, 'and'], [1, 1, "it's"], [2, 1, 'more'], [3, .5, 'than'], [3.5, .5, 'e-'], [4, 3.5, 'nough.']],
};
const LINES = {
  lead: { leave: 'B4 A4 G4 B4 C5 B4 A4', song: 'B4 C5 E5 C5 D5 B4 A4', have: 'E5 D5 D5 A4 B4 D5 E5', enough: 'E5 C5 D5 C5 A4 G4' },
  alto: { leave: 'G4 F#4 E4 G4 G4 G4 F#4', song: 'G4 G4 G4 G4 B4 G4 F#4', have: 'G4 G4 A4 F#4 F#4 F#4 B4', enough: 'A4 A4 A4 F#4 F#4 D4' },
  tenor: { leave: 'D4 D4 B3 B3 E4 E4 D4', song: 'E4 E4 C4 E4 D4 D4 D4', have: 'C4 C4 D4 D4 D4 B3 G4', enough: 'C4 E4 F#4 D4 D4 B3' },
};
const BASS = {
  leave: [[0, 1.5, 'G2'], [1.5, .5, 'F#2'], [2, 1.5, 'E2'], [3.5, .5, 'B2'], [4, 1.5, 'C3'], [5.5, .5, 'C3'], [6, 1.5, 'D3'], [7.5, .5, 'F#2']],
  song: [[0, 1.5, 'E2'], [1.5, .5, 'G2'], [2, 1.5, 'C3'], [3.5, .5, 'B2'], [4, 1.5, 'G2'], [5.5, .5, 'A2'], [6, 1.5, 'D3'], [7.5, .5, 'B2']],
  have: [[0, 1.5, 'C3'], [1.5, .5, 'C3'], [2, 1.5, 'D3'], [3.5, .5, 'C3'], [4, 1.5, 'B2'], [5.5, .5, 'F#2'], [6, 1.5, 'E2'], [7.5, .5, 'G2']],
  enough: [[0, 1, 'A2'], [1, 1, 'G2'], [2, 1, 'F#2'], [3, 1, 'D3'], [4, 3.5, 'G2']],
};
const KICK = 36, SNAP = 39, JINGLE = 54;

export function compose() {
  const authored = { status: 'authored' }, notes = { lead: {}, alto: {}, tenor: {}, bass: {}, kit: {} }, performance = { lead: {}, alto: {}, tenor: {}, bass: {}, kit: {} };
  const put = (part, phrase, rows) => {
    notes[part][phrase] = rows.map(([at, dur, pitch, lyric, vel, push], i) => {
      const id = `${phrase}-${i + 1}`; performance[part][id] = { vel, ...(push ? { push } : {}) };
      return { id, at, dur, pitch, ...(lyric ? { lyric } : {}), origin: authored };
    });
  };
  for (const [ph] of PHRASES) {
    const peak = { leave: .72, song: .78, have: .86, enough: .8 }[ph];
    for (const [part, base, push] of [['lead', 0, -8], ['alto', -.1, 6], ['tenor', -.1, 10]]) {
      const pitches = LINES[part][ph].split(' '); if (pitches.length !== WORDS[ph].length) throw new Error(`${part}/${ph}: ${pitches.length} pitches for ${WORDS[ph].length} syllables`);
      put(part, ph, WORDS[ph].map(([at, dur, w], i) => [at, dur, P[pitches[i]], w, +(peak + base + (dur >= 1.5 ? .04 : dur < 1 ? -.08 : 0)).toFixed(2), push]));
    }
    put('bass', ph, BASS[ph].map(([at, dur, p]) => [at, dur, P[p], 'doom', dur < 1 ? .62 : .8, 0]));
    const kit = [], last = ph === 'enough';
    for (let b = 0; b < (last ? 4 : 8); b += .5) kit.push([b, .5, JINGLE, null, b % 1 ? .34 : .5, 0]);
    for (const b of last ? [0, 2, 4] : [0, 2, 4, 6]) kit.push([b, .5, KICK, null, b % 4 ? .66 : .82, 0]);
    for (const b of last ? [1, 3] : [1, 3, 5, 7]) kit.push([b, .5, SNAP, null, .6, 4]);
    if (last) kit.push([4, .5, JINGLE, null, .6, 0]);
    put('kit', ph, kit.sort((a, b) => a[0] - b[0] || a[2] - b[2]));
  }
  return {
    format: SP.FORMAT, schema: SP.SCHEMA, id: 'more-than-enough', title: 'More Than Enough (chorus fixture)',
    composition: { key: 'G', bpm: 92, beatsPerBar: 4, lead: 0.5 },
    phrases: Object.fromEntries(PHRASES.map(([id, name, chords]) => [id, { id, name, bars: 2, chords: chords.map(([symbol, at]) => ({ at, symbol })) }])),
    form: PHRASES.map(p => p[0]),
    parts: [
      { id: 'lead', name: 'Lead', role: 'lead', instrument: 'choir-high', gain: 0, pan: 0, mute: false },
      { id: 'alto', name: 'Alto', role: 'harmony', instrument: 'choir-mid', gain: -2.5, pan: -0.35, mute: false },
      { id: 'tenor', name: 'Tenor', role: 'harmony', instrument: 'choir-mid', gain: -2.5, pan: 0.35, mute: false },
      { id: 'bass', name: 'Bass', role: 'bass', instrument: 'choir-low', gain: 0, pan: 0, mute: false },
      { id: 'kit', name: 'Kit', role: 'percussion', instrument: 'workshop-kit', gain: -5, pan: 0.05, mute: false },
    ],
    notes, gaps: {}, performance, instruments: JSON.parse(JSON.stringify(SP.INSTRUMENTS)),
    rights: { composition: 'original, written for this fixture', lyrics: 'original, written for this fixture', license: 'CC0-1.0', notes: 'Title from the Future Radio song of the same name; none of that song is used here.' },
  };
}
