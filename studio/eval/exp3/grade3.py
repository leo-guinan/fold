#!/usr/bin/env python3
"""Grade L4 transcripts into four knowledge states, blind to which film (variant) each came from.

    python3 grade3.py jobs <observer-id> ...      # shuffled, relabelled transcripts in batches, one prompt per batch x model
    python3 grade3.py ingest                      # read grader outputs, unblind, write l4.grades.json
    python3 grade3.py analyse                     # rates per film, loss decomposition, causal measures -> l4.result.json

A transcript is graded against its own film's event list (needed to recognise false claims). Each proposition gets,
per transcript: acq (first shot in whose state it appears, or null), and 0 / 0.5 / 1 for salient (summary probe),
free (free-recall probe) and cued (any of the four cued probes). 'accessible' = max(salient, free, cued).
"""
import json, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from observe3 import collect, ROOT

HERE = os.path.dirname(os.path.abspath(__file__)); PRE = json.load(open(os.path.join(HERE, 'causal.prereg.json')))
JOBS = os.path.join(ROOT, 'grade'); KEYS = os.path.join(ROOT, '.grade-keys.json')

COMMON = ("An old workshop: a desk with a candle, tall bookshelves, a wooden radio with an antenna by a window, a board on a stand with "
          "red and green beads on rods (an abacus) near the radio, and a workbench with brass gears. One robed figure in red (a wooden maquette, no face). "
          "It begins at night and dawn comes: the windows and room grow bright and warm.")
TRUTH = {
    'f0': COMMON + " Events: the radio's valves and dial start to glow (about 5.5 s) while the figure sits at the desk; nobody touches it. "
          "The candle goes out (about 8 s) without the figure doing anything visible. Beads on the abacus move one at a time. Rings rise from the antenna "
          "on the beat from when the radio glows. Near the end the figure raises his arms; the gears on the bench turn at the end.",
    'fB': COMMON + " Events: as daylight reaches the desk (about 4.2 s) the figure reaches out and the candle goes out. He crosses the room to the radio "
          "(5.5-8 s), reaches to it, and only then (about 8.6 s) it lights up. Beads on the abacus move one at a time (a lamp lights it). Rings rise "
          "from the antenna on the beat only from about 15.5 s (ON AIR). At the end he turns to the room and raises his arms; the gears turn on the beat.",
    'fA': COMMON + " Events: as daylight reaches the desk (about 4.2 s) the figure reaches out and the candle goes out. A warm beam of morning sun "
          "falls on the radio and brightens (from about 5 s); the figure stays at his desk; the radio lights up (about 8.6 s) in the sunlight, untouched. "
          "Beads on the abacus move one at a time (a lamp lights it). Rings rise from the antenna on the beat only from about 15.5 s (ON AIR). At the end "
          "he turns to the room and raises his arms, at his desk; the gears turn on the beat.",
    'fC': COMMON + " Events: as daylight reaches the desk (about 4.2 s) the figure reaches out and the candle goes out. A warm beam of morning sun "
          "falls on the radio and brightens (from about 5 s); the figure crosses the room to the sunlit radio (5.5-8 s), reaches to it, and only then "
          "(about 8.6 s) it lights up. Beads on the abacus move one at a time (a lamp lights it). Rings rise from the antenna on the beat only from about "
          "15.5 s (ON AIR). At the end he turns to the room and raises his arms; the gears turn on the beat.",
}


def text(T):
    L = []
    for s in T['shots']:
        if not s: continue
        L.append(f"[after shot {s.get('shot')}] new: " + '; '.join(s.get('new_this_shot', [])))
        if s.get('causal_relations'): L.append('  causes: ' + '; '.join(f"{c.get('cause')} -> {c.get('effect')} ({c.get('confidence')})" for c in s['causal_relations']))
        if s.get('predictions'): L.append('  predicts: ' + '; '.join(s['predictions']))
        L.append('  story so far: ' + str(s.get('story_so_far', '')))
    for k, v in T['probes'].items():
        L.append(f'[probe {k}] ' + json.dumps({x: y for x, y in v.items() if x != 'probe'}, ensure_ascii=False))
    return '\n'.join(L)


def jobs(oids, per=6):
    os.makedirs(JOBS, exist_ok=True); rnd = random.Random(31); items = []
    for o in oids:
        T = collect(o); items.append((o, T['film'], text(T)))
    rnd.shuffle(items); keys = {}; batches = [items[i:i + per] for i in range(0, len(items), per)]
    props = '\n'.join(f'{k}: {v}' for k, v in PRE['propositions'].items())
    for b, batch in enumerate(batches, 1):
        parts = []
        for j, (o, film, t) in enumerate(batch, 1):
            tid = f't{b}{j}{rnd.randrange(100, 999)}'; keys[tid] = {'observer': o, 'film': film}
            parts.append(f"=== TRANSCRIPT {tid}\nWHAT ACTUALLY HAPPENS ON SCREEN IN THIS FILM: {TRUTH[film]}\n--- observer's record:\n{t}")
        P = f"""You grade what viewers of a short silent animated film understood. Each transcript below is one viewer's record: their notes after each shot, then their answers to six questions (summary, free recall, then cued questions about light/time, the figure, changes and causes, and timing). Several films differ slightly; each transcript comes with a factual description of ITS film.

For each transcript and each proposition below, decide whether the viewer expressed it (in their own words; same meaning is enough):
- acq: the first shot number in whose notes (new/causes/predicts/story) it appears, or null
- sal: in the summary probe? 1 = clearly, 0.5 = partly or hedged, 0 = no
- free: in the free-recall probe? (1 / 0.5 / 0)
- cued: in any of the cued probes (light, figure, causes, timing)? (1 / 0.5 / 0)
Judge a proposition expressed only if the viewer states it, not if it is merely compatible with what they said. A proposition that is false for that film can still be expressed (e.g. a viewer may say the figure turned on the radio when he did not): grade what they said.
Also list, per transcript, every FALSE claim (contradicting its film's description; ignore hedged guesses explicitly marked as unsure below 0.3 confidence) and the viewer's explanations for the radio lighting up, each with the confidence they gave.

PROPOSITIONS
{props}

Write ONLY this JSON to {JOBS}/out_BATCH_MODEL.json with the Write tool:
{{"transcripts": {{"<id>": {{"props": {{"FL1": {{"acq": 1, "sal": 1, "free": 1, "cued": 0}}, "...": {{}}}},
  "false": [{{"claim": "...", "where": "shot N | probe name"}}],
  "radio_causes": [{{"cause": "...", "confidence": 0.0, "kind": "figure | morning/light | signal/broadcast | by itself | other"}}]}}}}}}
Every transcript, every proposition (FL1-FL14, CX1-CX5). Then reply only: done

{chr(10).join(parts)}"""
        for model in ('opus', 'sonnet'):
            open(os.path.join(JOBS, f'job_{b}_{model}.txt'), 'w').write(P.replace('BATCH', str(b)).replace('MODEL', model))
    json.dump(keys, open(KEYS, 'w'), indent=1); print(len(batches), 'batches ->', JOBS)


def ingest():
    keys = json.load(open(KEYS)); G = []
    for f in sorted(os.listdir(JOBS)):
        if not f.startswith('out_'): continue
        _, b, model = f[:-5].split('_'); D = json.load(open(os.path.join(JOBS, f)))
        for tid, v in D['transcripts'].items():
            if tid not in keys: continue
            G.append({'grader': model, 'batch': b, **keys[tid], **v})
    json.dump(G, open(os.path.join(HERE, 'l4.grades.json'), 'w'), indent=1); print(len(G), 'graded transcripts')


def analyse(th=0.5, out='l4.result.json'):
    G = json.load(open(os.path.join(HERE, 'l4.grades.json'))); props = list(PRE['propositions'])
    films = sorted({g['film'] for g in G}); R = {'per_film': {}, 'observers': {}}
    # average the two graders per observer
    by = {}
    for g in G: by.setdefault(g['observer'], []).append(g)
    obs = {}
    for o, gs in by.items():
        P = {}
        for p in props:
            cells = [g['props'].get(p, {}) for g in gs]
            acq = [c.get('acq') for c in cells]
            P[p] = {'acq': sum(1 for a in acq if a) / len(acq), 'sal': sum(c.get('sal', 0) or 0 for c in cells) / len(cells),
                    'free': sum(c.get('free', 0) or 0 for c in cells) / len(cells), 'cued': sum(c.get('cued', 0) or 0 for c in cells) / len(cells)}
            P[p]['acc'] = max(P[p]['sal'], P[p]['free'], P[p]['cued'])
        obs[o] = {'film': gs[0]['film'], 'props': P, 'false': [len(g.get('false', [])) for g in gs],
                  'radio_causes': [g.get('radio_causes', []) for g in gs], 'graders': [g['grader'] for g in gs]}
    R['observers'] = obs
    # grader agreement on accessible (binarised at 0.5)
    agree = []
    for o, gs in by.items():
        if len(gs) < 2: continue
        for p in props:
            a = [max(g['props'].get(p, {}).get(k, 0) or 0 for k in ('sal', 'free', 'cued')) >= th for g in gs[:2]]; agree.append(a[0] == a[1])
    R['grader_agreement_accessible'] = round(sum(agree) / max(len(agree), 1), 3)
    for f in films:
        O = [v for v in obs.values() if v['film'] == f]; n = len(O)
        rate = lambda p, k: round(sum(o['props'][p][k] for o in O) / n, 3)
        R['per_film'][f] = {'n': n, 'rates': {p: {k: rate(p, k) for k in ('acq', 'sal', 'free', 'cued', 'acc')} for p in props},
                            'false_claims_mean': round(sum(sum(o['false']) / len(o['false']) for o in O) / n, 2)}
        FL = [p for p in props if p.startswith('FL')]
        m = lambda k: round(sum(R['per_film'][f]['rates'][p][k] for p in FL) / len(FL), 3)
        R['per_film'][f]['FL_mean'] = {k: m(k) for k in ('acq', 'sal', 'free', 'acc')}
        # loss decomposition over FL props: share of (observer, prop) cells by where they were lost
        cells = [(o['props'][p]) for o in O for p in FL]
        R['per_film'][f]['loss'] = {
            'never_acquired_or_expressed': round(sum(1 for c in cells if c['acq'] < th and c['acc'] < th) / len(cells), 3),
            'acquired_not_accessible': round(sum(1 for c in cells if c['acq'] >= th and c['acc'] < th) / len(cells), 3),
            'accessible_only_when_cued': round(sum(1 for c in cells if c['acc'] >= th and max(c['sal'], c['free']) < th) / len(cells), 3),
            'accessible_not_salient': round(sum(1 for c in cells if c['acc'] >= th and c['sal'] < th) / len(cells), 3),
            'salient': round(sum(1 for c in cells if c['sal'] >= th) / len(cells), 3)}
        # causal coexistence: an observer holds both the figure and a morning link to the radio
        both = []
        for o in O:
            P = o['props']; fig = P['CX2']['acc'] >= th; dawn = max(P['CX3']['acc'], P['CX4']['acc']) >= th
            both.append({'figure': fig, 'dawn': dawn, 'both': fig and dawn, 'chain': P['CX5']['acc'] >= th,
                         'dawn_salient': max(P['CX3']['sal'], P['CX4']['sal']) >= th, 'figure_salient': P['CX2']['sal'] >= th})
        R['per_film'][f]['causal'] = {k: round(sum(b[k] for b in both) / n, 3) for k in both[0]}
    R['threshold'] = th; json.dump(R, open(os.path.join(HERE, out), 'w'), indent=1)
    for f in films:
        F = R['per_film'][f]; print(f, 'n', F['n'], 'FL', F['FL_mean'], 'causal', F['causal'], 'false', F['false_claims_mean']); print('   loss', F['loss'])
    print('grader agreement', R['grader_agreement_accessible'])


if __name__ == '__main__':
    c = sys.argv[1]
    if c == 'jobs': jobs(sys.argv[2:])
    elif c == 'ingest': ingest()
    elif c == 'analyse': analyse(float(sys.argv[2]) if len(sys.argv) > 2 else 0.5, sys.argv[3] if len(sys.argv) > 3 else 'l4.result.json')
