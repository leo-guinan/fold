// fold recognition collector (Experiment 10). A Cloudflare Worker: NOT DEPLOYED. Receives a session from the
// recognition page, stores the observation and (separately) any payout handle, and returns a SERVER receipt:
//   received_at  the server's clock (not the participant's)
//   body_sha256  hash of the observation exactly as stored
//   prev         the previous receipt's mac (an append-only chain: no receipt can be back-dated or removed unseen)
//   mac          HMAC-SHA256(RECEIPT_KEY, received_at | body_sha256 | prev | cohort)
// Anyone with RECEIPT_KEY can re-verify every receipt; publishing the chain head (e.g. in a commit) commits to the set.
// No IP addresses are stored. No rewards are computed or paid here.
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function hmac(key, s) { const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, enc.encode(s))); }
const json = (o, status = 200, origin = '*') => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type' } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = env.ALLOWED_ORIGIN || '*';
    if (req.method === 'OPTIONS') return json({}, 204, origin);
    if (url.pathname === '/submit' && req.method === 'POST') {
      if (env.OPEN !== 'true') return json({ error: 'collection is closed' }, 403, origin);
      let S; try { S = await req.json(); } catch { return json({ error: 'not json' }, 400, origin); }
      if (S.protocol !== 'fold-recognition-0.1' || !S.items || !S.participant) return json({ error: 'not a recognition session' }, 400, origin);
      const payout = S.receipt?.payout || null; if (S.receipt) delete S.receipt.payout;           // payout kept apart
      const cohort = S.incentivized ? 'paid' : 'organic';
      const pid = await sha(`${env.PID_SALT}|${S.protocol}|${String(S.participant).trim().toLowerCase()}`);
      const dup = await env.OBS.get(`pid:${pid}`);
      const body = JSON.stringify(S), body_sha256 = await sha(body);
      const received_at = new Date().toISOString(), prev = (await env.OBS.get('head')) || 'genesis';
      const mac = await hmac(env.RECEIPT_KEY, `${received_at}|${body_sha256}|${prev}|${cohort}`);
      const id = 'rcpt-' + mac.slice(0, 16);
      const receipt = { id, received_at, body_sha256, prev, mac, cohort, duplicate_of: dup || null, rewards_active: env.REWARDS_ACTIVE === 'true' };
      await env.OBS.put(`obs:${id}`, JSON.stringify({ receipt, session: S }));
      if (!dup) await env.OBS.put(`pid:${pid}`, id);                                              // first submission counts
      await env.OBS.put('head', mac);
      if (payout) await env.PAY.put(`pay:${id}`, JSON.stringify({ receipt_id: id, payout, cohort }));
      return json({ receipt }, 200, origin);
    }
    if (url.pathname === '/export' && req.method === 'GET') {                                       // private: Leo only
      if (req.headers.get('authorization') !== `Bearer ${env.ADMIN_TOKEN}`) return json({ error: 'forbidden' }, 403, origin);
      const out = []; let cursor;
      do { const r = await env.OBS.list({ prefix: 'obs:', cursor }); for (const k of r.keys) out.push(JSON.parse(await env.OBS.get(k.name))); cursor = r.list_complete ? null : r.cursor; } while (cursor);
      return json({ head: await env.OBS.get('head'), observations: out }, 200, origin);
    }
    return json({ error: 'not found' }, 404, origin);
  },
};
