# Recognition pilot: deployment checklist (nothing below has been done)

Prepared: `recognition-task/` (static page, 16 neutral stills, no audio, no identities), `collector/` (a Cloudflare
Worker that stores observations and payout handles in separate stores and returns a server-timestamped, HMAC-chained
receipt), `collector/verify.py` (re-verifies every receipt and the chain from an export).

## Decisions only Leo can make
1. **Publish?** Where the page lives (any static host; it needs http(s)). The answer key stays in the repo.
2. **Collection:** deploy the Worker (Cloudflare account, `wrangler deploy`) or keep the file-return fallback.
3. **Rewards:** amount per completed session, caps for retroactive replication and intervention validation,
   currency, who pays and how. All are null; the ledger never sends funds.
4. **Cohorts:** how paid participants are recruited (they get `?incentive=1`) versus organic ones.
5. **Consent text:** the page says answers stay private and that rewards are inactive; review the wording.

## Steps once decided
- [ ] `wrangler kv namespace create OBS` and `... PAY`; put the ids in `wrangler.toml` (from `wrangler.toml.example`).
- [ ] `wrangler secret put RECEIPT_KEY`, `PID_SALT`, `ADMIN_TOKEN` (random, kept by Leo only).
- [ ] Set `ALLOWED_ORIGIN` to the page's host; `wrangler deploy`; then `OPEN = "true"` when the study opens.
- [ ] Set `ENDPOINT` in `recognition-task/index.html` to the Worker's `/submit` URL; host the folder.
- [ ] Test with one session of your own; `curl -H "authorization: Bearer $ADMIN_TOKEN" <worker>/export > export.json`
      and `RECEIPT_KEY=... python3 verify.py export.json` must print "all receipts verify".
- [ ] Commit the chain head (the export's `head`) to the repo after each batch: a public, timestamped commitment that
      the set of receipts existed then and has not been edited since.
- [ ] Only if rewards are approved: set `active: true` and amounts in `exp8/rewards/config.json`; run the ledger; it
      writes a pending batch for your authorization.

## Properties (what the design guarantees, and what it does not)
- Receipt time comes from the server, chained: a receipt cannot be back-dated or dropped without breaking the chain.
  It is only as trustworthy as the secret key and the published chain heads.
- Payout handles are never stored with answers. Duplicates (same code, case-insensitive, salted hash) are kept but
  marked `duplicate_of`; only the first counts.
- No IP addresses are stored. Answers are private until independently replicated (`exp9/rewards/claims.py`).
- Eligibility never reads ratings, sentiment or whether an answer is "correct".
