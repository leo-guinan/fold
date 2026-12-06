#!/usr/bin/env python3
"""Observation claims and retroactive validation (Experiment 9, part 9). Extends exp8/rewards: every answer about
one picture becomes a timestamped CLAIM tied to an asset version (via the private key, never via the hosted page).
Later evidence is recorded in three separate categories, never conflated:
  organic_replication        another ORGANIC (unpaid) participant independently makes a claim coded the same
  experimental_corroboration  a registered blind experiment reaches the same reading (model or human observers)
  intervention_validation     the studio changed the asset because of the claim AND a registered blind comparison
                              showed the change improved recognition
Reward eligibility (when rewards are active) is completion-only for the base reward; retroactive amounts attach to a
claim's validated evidence, capped, and never to agreement with the studio's intent or to sentiment. Model claims are
recorded for evidence but are never reward-eligible. Nothing here sends funds.

    python3 claims.py ingest key.json sessions/*.json
    python3 claims.py evidence <claim_id> <category> "<what>" [ref]
    python3 claims.py report
"""
import json, os, sys, time
H = os.path.dirname(os.path.abspath(__file__)); DB = os.path.join(H, 'claims.json')
CATS = ('organic_replication', 'experimental_corroboration', 'intervention_validation')
CFG = json.load(open(os.path.join(H, '..', '..', 'exp8', 'rewards', 'config.json')))


def load(): return json.load(open(DB)) if os.path.exists(DB) else {'claims': {}, 'interventions': [], 'note': 'evidence record; not a payment record'}
def save(D): json.dump(D, open(DB, 'w'), indent=1)


def ingest(key, paths):
    D = load(); K = json.load(open(key))
    for p in paths:
        S = json.load(open(p)); r = S.get('receipt') or {}
        for img, a in S.get('items', {}).items():
            cid = f"{r.get('id', 'obs-?')}:{img}"; k = K[img]
            D['claims'][cid] = {'observer': 'human', 'incentivized': bool(S.get('incentivized')), 'receipt': r.get('id'), 'at': a.get('at'), 'image': img,
                                'asset': k['obj'], 'version': k['version'], 'light': k['light'], 'text': a.get('what'), 'confidence': a.get('confidence'),
                                'features': a.get('features'), 'alternatives': a.get('alternatives'), 'coded': None, 'private': True, 'evidence': {c: [] for c in CATS}}
    save(D); return D


def add_claim(cid, **kw):
    D = load(); D['claims'][cid] = {'private': True, 'coded': None, 'evidence': {c: [] for c in CATS}, **kw}; save(D)


def evidence(cid, cat, what, ref=None):
    assert cat in CATS, cat
    D = load(); c = D['claims'][cid]; c['evidence'][cat].append({'what': what, 'ref': ref, 'recorded': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())})
    if cat in ('organic_replication', 'experimental_corroboration'): c['private'] = False   # independently replicated: may be shared
    save(D)


def report():
    D = load(); rows = []
    for cid, c in D['claims'].items():
        ev = {k: len(v) for k, v in c['evidence'].items()}
        eligible = c['observer'] == 'human'   # model claims never earn rewards
        rows.append({'claim': cid, 'observer': c['observer'], 'asset': f"{c['asset']}@{c['version']}", 'text': c['text'], 'evidence': ev, 'reward_eligible_kind': eligible})
    return {'active': CFG['active'], 'claims': rows, 'interventions': D['interventions'], 'payout': 'NOT ACTIVE: nothing owed or sent' if not CFG['active'] else 'pending authorization only'}


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'ingest': ingest(sys.argv[2], sys.argv[3:]); print('ok')
    elif cmd == 'evidence': evidence(*sys.argv[2:6]); print('ok')
    else: print(json.dumps(report(), indent=1))
