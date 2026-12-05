#!/usr/bin/env python3
"""Observation router v0.3 (Experiment 6; from Experiment 4, part 7): pick the cheapest observer in observers.json that covers a question,
or escalate. A question is declared by kind (what is being asked), never by its expected answer.

Rules (in order):
  1. A question needing a modality an observer lacks (sound, continuous motion, human response) never goes to it.
     Still-frame observers are never used to say that something does NOT move or does NOT sound.
  2. Staging questions (is it in the film, when, how fast) go to deterministic checks when one covers them.
  3. Perception questions (would a viewer see/read X) go to the cheapest model observer whose measured accuracy on
     that question kind meets its bar; below that bar, or with no measurement, escalate.
  4. An observer's own confidence below its escalation threshold escalates to the next observer.
  5. Questions about people (emotion, perceived musical coherence, preference that matters) end at HUMAN, which is
     prepared but has no results yet: the router says so instead of substituting a model.

    python3 route.py <kind> [--confidence c]       # e.g. route.py causal_legibility
    python3 route.py --bench                        # route every benchmark case, with cost
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
OBS = json.load(open(os.path.join(HERE, 'observers-0.3.json')))['observers']

KINDS = {  # question kind -> (needs modalities, staging?, ordered candidates)
    'camera_judder': ({'motion'}, True, ['DET-motion']),
    'camera_velocity': ({'motion'}, True, ['DET-motion']),
    'camera_roll': ({'spec'}, True, ['DET-motion']),
    'subject_dwell': ({'motion'}, True, ['DET-motion']),
    'sampling_aliasing': ({'motion'}, True, ['DET-motion']),
    'music_latency': ({'audio', 'pixels'}, True, ['DET-sync']),
    'perceived_musical_coherence': ({'audio', 'motion', 'person'}, False, ['HUMAN']),
    'null_comparison': ({'pixels'}, True, ['DET-pixel']),
    'causal_staging': ({'spec'}, True, ['DET-staging']),
    'event_staging': ({'spec'}, True, ['DET-staging']),
    'causal_legibility': ({'stills'}, False, ['DET-staging?', 'VIS-min-sonnet', 'PAIR', 'HUMAN']),   # v0.3: staging gate first
    'time_of_day': ({'spec'}, True, ['DET-staging']),                 # v0.3
    'object_motion': ({'spec'}, True, ['DET-staging']),               # v0.3
    'frame_continuity': ({'pixels'}, True, ['DET-pixel']),            # v0.3
    'light_source_legibility': ({'stills', 'light'}, False, ['VIS-min-sonnet', 'HUMAN']),
    'action_legibility': ({'stills'}, False, ['VIS-min-sonnet', 'HUMAN']),
    'object_legibility': ({'stills'}, False, ['VIS-min-sonnet', 'HUMAN']),
    'narrative_reconstruction': ({'stills'}, False, ['L4-sequential', 'HUMAN']),
    'revision_preference': ({'stills'}, False, ['PAIR', 'HUMAN']),
    'emotional_response': ({'person'}, False, ['HUMAN']),
}


def route(kind, confidence=None, staging_verdict=None):
    """staging_verdict: the DET-staging answer for this event if one exists ('agent' / 'no visible agent').
    A causal-legibility question whose event has no staged agent is decided there (nothing to read); one whose
    agent is staged is a perception question and goes on to a model observer."""
    need, staging, cands = KINDS[kind]; path = []
    for c in cands:
        if c == 'DET-staging?':
            if staging_verdict == 'no visible agent': return {'kind': kind, 'observer': 'DET-staging', 'status': 'ok (no staged agent: nothing to read)', 'path': path, 'cost_tokens': 0}
            path.append('DET-staging: agent staged or unknown, legibility needs a viewer'); continue
        o = OBS[c]; missing = need - set(o['modalities'])
        if missing: path.append(f'{c}: lacks {sorted(missing)}'); continue
        acc = o.get('accuracy', {}).get(kind)
        if not o['deterministic'] and c != 'HUMAN':
            if acc is None: path.append(f'{c}: no measured accuracy for {kind}'); continue
            if (acc['value'] if acc['value'] is not None else 0) < o['bar']: path.append(f'{c}: measured {acc["value"]} < bar {o["bar"]}'); continue
            if confidence is not None and confidence < o['escalate_below_confidence']:
                path.append(f'{c}: answer confidence {confidence} < {o["escalate_below_confidence"]}, escalate'); continue
        if c == 'HUMAN' and not o.get('results'):
            return {'kind': kind, 'observer': 'HUMAN', 'status': 'prepared, no results: decision stays open', 'path': path, 'cost_tokens': 0}
        return {'kind': kind, 'observer': c, 'status': 'ok', 'path': path, 'cost_tokens': o['cost_tokens']}
    return {'kind': kind, 'observer': None, 'status': 'no observer can answer this', 'path': path, 'cost_tokens': 0}


BENCH_KIND = {'ca-B': 'causal_legibility', 'ca-C': 'causal_legibility', 'ca-A': 'causal_legibility', 'ca-0': 'causal_legibility',
              'ls-C': 'light_source_legibility', 'ls-A': 'light_source_legibility', 'ls-B': 'light_source_legibility',
              'act-arms0': 'action_legibility', 'act-armsB': 'action_legibility', 'act-candle': 'action_legibility',
              'dw-dc5': 'subject_dwell', 'dw-hold': 'subject_dwell', 'jd-dc5': 'camera_judder', 'jd-tk1': 'camera_judder',
              'al-05': 'sampling_aliasing', 'al-11': 'sampling_aliasing', 'mu-0': 'music_latency', 'mu-tk': 'music_latency',
              'nr-why': 'narrative_reconstruction', 'nu-dc': 'null_comparison', 'nu-or': 'null_comparison',
              'pr-dc': 'revision_preference', 'pr-or': 'revision_preference'}

if __name__ == '__main__':
    a = sys.argv
    if '--bench' in a:
        tot = 0; R = {}
        for cid, k in BENCH_KIND.items():
            r = route(k); R[cid] = r; tot += r['cost_tokens']
            print(f"{cid:11s} {k:26s} -> {str(r['observer']):15s} {r['status']}  {'; '.join(r['path'])}")
        json.dump(R, open(os.path.join(HERE, 'runs', 'ROUTER.json'), 'w'), indent=1); print('routed cost (tokens, est. per case):', tot)
    else:
        print(json.dumps(route(a[1], float(a[a.index('--confidence') + 1]) if '--confidence' in a else None), indent=1))
