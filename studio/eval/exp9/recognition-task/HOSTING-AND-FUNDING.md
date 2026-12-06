# Recognition pilot: what Leo needs to decide

Nothing here is live: no page is published, no rewards are active, and no funds are committed.

## Hosting (any one)
- **Static host**: upload this folder as is (index.html, sets.json, img/). Any static host works: GitHub Pages,
  Cloudflare Pages, Netlify, or a Claude artifact page. The page fetches `sets.json` and `img/*` by relative path, so
  it must be served over http(s), not opened as a file. Size: ~1 MB.
- The bundle contains no song, no film and no private material. The answer key
  (`studio/eval/exp9/task-key.private.json`) stays in the repo and must NOT be uploaded.
- Add `noindex` (already in the page) if you want it out of search results.

## Collecting answers (choose one)
1. **Participants send the downloaded file** (email or DM). Zero infrastructure, slower; answers stay private.
2. **A form endpoint** (e.g. a private form service or a small serverless function) that accepts the JSON. Needs one
   small change in the page (POST on save) and a privacy note naming where answers go.

## Rewards (prepared, inactive)
- `studio/eval/exp8/rewards/config.json`: set `active: true`, a `completion_reward` amount, and the caps for
  `retroactive_replication` and `intervention_validation` when you decide them. All are null now.
- Completion is the only basis for the base reward: a finished session with a non-trivial answer per picture.
  Never sentiment, never agreement with the studio, never "correctness".
- Payouts: `ledger.py` writes a *pending* batch only. You authorize each batch and send the funds yourself. No smart
  contracts, no tradable instruments, nothing a participant must buy.
- Separate incentivized (`?incentive=1`) and organic participants in every report.

## Sizing a first pilot (for your decision)
- 11 pictures per participant, ~6-10 minutes (estimate; the page records real per-picture seconds).
- 10 participants per set (A = original assets, B = revised) would show whether people share the model observers'
  confusions (drying rack, light panel, open book). Smaller samples are calibration only.
- Cost = participants x your completion reward (+ capped retroactive amounts later, if replications occur).

## After results arrive
`python3 studio/eval/exp9/rewards/claims.py ingest studio/eval/exp9/task-key.private.json results/*.json`
then compare with the model observers (agreement, shared / human-only / model-only confusions, time per session).
