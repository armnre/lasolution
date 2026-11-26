// Applies db/*.sql in order, once each.
import pg from 'pg';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../db/', import.meta.url));
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
const done = new Set((await client.query('SELECT name FROM schema_migrations')).rows.map(r => r.name));
for (const f of (await readdir(dir)).filter(f => f.endsWith('.sql')).sort()) {
  if (done.has(f)) continue;
  console.log('applying', f);
  await client.query('BEGIN');
  try {
    await client.query(await readFile(dir + f, 'utf8'));
    await client.query('INSERT INTO schema_migrations(name) VALUES ($1)', [f]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  }
}
console.log('migrations up to date');
await client.end();
