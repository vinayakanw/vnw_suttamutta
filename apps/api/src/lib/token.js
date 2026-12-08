// Minimal HMAC-SHA256 signed bearer tokens:  v1.<payload b64url>.<signature b64url>
// Stateless, expiring, constant-time verification. Payload: { sub, iat, exp }.
import crypto from 'node:crypto';

const b64 = (buf) => Buffer.from(buf).toString('base64url');
const sign = (data, secret) => crypto.createHmac('sha256', secret).update(data).digest();

export function signToken(sub, secret, ttlSec, now = Date.now()) {
  const iat = Math.floor(now / 1000);
  const body = b64(JSON.stringify({ sub, iat, exp: iat + ttlSec }));
  return `v1.${body}.${b64(sign(`v1.${body}`, secret))}`;
}

/** @returns {{sub:string, iat:number, exp:number} | null} */
export function verifyToken(token, secret, now = Date.now()) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;
  const expected = sign(`v1.${parts[1]}`, secret);
  let given;
  try { given = Buffer.from(parts[2], 'base64url'); } catch { return null; }
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return payload.exp > Math.floor(now / 1000) && payload.sub ? payload : null;
  } catch { return null; }
}
