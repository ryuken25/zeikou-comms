// Usage: node scripts/hash-admin-password.mjs '<password>'
// Prints a value for the ADMIN_PASSWORD_HASH env var.
import { randomBytes, scryptSync } from 'node:crypto';

const pw = process.argv[2];
if (!pw) {
  console.error("usage: node scripts/hash-admin-password.mjs '<password>'");
  process.exit(1);
}
const N = 16384;
const salt = randomBytes(16);
const hash = scryptSync(pw, salt, 32, { N, r: 8, p: 1 });
console.log(`scrypt:${N}:${salt.toString("base64")}:${hash.toString("base64")}`);
