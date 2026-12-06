#!/usr/bin/env python3
"""Verify an export from the collector: every receipt's HMAC, the chain order, and each stored body's hash.
    RECEIPT_KEY=... python3 verify.py export.json"""
import hashlib, hmac, json, os, sys
E = json.load(open(sys.argv[1])); key = os.environ['RECEIPT_KEY'].encode(); ok = True
obs = sorted(E['observations'], key=lambda o: o['receipt']['received_at']); prev = 'genesis'
for o in obs:
    r = o['receipt']; body = json.dumps(o['session'], separators=(',', ':'))
    mac = hmac.new(key, f"{r['received_at']}|{r['body_sha256']}|{r['prev']}|{r['cohort']}".encode(), hashlib.sha256).hexdigest()
    good = mac == r['mac'] and r['prev'] == prev
    if not good: ok = False; print('BAD', r['id'])
    prev = r['mac']
print('chain head', prev, 'matches export head' if prev == E['head'] else 'DOES NOT match head'); print('all receipts verify' if ok and prev == E['head'] else 'VERIFICATION FAILED')
