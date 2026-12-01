// Loads data/catalog.json into PostgreSQL the first time (when the products table is empty).
// Re-run with --force to re-import everything that came with the original catalogue (admin edits to those slugs are overwritten).
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const force = process.argv.includes('--force');
const file = fileURLToPath(new URL('../data/catalog.json', import.meta.url));
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const { rows } = await client.query('SELECT count(*)::int AS n FROM products');
if (rows[0].n > 0 && !force) {
  console.log(`catalogue already in database (${rows[0].n} products) — skipping seed`);
  await client.end();
  process.exit(0);
}

const data = JSON.parse(await readFile(file, 'utf8'));
await client.query('BEGIN');
try {
  for (const [i, c] of data.categories.entries()) {
    await client.query(
      `INSERT INTO categories (slug,name,descr,families,parent,sort) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, descr=EXCLUDED.descr, families=EXCLUDED.families, parent=EXCLUDED.parent, sort=EXCLUDED.sort`,
      [c.slug, c.name, c.desc ?? '', JSON.stringify(c.families ?? []), c.parent ?? '', i],
    );
  }
  for (const [i, b] of data.brands.entries()) {
    await client.query(
      `INSERT INTO brands (slug,name,data,sort) VALUES ($1,$2,$3,$4)
       ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, data=EXCLUDED.data, sort=EXCLUDED.sort`,
      [b.slug, b.name, JSON.stringify(b), i],
    );
  }
  for (const [i, s] of data.series.entries()) {
    await client.query(
      `INSERT INTO series (ch,data,sort) VALUES ($1,$2,$3) ON CONFLICT (ch) DO UPDATE SET data=EXCLUDED.data, sort=EXCLUDED.sort`,
      [s.ch, JSON.stringify(s), i],
    );
  }
  for (const [i, p] of data.products.entries()) {
    await client.query(
      `INSERT INTO products (slug,category,brand,status,data,sort,source_url) VALUES ($1,$2,$3,'published',$4,$5,$6)
       ON CONFLICT (slug) DO UPDATE SET category=EXCLUDED.category, brand=EXCLUDED.brand, data=EXCLUDED.data, sort=EXCLUDED.sort, updated_at=now()`,
      [p.slug, p.category, p.brand, JSON.stringify(p), i, p.source || null],
    );
  }
  await client.query('COMMIT');
  console.log(`seeded ${data.categories.length} categories, ${data.brands.length} brands, ${data.series.length} series, ${data.products.length} products`);
} catch (e) {
  await client.query('ROLLBACK');
  throw e;
} finally {
  await client.end();
}
