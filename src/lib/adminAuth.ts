import 'server-only';
import { scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, verifySession } from './adminSession';

function scrypt(pw: string, salt: Buffer, len: number, N: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(pw, salt, len, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/**
 * Credentials come from env only: ADMIN_USERNAME and ADMIN_PASSWORD_HASH in the
 * form `scrypt:<N>:<saltB64>:<hashB64>` (the older `$`-separated form also works, but `$` gets eaten by variable expansion in `.env` files) (make one with
 * `node scripts/hash-admin-password.mjs '<password>'`). Nothing about the
 * password is in the repo.
 */
export function adminConfigured() {
  return Boolean(
    process.env.ADMIN_USERNAME?.trim() &&
      process.env.ADMIN_PASSWORD_HASH?.trim() &&
      (process.env.ADMIN_SESSION_SECRET?.trim().length ?? 0) >= 32,
  );
}

export async function checkCredentials(username: string, password: string): Promise<boolean> {
  const wantUser = process.env.ADMIN_USERNAME?.trim() ?? '';
  const stored = process.env.ADMIN_PASSWORD_HASH?.trim() ?? '';
  const [algo, nStr, saltB64, hashB64] = stored.split(/[:$]/);
  if (algo !== 'scrypt' || !nStr || !saltB64 || !hashB64 || !wantUser) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const got = await scrypt(password, Buffer.from(saltB64, 'base64'), expected.length, Number(nStr));
  const a = Buffer.from(username.normalize('NFC'));
  const b = Buffer.from(wantUser.normalize('NFC'));
  const userOk = a.length === b.length && timingSafeEqual(a, b);
  return timingSafeEqual(got, expected) && userOk;
}

/** For route handlers and server components: the session payload, or null. */
export async function currentAdmin() {
  return verifySession(cookies().get(SESSION_COOKIE)?.value);
}
