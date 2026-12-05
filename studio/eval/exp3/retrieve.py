#!/usr/bin/env python3
"""Knowledge retrieval (Experiment 3, part E): which directing hypotheses bear on a production, and why.

Deterministic and cheap: features are read from the production's board and shot list (moves, ops, effects) and
from L0 motion analysis; each knowledge entry has a trigger over those features. Retrieval says a hypothesis is
*applicable*, never that it is true here: each retrieved entry carries the prediction it implies for this film,
to be tested.

    python3 retrieve.py <production-id> [--json out.json]
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motion import analyse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
KB = os.path.join(ROOT, 'knowledge', 'directing.jsonl')


def features(pid):
    src = open(os.path.join(ROOT, 'productions', pid, 'production.mjs')).read()
    spec = json.load(open(os.path.join(ROOT, 'out', pid, 'spec.json')))
    moves = re.findall(r"move: '(\w+)'", src)
    names = re.findall(r"name: '([\w-]+)'", src)
    M = analyse(spec)
    return {
        'moves': moves, 'shot_names': names,
        'reveal_shots': [i + 1 for i, m in enumerate(moves) if m == 'reveal'],
        'over_shoulder': 'overShoulder' in moves,
        'establish_shots': [i + 1 for i, m in enumerate(moves) if m == 'establish'],
        'rings': 'broadcastRings' in src, 'rings_birth_set': bool(re.search(r'birth:\s*[\d.]+', src)),
        'light_events': re.findall(r"op: 'LIGHT', actor: '(\w+)'[^}]*id: '([\w-]+)'", src),
        'agent_changes': bool(re.search(r"op: '(BUILD|SET)', actor: 'leonardo', target: '(?!leonardo)", src)),
        'agent_reach_count': len(re.findall(r"target: 'leonardo'[^\n]*reach", src)),
        'reaction_beat': bool(re.search(r"reach: 1\b", src)),
        'epistemic_specs': 'epistemic:' in src,
        'motion_flags': M['flags'], 'aliasing': [a for a in M['aliasing'] if a['flag']],
        'short_dwell_shots': [s['shot'] for s in M['shots'] if s['dwell_s'] < 1.5],
    }


TRIGGERS = {
    'cause-before-effect-two-shot': lambda F: F['agent_changes'] and F['agent_reach_count'] <= 3 and
        'The character changes things but acts on screen only once or twice: show his action and its effect in one frame before the effect explains itself.',
    'on-screen-minor-event': lambda F: bool(F['light_events']) and
        f"Light-carried events ({', '.join(i for _, i in F['light_events'])}): put them on screen in a medium shot; gate with a light-aware preview, not Workbench.",
    'face-the-camera-for-reaction': lambda F: F['reaction_beat'] and
        'There is a reaction beat (arms raised): stage it facing the camera, in a shot that holds him.',
    'reveal-pan-to-link-objects': lambda F: bool(F['reveal_shots']) and
        f"Reveal in shot(s) {F['reveal_shots']}: hold the revealed subject at least 1.5 s after the pan settles.",
    'withhold-the-payoff': lambda F: F['rings'] and 'Keep the payoff effect off screen until its beat.',
    'effect-onset-at-the-beat': lambda F: F['rings'] and not F['rings_birth_set'] and
        'Rings use the default birth size: the picture will answer the kick late. Birth them large.',
    'exclude-unpaid-distractors': lambda F: bool(F['establish_shots']) and
        f"Establishing shot(s) {F['establish_shots']}: keep out what doesn't pay off.",
    'over-the-shoulder-small-foreground': lambda F: F['over_shoulder'] and 'Over-the-shoulder with a faceless maquette read as an object.',
    'observer-sampling-aliasing': lambda F: bool(F['aliasing']) and 'A periodic channel aliases at the observers\' sampling rate: fix the sampling, not the film.',
    'fixing-motion-flags-without-observation': lambda F: bool(F['motion_flags']) and 'L0 motion flags present: if you slow a move, keep its framing, and check what the shot communicated before replacing it.',
    'light-on-a-glowing-object-reads-as-its-glow': lambda F: any(i == 'sunbeam' for _, i in F['light_events']) and 'A light meant to show a cause falls on a self-lit object: make the source visible.',
    'preview-gate': lambda F: True and 'Use a blind pairwise gate on cheap previews before drafting; light-carried events need the glimpse tier.',
}


def retrieve(pid):
    F = features(pid); K = [json.loads(l) for l in open(KB)]
    out = []
    for k in K:
        t = TRIGGERS.get(k['id']); hit = t(F) if t else False
        out.append({'id': k['id'], 'applies': bool(hit), 'implication': hit if isinstance(hit, str) else None,
                    'confidence_source': k['confidence'], 'context_source': k['context']})
    return {'production': pid, 'features': F, 'retrieved': out}


if __name__ == '__main__':
    R = retrieve(sys.argv[1]); a = sys.argv
    if '--json' in a: json.dump(R, open(a[a.index('--json') + 1], 'w'), indent=1)
    for r in R['retrieved']: print(('✓ ' if r['applies'] else '· ') + r['id'] + (': ' + r['implication'] if r['implication'] else ''))
    print('L0 motion:', R['features']['motion_flags'])
