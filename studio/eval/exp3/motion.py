#!/usr/bin/env python3
"""Level 0 motion analysis: deterministic checks on a scene spec, for defects still-frame observers cannot see.

All measurements come from the spec the renderer consumed (camera and node channels per frame), not from pixels,
so they cost milliseconds and need no render.

  pan speed     angular speed of the view direction per shot, against the 7-second rule for 24 fps
                (an object should take at least ~7 s to cross the frame, i.e. pan <= hfov/7 per second;
                faster pans strobe). Judder risk when the frame is crossed in under 3 s (pan > hfov/3 per second).
  dwell         for each shot, the longest stretch in which the shot's final subject is near frame centre
                (within hfov/4) while the camera is settled (pan <= hfov/7). Under 1.0 s fails, under 1.5 s is a caution.
  discontinuity frame-to-frame jumps inside a shot (view change > 2 deg and > 4x the shot's 90th percentile,
                or camera moving > 0.25 m in one frame).
  aliasing      periodic channels (e.g. wings, driven by sin(2*pi*value)) sampled at the observers' rate:
                if every observer still shows the same phase, the motion is invisible to still-frame observers
                whatever the direction does. This is an observer limit, not a film defect.

    python3 motion.py <spec.json> [--sample 0.5] [--json out.json]
"""
import json, math, sys
import numpy as np

PERIODIC = {  # asset -> {channel: period in channel units}, read from tools/blender/builders.py drivers
    'prop/ornithopter': {'flap': 1.0},
}


def track(ch, n):
    """Per-frame values (n x d) of a channel: {'c': [..]} constant or {'k': [[frame, v...], ...]} linear keys."""
    if 'c' in ch:
        return np.tile(np.array(ch['c'], float), (n, 1))
    k = np.array(ch['k'], float); f = np.arange(n)
    return np.stack([np.interp(f, k[:, 0], k[:, j]) for j in range(1, k.shape[1])], axis=1)


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def ang(a, b):
    return np.degrees(np.arccos(np.clip((a * b).sum(-1), -1, 1)))


def runs(mask):
    best = cur = 0
    for m in mask:
        cur = cur + 1 if m else 0; best = max(best, cur)
    return best


def analyse(spec, sample=0.5, names=None):
    n, fps = spec['frames'], spec['fps']
    cam = spec['camera']; P = track(cam['pos'], n); T = track(cam['target'], n); L = track(cam['lens'], n)[:, 0]
    D = unit(T - P); hfov = np.degrees(2 * np.arctan(18 / L))
    bounds = [0] + [round(c * fps) for c in spec['cuts']] + [n]
    shots = []
    for i in range(len(bounds) - 1):
        f0, f1 = bounds[i], bounds[i + 1]
        d = D[f0:f1]; hf = float(np.median(hfov[f0:f1]))
        speed = np.r_[0, ang(d[1:], d[:-1]) * fps]               # deg/s
        caution, judder = hf / 7, hf / 3
        # the subject: for a pan/reveal (the look-at point swings while the camera stays put) it is where the
        # shot ends up looking; otherwise (hold, dolly, track, orbit, crane) it is the look-at point itself
        tgt_move, cam_move = np.linalg.norm(T[f1 - 1] - T[f0]), np.linalg.norm(P[f1 - 1] - P[f0])
        reveal = tgt_move > 0.5 and cam_move < 0.5 * tgt_move
        subj = np.tile(T[f1 - 1], (f1 - f0, 1)) if reveal else T[f0:f1]
        sd = unit(subj - P[f0:f1])
        near = ang(d, sd) <= hf / 4
        # on screen, a look-at subject stays where the camera holds it (background motion is the pan check's business);
        # a reveal's subject is only readable once the swing has slowed down
        settled = np.r_[True, np.abs(np.diff(ang(d, sd))) * fps <= caution] if not reveal else speed <= caution
        dwell = runs(near & settled) / fps
        step = np.r_[0, ang(d[1:], d[:-1])]; move = np.r_[0, np.linalg.norm(np.diff(P[f0:f1], axis=0), axis=1)]
        p90 = np.percentile(step, 90) if len(step) > 2 else 0
        jumps = [int(f0 + j) for j in range(1, len(step)) if (step[j] > 2 and step[j] > 4 * max(p90, 1e-6)) or move[j] > 0.25]
        verdicts = []
        if (speed > judder).sum(): verdicts.append(f'judder risk: {int((speed > judder).sum())} frames pan faster than hfov/3 per s')
        elif (speed > caution).sum() > fps * 0.5: verdicts.append(f'fast pan: {int((speed > caution).sum())} frames over the 7-second rule')
        if dwell < 1.0: verdicts.append(f'subject dwell {dwell:.2f} s < 1.0 s')
        elif dwell < 1.5: verdicts.append(f'subject dwell {dwell:.2f} s (caution, < 1.5 s)')
        if jumps: verdicts.append(f'discontinuity at frames {jumps[:5]}')
        shots.append({'shot': i + 1, 'name': (names or {}).get(i + 1), 't': [round(f0 / fps, 2), round(f1 / fps, 2)], 'hfov_deg': round(hf, 1),
                      'kind': 'pan/reveal' if reveal else 'look-at', 'max_pan_deg_s': round(float(speed.max()), 1), 'limit_7s_deg_s': round(caution, 1), 'frames_over_7s': int((speed > caution).sum()),
                      'frames_judder': int((speed > judder).sum()), 'dwell_s': round(dwell, 2), 'discontinuities': jumps, 'flags': verdicts})
    # aliasing of periodic channels at the observers' sampling rate
    alias = []
    times = np.arange(0, n / fps, sample)
    for nid, node in spec['nodes'].items():
        for chn, period in PERIODIC.get(node.get('asset'), {}).items():
            key = 'ch.' + chn if 'ch.' + chn in node.get('ch', {}) else chn
            if key not in node.get('ch', {}): continue
            v = track(node['ch'][key], n)[:, 0]
            changing = np.r_[False, np.abs(np.diff(v)) > 1e-6]
            fr = [int(round(t * fps)) for t in times if int(round(t * fps)) < n]
            fr = [f for f in fr if changing[max(f - 1, 0): f + 2].any()]
            if len(fr) < 2: continue
            ph = 2 * np.pi * (v[fr] % period) / period
            spread = 1 - abs(np.exp(1j * ph).mean())               # 0 = every sample the same phase
            moving_spread = 1 - abs(np.exp(1j * 2 * np.pi * (v[changing] % period) / period).mean())
            alias.append({'node': nid, 'channel': chn, 'samples': len(fr), 'phase_spread_sampled': round(float(spread), 3),
                          'phase_spread_true': round(float(moving_spread), 3),
                          'flag': 'aliased: still-frame observers see one pose' if spread < 0.1 and moving_spread > 0.3 else None})
    return {'production': spec.get('meta', {}).get('production'), 'observer_sample_s': sample, 'shots': shots, 'aliasing': alias,
            'flags': [f"shot {s['shot']}: {f}" for s in shots for f in s['flags']] + [f"{a['node']}.{a['channel']}: {a['flag']}" for a in alias if a['flag']]}


if __name__ == '__main__':
    spec = json.load(open(sys.argv[1])); a = sys.argv
    R = analyse(spec, float(a[a.index('--sample') + 1]) if '--sample' in a else 0.5)
    if '--json' in a: json.dump(R, open(a[a.index('--json') + 1], 'w'), indent=1)
    for s in R['shots']:
        print(f"shot {s['shot']} {s['t']}: {s['kind']}, max pan {s['max_pan_deg_s']}°/s (limit {s['limit_7s_deg_s']}), dwell {s['dwell_s']} s {'; '.join(s['flags'])}")
    for x in R['aliasing']: print(x)
