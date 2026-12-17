/** Content identifiers: canonical JSON and a small synchronous SHA-256, the same in Node and the browser.
 * Two values with the same content get the same id, wherever and whenever they were made. */

/** JSON with object keys sorted, so equal content is equal text. */
export const canonical = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map(k => [k, (x as any)[k]])) : x));

const K = new Uint32Array(64);
{ // the first 32 bits of the fractional parts of the cube roots of the first 64 primes
  let n = 0; for (let p = 2; n < 64; p++) { let prime = true; for (let d = 2; d * d <= p; d++) if (p % d === 0) { prime = false; break; }
    if (prime) { const c = Math.cbrt(p); K[n++] = Math.floor((c - Math.floor(c)) * 2 ** 32); } }
}

/** SHA-256 of text or bytes, as 64 hex digits. */
export function sha256(input: string | Uint8Array): string {
  const m = typeof input === 'string' ? new TextEncoder().encode(input) : input, n = m.length;
  const len = ((n + 72) >> 6) << 6, b = new Uint8Array(len); b.set(m); b[n] = 0x80;
  const dv = new DataView(b.buffer); dv.setUint32(len - 8, Math.floor(n / 0x20000000)); dv.setUint32(len - 4, (n << 3) >>> 0);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), w = new Uint32Array(64);
  for (let o = 0; o < len; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15], y = w[i - 2];
      w[i] = w[i - 16] + w[i - 7] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ x >>> 3) + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ y >>> 10);
    }
    let [a, c, d, e, f, g, h, k] = H as unknown as number[];
    for (let i = 0; i < 64; i++) {
      const t1 = (k + ((f >>> 6 | f << 26) ^ (f >>> 11 | f << 21) ^ (f >>> 25 | f << 7)) + ((f & g) ^ (~f & h)) + K[i] + w[i]) | 0;
      const t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & c) ^ (a & d) ^ (c & d))) | 0;
      k = h; h = g; g = f; f = (e + t1) | 0; e = d; d = c; c = a; a = (t1 + t2) | 0;
    }
    H[0] += a; H[1] += c; H[2] += d; H[3] += e; H[4] += f; H[5] += g; H[6] += h; H[7] += k;
  }
  return Array.from(H, x => x.toString(16).padStart(8, '0')).join('');
}

/** A short content id for any plain value. */
export const contentId = (v: unknown): string => sha256(canonical(v)).slice(0, 20);
