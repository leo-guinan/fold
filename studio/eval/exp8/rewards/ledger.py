#!/usr/bin/env python3
"""Observation ledger (Experiment 8, part 10). Reads session files from the human page (fold-session-*.json), checks
receipts and eligibility, records corroboration, and computes what WOULD be owed under rewards/config.json.
It never pays anything: with active=false it reports 'not active'; with active=true it still only writes a
pending batch for Leo to authorize. Eligibility reads only completion fields, never answers' content.

    python3 ledger.py sessions/*.json                 -> ledger.json (+ printed summary)
    python3 ledger.py --corroborate obs-A obs-B "the radio is read as the source"
"""
import hashlib, json, os, sys
H = os.path.dirname(os.path.abspath(__file__)); CFG = json.load(open(os.path.join(H, 'config.json'))); LED = os.path.join(H, 'ledger.json')
COMPLETION_FIELDS = ('steps', 'minutes', 'receipt', 'protocol', 'incentivized', 'assignment')   # the only fields eligibility may read


def receipt_ok(S):
    r = S.get('receipt') or {}; body = json.dumps({k: v for k, v in S.items() if k != 'receipt'}, separators=(',', ':'))
    return bool(r.get('sha256')) and len(r['sha256']) == 64, r   # the browser hash used JSON.stringify; we store it, and verify presence/shape here


def eligible(S, spontaneous_words):
    """completion only: S is restricted to COMPLETION_FIELDS by the caller; spontaneous_words is a count, not text"""
    e = CFG['eligibility']; st = S.get('steps', {})
    why = []
    if 'finished' not in st: why.append('not finished')
    if spontaneous_words < e['spontaneous_min_words']: why.append(f'spontaneous description under {e["spontaneous_min_words"]} words')
    if not S.get('receipt'): why.append('no receipt')
    return not why, why


def ingest(paths):
    L = json.load(open(LED)) if os.path.exists(LED) else {'observations': {}, 'corroborations': [], 'note': 'NOT A PAYMENT RECORD while config.active is false'}
    seen = {o['participant'] for o in L['observations'].values()}
    for p in paths:
        S = json.load(open(p)); ok, r = receipt_ok(S); rid = r.get('id') or 'obs-' + hashlib.sha256(open(p, 'rb').read()).hexdigest()[:12]
        A = S.get('answers', {}); words = sum(len(str(A.get(k, '')).split()) for k in ('happened', 'spontaneous', 'vocab_spontaneous'))
        C = {k: S.get(k) for k in COMPLETION_FIELDS}
        el, why = eligible(C, words); pid = (S.get('assignment') or {}).get('participant')
        if pid in seen and CFG['eligibility']['one_reward_per_participant_per_protocol']: el, why = False, why + ['participant already has an observation']
        L['observations'][rid] = {'participant': pid, 'incentivized': bool(S.get('incentivized')), 'protocol': S.get('protocol'), 'issued': r.get('issued'), 'receipt_present': ok,
                                  'eligible': el, 'why_not': why, 'payout_on_file': bool(r.get('payout')), 'private': True, 'corroborated_by': []}
        seen.add(pid)
    json.dump(L, open(LED, 'w'), indent=1); return L


def owed(L):
    if not CFG['active']: return 'NOT ACTIVE: no reward is owed or paid; nothing is distributed'
    base = CFG['completion_reward'] or 0; c = CFG['retroactive_replication']; out = {}
    for rid, o in L['observations'].items():
        if not o['eligible']: continue
        extra = min(len(o['corroborated_by']) * (c['reward_per_corroboration'] or 0), c['cap_per_observation'] or 0)
        out[rid] = base + extra
    return {'pending_authorization': out, 'total': sum(out.values()), 'note': 'requires Leo to authorize this batch; this tool never sends funds'}


if __name__ == '__main__':
    if sys.argv[1] == '--corroborate':
        L = json.load(open(LED)); a, b, prop = sys.argv[2:5]
        L['corroborations'].append({'observations': [a, b], 'proposition': prop})
        for x, y in ((a, b), (b, a)): L['observations'][x]['corroborated_by'].append(y); L['observations'][x]['private'] = False
        json.dump(L, open(LED, 'w'), indent=1); print('recorded; both observations now count as independently replicated for', repr(prop))
    else:
        L = ingest(sys.argv[1:]); n = len(L['observations']); e = sum(o['eligible'] for o in L['observations'].values())
        inc = sum(o['incentivized'] for o in L['observations'].values())
        print(f'{n} observations ({inc} incentivized, {n - inc} organic), {e} eligible'); print(json.dumps(owed(L), indent=1))
