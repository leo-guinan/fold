#!/usr/bin/env python3
"""Observation packs: what an observer is shown, built from frames that already exist (nothing re-rendered).

A pack is a directory of images (plus, for audiovisual observers, a text file of audio features) and a
manifest saying exactly what information it contains and what it withholds. Pack ids are opaque hashes and
packs are staged under a neutral path, so neither file names nor folders tell an observer the title, look,
strategy, or whether it's a control.

Strategies (cheapest first):
  sparse   12 evenly spaced frames on one sheet                         (no shot structure)
  events   frames at the starts and ends of logged events, ≤ 20        (needs the log to choose; observer doesn't see it)
  shots    4 frames per shot (5/35/65/95 % through), one row per shot   (shot structure visible)
  dense    8 consecutive-ish frames around each flagged interval        (follow-up on suspected defects)
Controls (applied to a frame sequence before a strategy): dark, shuffle, missing, repeat; desync applies to audio
features only.

    python3 studio/eval/packs.py build            # all packs in the evaluation plan; writes packs/index.json
"""
import hashlib, json, os, shutil, sys
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); STUDIO = os.path.dirname(HERE)
STAGE = os.environ.get('FOLD_OBS_DIR', '/tmp/obs')
TILE_W = 320
FONT = None
for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf'):
    if os.path.exists(f): FONT = ImageFont.truetype(f, 13)
FONT = FONT or ImageFont.load_default()

SOURCES = {
    'first-light/lowpoly-draft': {'production': 'first-light', 'look': 'lowpoly', 'tier': 'draft'},
    'first-light/pixel-draft': {'production': 'first-light', 'look': 'pixel', 'tier': 'draft'},
    'first-light/lowpoly-preview': {'production': 'first-light', 'look': 'lowpoly', 'tier': 'preview', 'note': 'rendered before the abacus shot was widened (shot 3 differs from the draft)'},
    'first-light-r1/lowpoly-draft': {'production': 'first-light-r1', 'look': 'lowpoly', 'tier': 'draft', 'note': 'revision 1: shot 4 re-boarded from evaluation v0.1 evidence'},
    'first-light-dc/lowpoly-draft': {'production': 'first-light-dc', 'look': 'lowpoly', 'tier': 'draft', 'note': "Director's Cut (Experiment 2)"},
    'the-ornithopter/lowpoly-draft': {'production': 'the-ornithopter', 'look': 'lowpoly', 'tier': 'draft'},
    'the-ornithopter/lowpoly-preview': {'production': 'the-ornithopter', 'look': 'lowpoly', 'tier': 'preview'},
}


class Seq:
    """A frame sequence: a list of (path, shot index) at fps, with shot ranges; controls edit it in place."""
    def __init__(self, src):
        d = os.path.join(STUDIO, 'out', src); run = json.load(open(os.path.join(d, 'run.json')))
        self.src, self.dir, self.fps = src, d, run['fps']
        self.frames = []
        for s in run['shots']:
            for f in range(s['f0'], s['f1']): self.frames.append({'path': os.path.join(d, f'frame_{f:04d}.png'), 'shot': s['shot'], 'orig': f})
        self.transform = None; self.control = None
    def shots(self):
        out = []; cur = None
        for i, fr in enumerate(self.frames):
            if cur is None or fr['shot'] != cur['shot'] or fr.get('rep') != cur.get('rep'):
                cur = {'shot': fr['shot'], 'rep': fr.get('rep'), 'f0': i, 'f1': i + 1}; out.append(cur)
            else: cur['f1'] = i + 1
        return out
    def image(self, i):
        im = Image.open(self.frames[i]['path']).convert('RGB')
        if self.transform and self.frames[i]['shot'] in self.transform['shots']:
            im = ImageEnhance.Brightness(im).enhance(self.transform['factor'])
        return im


def control(seq, name):
    by = {}
    for fr in seq.frames: by.setdefault(fr['shot'], []).append(fr)
    if name == 'dark':            # shots 2–4 nearly black
        seq.transform = {'shots': [2, 3, 4], 'factor': 0.12}
    elif name == 'shuffle':       # shots in a wrong order
        order = [4, 1, 6, 3, 5, 2]; seq.frames = [f for s in order for f in by[s]]
    elif name == 'missing':       # the radio warming up and the antenna rings never happen on screen
        seq.frames = [f for s in [1, 3, 4, 6] for f in by[s]]
    elif name == 'repeat':        # the abacus shot four times over
        seq.frames = [*by[1], *by[2], *[dict(f, rep=k) for k in range(4) for f in by[3]], *by[4], *by[5], *by[6]]
    seq.control = name
    return seq


def label(im, text):
    d = ImageDraw.Draw(im); w = d.textlength(text, font=FONT)
    d.rectangle([4, 4, 12 + w, 22], fill=(0, 0, 0)); d.text((8, 6), text, fill=(255, 255, 255), font=FONT)
    return im


def tile(seq, i, shot_no=None):
    im = seq.image(i); h = round(im.height * TILE_W / im.width)
    im = im.resize((TILE_W, h), Image.NEAREST if 'pixel' in seq.src else Image.LANCZOS)
    t = i / seq.fps
    return label(im, f'{t:5.2f} s' + (f' · shot {shot_no}' if shot_no else ''))


def sheet(tiles, cols):
    w, h = tiles[0].size; rows = (len(tiles) + cols - 1) // cols
    S = Image.new('RGB', (cols * w + (cols - 1) * 4, rows * h + (rows - 1) * 4), (24, 24, 24))
    for k, t in enumerate(tiles): S.paste(t, ((k % cols) * (w + 4), (k // cols) * (h + 4)))
    return S


def pick(seq, strategy, flagged=None, events=None):
    n = len(seq.frames)
    if strategy == 'sparse': return [('sheet', [round(k * (n - 1) / 11) for k in range(12)], 4, None)]
    if strategy == 'shots':
        rows = []
        for k, s in enumerate(seq.shots()):
            L = s['f1'] - s['f0']; rows.append([s['f0'] + min(L - 1, int(p * L)) for p in (.05, .35, .65, .95)])
        return [('sheet', [i for r in rows for i in r], 4, [k + 1 for k, r in enumerate(rows) for _ in r])]
    if strategy == 'events':
        ts = sorted(set(round(t * seq.fps) for t in events if 0 <= t * seq.fps < n))
        keep = []
        for f in ts:
            if not keep or f - keep[-1] > seq.fps * 0.4: keep.append(f)
        if len(keep) > 20: keep = [keep[round(k * (len(keep) - 1) / 19)] for k in range(20)]
        return [('sheet', keep, 4, None)]
    if strategy == 'dense':
        out = []
        for a, b in flagged:
            fs = [min(n - 1, round(a * seq.fps + k * (b - a) * seq.fps / 7)) for k in range(8)]
            out.append(('sheet', fs, 4, None))
        return out
    raise ValueError(strategy)


def audio_features(production, shift=0.0):
    m = json.load(open(os.path.join(STUDIO, 'music', production, 'song.map.json')))
    tp = m['tempo']; beats = [round(b + shift, 2) for b in m['beats']]
    lines = ['AUDIO FEATURES (extracted from the soundtrack by a beat tracker; you cannot hear the audio itself).',
             f"Tempo: {tp['bpm']:.1f} BPM, {tp['beats_per_bar']} beats per bar.",
             f"Beats (s): {', '.join(map(str, beats))}",
             f"Downbeats (s): {', '.join(str(round(b, 2)) for b in beats[tp.get('downbeat_index', 0)::tp['beats_per_bar']])}",
             'Sections (names withheld): ' + '; '.join(f"S{k + 1} {s['start'] + shift:.2f}–{s['end'] + shift:.2f} s ({s['bars']} bars)" for k, s in enumerate(m['sections']))]
    for ch, sig in m['signals'].items():
        step = m['fps'] // 4; vals = sig[::step]; env = ''.join(str(min(9, round(v * 9))) for v in vals)
        lines.append(f"Loudness '{ch}' (0–9, 4 per second from {shift:.2f} s): {env}")
    for ch, on in (m.get('onsets') or {}).items():
        if on: lines.append(f"Onsets '{ch}' (s): {', '.join(str(round(t + shift, 2)) for t in on)}")
    return '\n'.join(lines) + '\n'


def build(plan):
    index = {}
    for job in plan:
        seq = Seq(job['source'])
        if job.get('control'): control(seq, job['control'])
        events = None
        if job['strategy'] == 'events':
            spec_log = json.load(open(os.path.join(STUDIO, 'eval', 'logs', SOURCES[job['source']]['production'] + '.json')))
            events = [t for e in spec_log for t in (e['t'], e['t'] + e['dur'])]
        sheets = pick(seq, job['strategy'], job.get('flagged'), events)
        key = hashlib.sha256(json.dumps({**job, 'frames': [[f['orig'], f['shot'], f.get('rep')] for f in seq.frames], 'tr': seq.transform}, sort_keys=True).encode()).hexdigest()[:10]
        pid = 'p' + key; d = os.path.join(STAGE, pid)
        shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
        files, nimg = [], 0
        for k, (_, idx, cols, shotnos) in enumerate(sheets):
            tiles = [tile(seq, i, shotnos[j] if shotnos else None) for j, i in enumerate(idx)]
            p = os.path.join(d, f'sheet_{k + 1:02d}.png'); sheet(tiles, cols).save(p); files.append(os.path.basename(p)); nimg += len(tiles)
        if job.get('audio'):
            open(os.path.join(d, 'audio_features.txt'), 'w').write(audio_features(SOURCES[job['source']]['production'], job.get('shift', 0.0))); files.append('audio_features.txt')
        info = f"{len(seq.frames) / seq.fps:.2f} s of video at {seq.fps} fps. Each image is a sheet of still frames, each labelled with its time in seconds" + (" and its shot number." if job['strategy'] == 'shots' else ".") + "\n"
        open(os.path.join(d, 'README.txt'), 'w').write(info); files.append('README.txt')
        index[pid] = {**job, **SOURCES[job['source']], 'duration': round(len(seq.frames) / seq.fps, 2), 'frames_shown': nimg, 'files': files,
                      'bytes': sum(os.path.getsize(os.path.join(d, f)) for f in files), 'staged': d,
                      'available': ['still frames' + (' grouped by shot' if job['strategy'] == 'shots' else '')] + (['audio features (text)'] if job.get('audio') else []),
                      'unavailable': ['continuous motion', 'audio waveform'] + ([] if job.get('audio') else ['any audio information'])}
        print(pid, job.get('name'), nimg, 'frames')
    return index


PLAN = [
    {'name': 'FL-lowpoly-shots', 'source': 'first-light/lowpoly-draft', 'strategy': 'shots'},
    {'name': 'FL-lowpoly-sparse', 'source': 'first-light/lowpoly-draft', 'strategy': 'sparse'},
    {'name': 'FL-lowpoly-events', 'source': 'first-light/lowpoly-draft', 'strategy': 'events'},
    {'name': 'FL-pixel-shots', 'source': 'first-light/pixel-draft', 'strategy': 'shots'},
    {'name': 'FL-preview-shots', 'source': 'first-light/lowpoly-preview', 'strategy': 'shots'},
    {'name': 'OR-lowpoly-shots', 'source': 'the-ornithopter/lowpoly-draft', 'strategy': 'shots'},
    {'name': 'OR-preview-shots', 'source': 'the-ornithopter/lowpoly-preview', 'strategy': 'shots'},
    {'name': 'FL-ctl-dark', 'source': 'first-light/lowpoly-draft', 'strategy': 'shots', 'control': 'dark'},
    {'name': 'FL-ctl-shuffle', 'source': 'first-light/lowpoly-draft', 'strategy': 'shots', 'control': 'shuffle'},
    {'name': 'FL-ctl-missing', 'source': 'first-light/lowpoly-draft', 'strategy': 'shots', 'control': 'missing'},
    {'name': 'FL-ctl-repeat', 'source': 'first-light/lowpoly-draft', 'strategy': 'shots', 'control': 'repeat'},
    {'name': 'FL-lowpoly-av', 'source': 'first-light/lowpoly-draft', 'strategy': 'shots', 'audio': True},
    {'name': 'OR-lowpoly-av', 'source': 'the-ornithopter/lowpoly-draft', 'strategy': 'shots', 'audio': True},
    {'name': 'FLr1-lowpoly-shots', 'source': 'first-light-r1/lowpoly-draft', 'strategy': 'shots'},
    {'name': 'FL-ctl-desync-av', 'source': 'first-light/lowpoly-draft', 'strategy': 'shots', 'audio': True, 'shift': 0.30, 'control_audio': 'desync+300ms'},
]

def pairs():
    """Pairwise packs for improvement-r1: X/ and Y/ hold two versions' shot sheets, both orders of each pair."""
    idx = json.load(open(os.path.join(HERE, 'packs', 'index.json'))); by = {v['name']: (k, v) for k, v in idx.items()}
    P = {'improvement': ('FL-lowpoly-shots', 'FLr1-lowpoly-shots'), 'regression': ('FL-lowpoly-shots', 'FL-ctl-missing'), 'null': ('FL-lowpoly-shots', 'FL-lowpoly-shots')}
    out = {}
    for kind, (a, b) in P.items():
        for order in ('AB', 'BA'):
            x, y = (a, b) if order == 'AB' else (b, a)
            key = hashlib.sha256(f'pair:{kind}:{order}:{by[x][0]}:{by[y][0]}'.encode()).hexdigest()[:10]
            d = os.path.join(STAGE, 'q' + key); shutil.rmtree(d, ignore_errors=True)
            for lab, name in (('X', x), ('Y', y)):
                os.makedirs(os.path.join(d, lab))
                for f in by[name][1]['files']:
                    if f.startswith('sheet_'): shutil.copy(os.path.join(by[name][1]['staged'], f), os.path.join(d, lab, f))
            open(os.path.join(d, 'README.txt'), 'w').write('Two versions, X and Y, of the same short animated film (about 21 s, 24 fps). Each folder holds sheets of still frames, each labelled with its time in seconds and its shot number. No audio.\n')
            out['q' + key] = {'pair': kind, 'order': order, 'X': x, 'Y': y, 'staged': d, 'original_is': 'X' if x == a else 'Y'}
    json.dump(out, open(os.path.join(HERE, 'packs', 'pairs.json'), 'w'), indent=1)
    for k, v in out.items(): print(k, v['pair'], v['order'])


if __name__ == '__main__':
    if sys.argv[1:2] == ['pairs']: pairs()
    if sys.argv[1:2] == ['build']:
        idx = build(PLAN); os.makedirs(os.path.join(HERE, 'packs'), exist_ok=True)
        json.dump(idx, open(os.path.join(HERE, 'packs', 'index.json'), 'w'), indent=1)
