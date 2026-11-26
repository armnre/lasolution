// Usage: node scripts/hash-password.mjs 'your-password'  -> prints ADMIN_PASSWORD_HASH value
import { randomBytes, scryptSync } from 'node:crypto';
const pw = process.argv[2];
if (!pw || pw.length < 10) { console.error('password must be at least 10 characters'); process.exit(1); }
const salt = randomBytes(16).toString('base64url');
console.log(`scrypt$${salt}$${scryptSync(pw, salt, 64).toString('base64url')}`);
