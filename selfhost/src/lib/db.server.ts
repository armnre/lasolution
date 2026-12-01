// Server-only PostgreSQL access shared by the site, the admin panel and scripts.
import pg from 'pg';

const g = globalThis as unknown as { __lasPool?: pg.Pool };

export function db() {
  g.__lasPool ??= new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.DB_POOL_MAX || 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
  return g.__lasPool;
}

export async function q<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
  const { rows } = await db().query(text, params);
  return rows as T[];
}

export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>) {
  const c = await db().connect();
  try {
    await c.query('BEGIN');
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
