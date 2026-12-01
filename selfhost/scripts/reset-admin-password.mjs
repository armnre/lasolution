// Usage: node scripts/reset-admin-password.mjs 'new password'
// Saves a new admin password hash in the database (overrides ADMIN_PASSWORD_HASH) and signs out every session.
import pg from 'pg';
import { randomBytes, scryptSync } from 'node:crypto';

const pw = process.argv[2];
if (!pw || pw.length < 10) {
  console.error('password must be at least 10 characters');
  process.exit(1);
}
const salt = randomBytes(16).toString('base64url');
const hash = `scrypt$${salt}$${scryptSync(pw, salt, 64).toString('base64url')}`;
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(
  `INSERT INTO settings(key, value) VALUES ('admin_password_hash', $1), ('session_epoch', $2)
   ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
  [JSON.stringify(hash), JSON.stringify(Date.now())],
);
await client.end();
console.log('admin password updated; all sessions signed out');
