#!/usr/bin/env python3
"""Technical observer: deterministic measurements of a frame sequence against its spec, log and song.

Everything here is measured, not judged. Each check reports its number, its threshold and its evidence
(times). It runs on real renders and on the controlled-defect sequences built by packs.py, so it can be
graded on whether it catches defects we put there on purpose.

    python3 studio/eval/technical.py            # all conditions → studio/eval/runs/technical.json
"""
import json, os, time
import numpy as np
from PIL import Image
from packs import Seq, control, STUDIO, HERE

TW, TH = 48, 27


def thumbs(seq):
    out = []
    for i in range(len(seq.frames)):
        im = seq.image(i).convert('L').resize((TW, TH), Image.BILINEAR)
        out.append(np.asarray(im, dtype=np.float32) / 255)
    return np.stack(out)


_ref = {}
def reference(src):
    if src not in _ref:
        s = Seq(src); _ref[src] = (thumbs(s), s)
    return _ref[src]


def song_of(prod):
    """The song a production declares (SONG = '...'), else its base production's (first-light-r1 → first-light)."""
    import re
    f = os.path.join(STUDIO, 'productions', prod, 'production.mjs')
    m = re.search(r"SONG = '([\w-]+)'", open(f).read()) if os.path.exists(f) else None
    return m.group(1) if m else re.sub(r'-(dc|r\d+)$', '', prod)


def check(name, passed, measured, threshold, evidence=None, kind='measured'):
    return {'check': name, 'pass': bool(passed), 'measured': measured, 'threshold': threshold, 'evidence': evidence or [], 'kind': kind}


def evaluate(cond):
    t0 = time.time()
    seq = Seq(cond['source'])
    if cond.get('control'): control(seq, cond['control'])
    prod = cond['source'].split('/')[0]; fps = seq.fps
    T = thumbs(seq); n = len(T); R = []
    # exposure per shot
    shots = seq.shots(); lum = T.mean(axis=(1, 2))
    dark = [s for s in shots if lum[s['f0']:s['f1']].mean() < 0.08]
    R.append(check('No shot too dark to read (mean luma ≥ 0.08)', not dark, {f"shot@{s['f0'] / fps:.2f}s": round(float(lum[s['f0']:s['f1']].mean()), 3) for s in shots}, 0.08,
                   [[round(s['f0'] / fps, 2), round(s['f1'] / fps, 2)] for s in dark]))
    flagged = [[s['f0'] / fps, s['f1'] / fps] for s in dark]
    # cuts on downbeats
    song = json.load(open(os.path.join(STUDIO, 'music', song_of(prod), 'song.map.json')))
    tp = song['tempo']; bar = tp['beat'] * tp['beats_per_bar']
    cuts = [s['f0'] / fps for s in shots[1:]]
    if cond.get('beat_list') and song.get('beats'):   # v2 (Exp5, post-hoc): the song's own beat list, any length, drift included
        B = song['beats']; d0 = tp.get('downbeat_index', 0); downs = B[d0::tp['beats_per_bar']]
        off = [min(abs(c - d) for d in downs) for c in cuts]
    else: off = [min(abs(c - (tp['first_downbeat'] + k * bar)) for k in range(-2, 40)) for c in cuts]
    R.append(check('Every cut on a downbeat (within one frame)', all(o <= 1 / fps + 1e-6 for o in off), {'cuts': [round(c, 2) for c in cuts], 'worst_ms': round(max(off or [0]) * 1000, 1)}, f'{1000 / fps:.0f} ms'))
    # repetition: near-identical shots (by their thumbnails, without the reference)
    sig = [T[s['f0']:s['f1']].mean(axis=0) for s in shots]
    dup = [(i, j) for i in range(len(sig)) for j in range(i + 1, len(sig)) if np.abs(sig[i] - sig[j]).mean() < 0.004 and shots[i]['f1'] - shots[i]['f0'] == shots[j]['f1'] - shots[j]['f0']]
    R.append(check('No shot repeated verbatim', not dup, {'pairs': [[round(shots[i]['f0'] / fps, 2), round(shots[j]['f0'] / fps, 2)] for i, j in dup]}, 'mean abs thumbnail difference ≥ 0.004'))
    # the edit matches the spec: frame k of the output is frame k of the reference render
    ref, rseq = reference(cond['source'])
    m = min(n, len(ref)); diff = np.abs(T[:m] - ref[:m]).mean(axis=(1, 2)) if cond.get('control') != 'dark' else None
    if diff is not None:
        bad = np.nonzero(diff > 0.01)[0]
        spans = []
        for f in bad:
            if spans and f == spans[-1][1] + 1: spans[-1][1] = f
            else: spans.append([f, f])
        R.append(check('Output matches the spec\'d edit frame by frame', len(bad) == 0 and n == len(ref),
                       {'frames': n, 'expected': len(ref), 'mismatched_frames': int(len(bad))}, 'thumbnail difference ≤ 0.01',
                       [[round(a / fps, 2), round(b / fps, 2)] for a, b in spans[:8]]))
        if spans: flagged += [[a / fps, (b + 1) / fps] for a, b in spans[:3]]
    # visual response to the kick, from pixels: flashes in the top third vs kick onsets, best lag
    on = [t + cond.get('shift', 0) for t in song['onsets'].get(cond.get('kick_channel', 'kick'), [])]   # v2: channel per condition
    top = T[:, :TH // 3, :].mean(axis=(1, 2)); d = np.maximum(0, np.diff(top, prepend=top[0]))
    for s in shots: d[s['f0']] = 0                       # a cut is not a response
    window = [t for t in on if 7.0 <= t <= n / fps - 0.5]
    if len(window) >= 4:
        best = None
        for lag_f in range(-12, 13):
            score = float(np.mean([d[round(t * fps) + lag_f] if 0 <= round(t * fps) + lag_f < n else 0 for t in window]))
            if best is None or score > best[1]: best = (lag_f, score)
        base = float(np.mean(d[round(7 * fps):]))
        lag_ms = best[0] / fps * 1000            # > 0: the picture peaks after the kick, i.e. sound is advanced
        visible = best[1] > 2 * base
        # ITU-R BT.1359-1: detectability ≈ +45 ms (sound advanced) to −125 ms (sound delayed); acceptability ≈ +90 to −185 ms
        verdict = 'undetectable' if -125 <= lag_ms <= 45 else 'detectable' if -185 <= lag_ms <= 90 else 'unacceptable'
        R.append(check('Picture answers the kick within ITU-R BT.1359 detectability (+45/−125 ms), from pixels', visible and verdict == 'undetectable',
                       {'sound_advanced_ms': round(lag_ms, 1), 'bt1359': verdict if visible else 'no visible response', 'response': round(best[1], 5), 'baseline': round(base, 5), 'onsets': len(window), 'resolution_ms': round(1000 / fps, 1)},
                       'visible response (> 2× baseline) and −125 ≤ lag ≤ +45 ms', kind='measured (approximation: BT.1359 is defined for programme sound/vision timing)'))
        cond['_lag'] = lag_ms
    # spec-level: every appearance/disappearance has a cause (event on that node) or is an effect node
    spec = json.load(open(os.path.join(STUDIO, 'out', prod, 'spec.json'))); log = json.load(open(os.path.join(HERE, 'logs', prod + '.json')))
    unexplained, deliberate = [], []
    for nid, nd in spec['nodes'].items():
        v = nd['ch']['visible']
        if 'c' in v: continue
        for j, k in enumerate(v['k']):
            t = k[0] / spec['fps']
            if t == 0 or (j and k[1] == v['k'][j - 1][1]): continue   # only real changes of visibility
            if nd['asset'].startswith('vfx/'): continue
            caused = [e for e in log if e.get('target') == nid and abs(e['t'] - t) < 0.1]
            (deliberate if caused else unexplained).append({'node': nid, 't': round(t, 2), 'event': caused[0]['op'] if caused else None})
    R.append(check('Every appearance or disappearance has a cause in the log (object permanence)', not unexplained, {'deliberate': deliberate[:6], 'unexplained': unexplained[:6]}, 'no unexplained visibility change', kind='spec'))
    if cond.get('reference_lag_ms') is not None and '_lag' in cond:
        shift = cond['_lag'] - cond['reference_lag_ms']
        R.append(check('Sync unchanged from the production\'s own reference render (relative)', abs(shift) <= 1000 / fps + 1e-6, {'shift_ms': round(shift, 1)}, f'≤ one frame ({1000 / fps:.0f} ms)'))
    return {'condition': cond['name'], 'source': cond['source'], 'control': cond.get('control') or cond.get('control_audio'), 'checks': R,
            'flagged_intervals': [[round(a, 2), round(b, 2)] for a, b in flagged], 'seconds': round(time.time() - t0, 2)}


def persistence():
    """Between productions: does The Ornithopter start where First Light's canon left it?"""
    so = json.load(open(os.path.join(STUDIO, 'out', 'the-ornithopter', 'spec.json')))
    tally = so['nodes']['ledger']['ch'].get('ch.tally', {'c': [0]}); start = tally['c'][0] if 'c' in tally else tally['k'][0][1]
    canon = json.load(open(os.path.join(STUDIO, 'worlds', 'workshop', 'canon.json')))
    keeps = [e for h in canon['history'] if h['production'] == 'the-ornithopter' for e in h['events'] if e['op'] in ('BUILD', 'MOVE') and (e.get('target') or e['args'].get('id')) == 'ornithopter']
    return [check('The Ornithopter starts with First Light\'s abacus count (0.8)', abs(start - 0.8) < 1e-6, {'tally_at_start': start}, 0.8, kind='spec'),
            check('The ornithopter is in the canon after its production', len(keeps) >= 2, {'canon_events': len(keeps)}, '≥ 2 (BUILD, MOVE)', kind='spec')]


CONDITIONS = [
    {'name': 'FL-lowpoly', 'source': 'first-light/lowpoly-draft'}, {'name': 'FL-pixel', 'source': 'first-light/pixel-draft'},
    {'name': 'FL-preview', 'source': 'first-light/lowpoly-preview'}, {'name': 'OR-lowpoly', 'source': 'the-ornithopter/lowpoly-draft'},
    {'name': 'OR-preview', 'source': 'the-ornithopter/lowpoly-preview'},
    {'name': 'FL-dc', 'source': 'first-light-dc/lowpoly-draft'},
    # Experiment 3
    {'name': 'FL-cA', 'source': 'first-light-ca/lowpoly-draft'}, {'name': 'FL-cC', 'source': 'first-light-cc/lowpoly-draft'},
    {'name': 'OR-glimpse', 'source': 'the-ornithopter/lowpoly-glimpse'}, {'name': 'OR-tb-glimpse', 'source': 'the-ornithopter-tb/lowpoly-glimpse'},
    {'name': 'OR-tk-glimpse', 'source': 'the-ornithopter-tk/lowpoly-glimpse'},
    {'name': 'SC', 'source': 'systematic-cinematic/pixel-mv'},  # Experiment 5, as frozen
    {'name': 'SC-v2', 'source': 'systematic-cinematic/pixel-mv', 'beat_list': True, 'kick_channel': 'low'},  # Exp5 post-hoc
    {'name': 'FL-ctl-dark', 'source': 'first-light/lowpoly-draft', 'control': 'dark'}, {'name': 'FL-ctl-shuffle', 'source': 'first-light/lowpoly-draft', 'control': 'shuffle'},
    {'name': 'FL-ctl-missing', 'source': 'first-light/lowpoly-draft', 'control': 'missing'}, {'name': 'FL-ctl-repeat', 'source': 'first-light/lowpoly-draft', 'control': 'repeat'},
    {'name': 'FL-ctl-desync', 'source': 'first-light/lowpoly-draft', 'shift': 0.30, 'control_audio': 'desync+300ms'},
]

if __name__ == '__main__':
    import sys
    t0 = time.time(); res = []; only = sys.argv[1:]
    for c in CONDITIONS:
        if only and c['name'] not in only and not c['name'].startswith('FL-lowpoly'): continue
        if c['name'].startswith('FL-ctl'): c['reference_lag_ms'] = CONDITIONS[0].get('_lag')
        res.append(evaluate(c))
    out = {'observer': 'fold-eval/technical@0.1', 'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'conditions': res, 'persistence': persistence(), 'seconds': round(time.time() - t0, 2)}
    os.makedirs(os.path.join(HERE, 'runs'), exist_ok=True); json.dump(out, open(os.path.join(HERE, 'runs', 'technical' + ('-' + '-'.join(only) if only else '') + '.json'), 'w'), indent=1)
    for r in res:
        print(f"{r['condition']:16s} " + ' '.join('✓' if c['pass'] else '✗' for c in r['checks']) + f"  flagged {r['flagged_intervals'][:2]}")
    for c in out['persistence']: print('persistence', '✓' if c['pass'] else '✗', c['check'])
    print('checks in order:', ' | '.join(c['check'][:40] for c in res[0]['checks']))
