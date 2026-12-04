"""Two short original tracks for the studio's first experiments, synthesised from code (CC0).

They exist so the pipeline can be tested against ground truth: we know every beat, bar and section, so the
analyser (tools/songmap.py) has to find them from the audio alone and is graded on it. Stems are written too,
the way a stem-separated song would arrive.

    python3 studio/music/synth.py            # writes studio/music/<id>/{mix.wav, stems/*.wav, truth.json}
"""
import json, math, os, sys, wave
import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))


def write_wav(path, x):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    y = np.clip(x, -1, 1)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((y * 32767).astype('<i2').tobytes())


def env(n, a=0.002, d=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)


def kick(n):
    t = np.arange(n) / SR
    f = 45 + 80 * np.exp(-t / 0.04)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.18)


def noise(n, seed):
    return np.random.default_rng(seed).uniform(-1, 1, n)


def hat(n, seed):
    x = noise(n, seed); x = np.diff(x, prepend=0)  # crude high-pass
    return x * env(n, 0.0005, 0.03) * 0.5


def snare(n, seed):
    t = np.arange(n) / SR
    return (noise(n, seed) * 0.7 + np.sin(2 * np.pi * 190 * t) * 0.5) * env(n, 0.001, 0.09)


def tone(freq, n, shape='saw', decay=0.6):
    t = np.arange(n) / SR
    ph = (freq * t) % 1
    if shape == 'saw': x = 2 * ph - 1
    elif shape == 'tri': x = 4 * np.abs(ph - .5) - 1
    else: x = np.sin(2 * np.pi * freq * t)
    return x * env(n, 0.01, decay)


def lowpass(x, k=0.08):
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)):  # one-pole; fine for short stems
        acc += k * (x[i] - acc); y[i] = acc
    return y


def midi(m): return 440 * 2 ** ((m - 69) / 12)


def place(buf, at, x, gain=1.0):
    i = int(round(at * SR)); j = min(len(buf), i + len(x))
    if i < len(buf): buf[i:j] += x[: j - i] * gain


def render(spec):
    bpm, bpb, lead_in = spec['bpm'], 4, spec['lead_in']
    beat = 60 / bpm
    sections = spec['sections']
    bars = sum(s['bars'] for s in sections)
    dur = lead_in + bars * bpb * beat + spec.get('tail', 1.5)
    n = int(dur * SR)
    stems = {k: np.zeros(n) for k in ('kick', 'snare', 'hats', 'bass', 'pad', 'lead')}
    beats = [lead_in + i * beat for i in range(bars * bpb)]
    chords = spec['chords']
    bar_no = 0; out_sections = []
    for s in sections:
        t0 = lead_in + bar_no * bpb * beat
        out_sections.append({'name': s['name'], 'bar': bar_no + 1, 'bars': s['bars'], 'start': round(t0, 6), 'end': round(t0 + s['bars'] * bpb * beat, 6)})
        for b in range(s['bars']):
            bt = t0 + b * bpb * beat
            root = chords[(bar_no + b) % len(chords)]
            parts = s['parts']
            if 'pad' in parts:
                x = sum(tone(midi(root + iv + 12), int(bpb * beat * SR), 'sine', 2.5) for iv in (0, 4, 7, 11)) / 4
                place(stems['pad'], bt, x, 0.5)
            for k in range(bpb):
                t = bt + k * beat
                if 'kick' in parts and (k % 2 == 0 or 'four' in parts): place(stems['kick'], t, kick(int(.4 * SR)), 0.9)
                if 'snare' in parts and k % 2 == 1: place(stems['snare'], t, snare(int(.25 * SR), int(t * 1000)), 0.45)
                if 'hats' in parts:
                    for h in (0, .5): place(stems['hats'], t + h * beat, hat(int(.08 * SR), int(t * 997 + h * 7)), 0.35 if h else 0.5)
                if 'bass' in parts: place(stems['bass'], t, lowpass(tone(midi(root - 12), int(beat * .9 * SR), 'saw', 0.35)), 0.8)
            if 'lead' in parts:
                mel = spec['melody']
                for k, m in enumerate(mel):
                    if m is not None: place(stems['lead'], bt + k * beat / 2, tone(midi(root + m + 12), int(beat / 2 * SR), 'tri', 0.25), 0.25)
        bar_no += s['bars']
    mix = sum(stems.values())
    peak = np.max(np.abs(mix)) or 1
    g = 0.89 / peak
    out = os.path.join(HERE, spec['id'])
    for k, x in stems.items():
        if np.any(x): write_wav(os.path.join(out, 'stems', k + '.wav'), x * g)
    write_wav(os.path.join(out, 'mix.wav'), mix * g)
    truth = {'id': spec['id'], 'title': spec['title'], 'bpm': bpm, 'beats_per_bar': bpb, 'first_downbeat': lead_in,
             'beats': [round(b, 6) for b in beats], 'sections': out_sections, 'duration': round(dur, 6),
             'license': 'CC0-1.0', 'made_by': 'studio/music/synth.py (procedural, no samples)'}
    with open(os.path.join(out, 'truth.json'), 'w') as f: json.dump(truth, f, indent=1)
    return truth


SONGS = [
    {'id': 'first-light', 'title': 'First Light', 'bpm': 96, 'lead_in': 0.5, 'chords': [57, 53, 60, 55],
     'melody': [0, None, 7, None, 12, 11, 7, None],
     'sections': [{'name': 'dawn', 'bars': 2, 'parts': ['pad']},
                  {'name': 'signal', 'bars': 4, 'parts': ['pad', 'kick', 'hats', 'bass']},
                  {'name': 'broadcast', 'bars': 2, 'parts': ['pad', 'kick', 'four', 'snare', 'hats', 'bass', 'lead']}]},
    {'id': 'the-ornithopter', 'title': 'The Ornithopter', 'bpm': 120, 'lead_in': 0.25, 'chords': [50, 50, 53, 48],
     'melody': [0, 3, 7, 10, 12, None, 10, 7],
     'sections': [{'name': 'night', 'bars': 3, 'parts': ['pad', 'hats']},
                  {'name': 'build', 'bars': 6, 'parts': ['pad', 'kick', 'four', 'hats', 'bass']},
                  {'name': 'flight', 'bars': 3, 'parts': ['pad', 'kick', 'four', 'snare', 'hats', 'bass', 'lead']}]},
]

if __name__ == '__main__':
    want = sys.argv[1:]
    for s in SONGS:
        if not want or s['id'] in want:
            t = render(s); print(f"{s['id']}: {t['duration']:.2f} s, {len(t['beats'])} beats at {s['bpm']} BPM")
