// Password hashing with scrypt (built into Node, memory-hard) + transparent migration of v0 hashes.
//   new format : scrypt$N$r$p$<salt b64>$<hash b64>
//   legacy (v0): PBKDF2-SHA512, 1000 iterations, hex hash with a separate hex/utf8 salt field
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const pbkdf2 = promisify(crypto.pbkdf2);
const PARAMS = { N: 32768, r: 8, p: 3 }; // ~32 MiB, OWASP-recommended trade-off
const KEYLEN = 64;
const MAXMEM = 128 * 1024 * 1024;

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, KEYLEN, { ...PARAMS, maxmem: MAXMEM });
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('base64'), key.toString('base64')].join('$');
}

function safeEqual(a, b) {
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** @returns {{ok: boolean, needsRehash: boolean}} */
export async function verifyPassword(password, { hash, salt }) {
  if (typeof hash !== 'string' || !hash) return { ok: false, needsRehash: false };

  if (hash.startsWith('scrypt$')) {
    const [, N, r, p, saltB64, keyB64] = hash.split('$');
    const expected = Buffer.from(keyB64, 'base64');
    const key = await scrypt(password, Buffer.from(saltB64, 'base64'), expected.length, { N: +N, r: +r, p: +p, maxmem: MAXMEM });
    const ok = safeEqual(key, expected);
    return { ok, needsRehash: ok && (+N !== PARAMS.N || +r !== PARAMS.r || +p !== PARAMS.p) };
  }

  // v0 legacy: pbkdf2(password, salt, 1000, 64, sha512) -> hex
  if (!salt) return { ok: false, needsRehash: false };
  const key = await pbkdf2(password, salt, 1000, 64, 'sha512');
  const ok = safeEqual(key, Buffer.from(hash, 'hex'));
  return { ok, needsRehash: ok };
}

/** Run a dummy hash so "unknown email" and "wrong password" take the same time (no account enumeration). */
let dummy;
export async function burnTime(password) {
  dummy ??= await hashPassword('dummy-password-for-timing');
  await verifyPassword(password, { hash: dummy });
}
