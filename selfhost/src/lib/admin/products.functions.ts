import { z } from 'zod';
import { createServerFn } from '@tanstack/react-start';
import { ZiteError } from 'zitejs/start';
import { q, tx } from '../db.server';
import { logActivity, requireAdmin } from '../auth.server';
import { bumpCatalog } from '../catalog.server';
import type { Product } from '../types';
import { mechFor, uniqueSlug } from './products.server';

export const PRODUCT_STATUSES = ['published', 'draft', 'hidden'] as const;

const mediaSchema = z.object({
  kind: z.enum(['image', 'animated', 'video']),
  src: z.string().min(1).max(1000),
  webm: z.string().max(1000).optional(),
  poster: z.string().max(1000).optional(),
  alt: z.string().max(300).optional(),
  w: z.number().optional(),
  h: z.number().optional(),
});
export type MediaInput = z.infer<typeof mediaSchema>;

const pair = z.tuple([z.string().max(500), z.string().max(4000)]);
const productInput = z.object({
  slug: z.string().max(100).regex(/^[a-z0-9-]*$/, { error: 'نامک فقط حروف کوچک انگلیسی، عدد و خط تیره' }),
  name: z.string().trim().min(2, { error: 'نام محصول را وارد کنید' }).max(300),
  model: z.string().trim().max(200),
  category: z.string().min(1, { error: 'دسته را انتخاب کنید' }),
  brand: z.string().min(1, { error: 'برند را انتخاب کنید' }),
  metaTitle: z.string().max(300),
  short: z.string().max(1000),
  intro: z.string().max(20000),
  use: z.string().max(10000),
  guide: z.string().max(20000),
  gaps: z.string().max(5000),
  features: z.array(z.string().max(1000)).max(100),
  specs: z.array(pair).max(200),
  faq: z.array(pair).max(100),
  price: z.number().min(0),
  priceMax: z.number().min(0).optional(),
  priceDate: z.string().max(40).optional(),
  code: z.string().max(100).optional(),
  outOfStock: z.boolean(),
  source: z.string().max(1000),
  sourceLabel: z.string().max(200).optional(),
  mechType: z.string().max(60),
  media: z.array(mediaSchema).max(60),
});
export type ProductInput = z.infer<typeof productInput>;

const SORT = {
  updated: 'p.updated_at DESC',
  name: 'p.data->>\'name\' ASC',
  price: '(p.data->>\'price\')::numeric DESC NULLS LAST',
  order: 'p.sort, p.id',
} as const;

export const listAdminProducts = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      q: z.string().optional(),
      category: z.string().optional(),
      brand: z.string().optional(),
      status: z.enum(PRODUCT_STATUSES).optional(),
      stock: z.enum(['in', 'out', 'noprice']).optional(),
      sort: z.enum(['updated', 'name', 'price', 'order']).optional(),
      page: z.number().int().min(0).default(0),
      size: z.number().int().min(10).max(200).default(30),
    }),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const where: string[] = [];
    const params: unknown[] = [];
    const add = (sql: (p: string) => string, v: unknown) => {
      params.push(v);
      where.push(sql(`$${params.length}`));
    };
    if (data.q) add(p => `(p.slug ILIKE ${p} OR p.data->>'name' ILIKE ${p} OR p.data->>'model' ILIKE ${p} OR p.data->>'code' ILIKE ${p})`, `%${data.q.trim()}%`);
    if (data.category) add(p => `(p.category = ${p} OR p.category IN (SELECT slug FROM categories WHERE parent = ${p}))`, data.category);
    if (data.brand) add(p => `p.brand = ${p}`, data.brand);
    if (data.status) add(p => `p.status = ${p}`, data.status);
    if (data.stock === 'out') where.push(`(p.data->>'outOfStock')::boolean IS TRUE`);
    if (data.stock === 'in') where.push(`(p.data->>'outOfStock')::boolean IS NOT TRUE`);
    if (data.stock === 'noprice') where.push(`COALESCE((p.data->>'price')::numeric,0) = 0`);
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows, counts] = await Promise.all([
      q(
        `SELECT p.id, p.slug, p.status, p.category, p.brand, p.updated_at, p.source_url,
           p.data->>'name' AS name, p.data->>'model' AS model, (p.data->>'price')::float8 AS price,
           (p.data->>'outOfStock')::boolean AS out_of_stock, p.data->>'code' AS code,
           COALESCE(p.data->'photos'->0->>'src', (SELECT m->>'src' FROM jsonb_array_elements(COALESCE(p.data->'media','[]')) m WHERE m->>'kind' <> 'video' LIMIT 1),
                    (SELECT m->>'poster' FROM jsonb_array_elements(COALESCE(p.data->'media','[]')) m LIMIT 1)) AS thumb,
           jsonb_array_length(COALESCE(p.data->'media','[]')) AS media_count,
           p.data->'mech' AS mech,
           c.name AS cat_name, COUNT(*) OVER() AS total
         FROM products p LEFT JOIN categories c ON c.slug = p.category
         ${w} ORDER BY ${SORT[data.sort ?? 'updated']} LIMIT ${data.size} OFFSET ${data.page * data.size}`,
        params,
      ),
      q<{ status: string; n: number }>(`SELECT status, COUNT(*)::int AS n FROM products GROUP BY 1`),
    ]);
    const total = Number(rows[0]?.total ?? 0);
    return {
      total,
      pages: Math.max(1, Math.ceil(total / data.size)),
      byStatus: Object.fromEntries(counts.map(c => [c.status, c.n])) as Record<string, number>,
      items: rows.map(r => ({
        id: String(r.id),
        slug: String(r.slug),
        status: String(r.status),
        name: String(r.name ?? ''),
        model: String(r.model ?? ''),
        code: String(r.code ?? ''),
        category: String(r.category),
        catName: String(r.cat_name ?? r.category),
        brand: String(r.brand),
        price: Number(r.price ?? 0),
        outOfStock: Boolean(r.out_of_stock),
        thumb: (r.thumb as string | null) ?? null,
        mediaCount: Number(r.media_count ?? 0),
        mech: r.mech as Product['mech'],
        sourceUrl: (r.source_url as string | null) ?? null,
        updatedAt: (r.updated_at as Date).toISOString(),
      })),
    };
  });

export const getProductFormOptions = createServerFn({ method: 'GET' }).handler(async () => {
  await requireAdmin();
  const [cats, brands, mechs] = await Promise.all([
    q<{ slug: string; name: string; parent: string }>('SELECT slug, name, parent FROM categories ORDER BY sort, name'),
    q<{ slug: string; name: string; fa: string }>(`SELECT slug, name, data->>'fa' AS fa FROM brands ORDER BY sort, name`),
    q<{ t: string; n: number; mech: Product['mech'] }>(`SELECT DISTINCT ON (data->'mech'->>'type') data->'mech'->>'type' AS t, COUNT(*) OVER (PARTITION BY data->'mech'->>'type')::int AS n, data->'mech' AS mech FROM products WHERE data->'mech'->>'type' IS NOT NULL ORDER BY data->'mech'->>'type', id`),
  ]);
  mechs.sort((a, b) => b.n - a.n);
  return { cats, brands, mechs: mechs.map(m => m.t), samples: Object.fromEntries(mechs.map(m => [m.t, m.mech])) as Record<string, Product['mech']> };
});

export const getAdminProduct = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const rows = await q<{ id: string; slug: string; status: string; category: string; brand: string; data: Product; source_url: string | null; updated_at: Date }>(
      'SELECT id, slug, status, category, brand, data, source_url, updated_at FROM products WHERE id=$1',
      [data.id],
    );
    const r = rows[0];
    if (!r) return null;
    return { id: String(r.id), slug: r.slug, status: r.status, sourceUrl: r.source_url, updatedAt: r.updated_at.toISOString(), product: { ...r.data, slug: r.slug, category: r.category, brand: r.brand } };
  });

export const saveProduct = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().optional(), status: z.enum(PRODUCT_STATUSES), product: productInput }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const p = data.product;
    const prev = data.id
      ? (await q<{ data: Product }>('SELECT data FROM products WHERE id=$1', [data.id]))[0]?.data
      : undefined;
    if (data.id && !prev) throw new ZiteError('NOT_FOUND', 'این محصول پیدا نشد');
    const slug = p.slug ? p.slug : await uniqueSlug(p.model || p.name, data.id);
    const clash = await q('SELECT id FROM products WHERE slug=$1 AND ($2::bigint IS NULL OR id<>$2::bigint)', [slug, data.id ?? null]);
    if (clash.length) throw new ZiteError('CONFLICT', 'این نامک قبلاً برای محصول دیگری استفاده شده است');
    const mech = prev?.mech?.type === p.mechType ? prev.mech : await mechFor(p.category, p.mechType || undefined);
    const { mechType: _m, ...rest } = p;
    const full: Product = {
      ...(prev ?? {}),
      ...rest,
      slug,
      model: p.model || p.name,
      metaTitle: p.metaTitle || `${p.name} | LAsolution`,
      priceMax: p.priceMax || undefined,
      mech,
    } as Product;
    let id = data.id;
    if (id) {
      await q(
        `UPDATE products SET slug=$2, category=$3, brand=$4, status=$5, data=$6, source_url=$7, updated_at=now() WHERE id=$1`,
        [id, slug, p.category, p.brand, data.status, JSON.stringify(full), p.source || null],
      );
    } else {
      const rows = await q<{ id: string }>(
        `INSERT INTO products (slug, category, brand, status, data, source_url, sort)
         VALUES ($1,$2,$3,$4,$5,$6,(SELECT COALESCE(MAX(sort),0)+1 FROM products)) RETURNING id`,
        [slug, p.category, p.brand, data.status, JSON.stringify(full), p.source || null],
      );
      id = String(rows[0].id);
    }
    bumpCatalog();
    await logActivity(data.id ? 'product_updated' : 'product_created', 'product', id, { slug, name: p.name, status: data.status });
    return { id, slug };
  });

export const bulkProducts = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      ids: z.array(z.string()).min(1).max(500),
      action: z.enum(['published', 'draft', 'hidden', 'delete', 'move', 'instock', 'outofstock']),
      category: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const ids = data.ids;
    if (data.action === 'delete') await q('DELETE FROM products WHERE id = ANY($1::bigint[])', [ids]);
    else if (data.action === 'move') {
      if (!data.category) throw new ZiteError('BAD_REQUEST', 'دسته مقصد را انتخاب کنید');
      await q(`UPDATE products SET category=$2, data = jsonb_set(data,'{category}',to_jsonb($2::text)), updated_at=now() WHERE id = ANY($1::bigint[])`, [ids, data.category]);
    } else if (data.action === 'instock' || data.action === 'outofstock') {
      await q(`UPDATE products SET data = jsonb_set(data,'{outOfStock}',to_jsonb($2::boolean)), updated_at=now() WHERE id = ANY($1::bigint[])`, [ids, data.action === 'outofstock']);
    } else await q('UPDATE products SET status=$2, updated_at=now() WHERE id = ANY($1::bigint[])', [ids, data.action]);
    bumpCatalog();
    await logActivity(`product_bulk_${data.action}`, 'product', ids.join(','), { count: ids.length, category: data.category });
    return { ok: true };
  });

export const duplicateProduct = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const src = (await q<{ data: Product; category: string; brand: string }>('SELECT data, category, brand FROM products WHERE id=$1', [data.id]))[0];
    if (!src) throw new ZiteError('NOT_FOUND', 'این محصول پیدا نشد');
    const slug = await uniqueSlug(`${src.data.slug}-copy`);
    const copy = { ...src.data, slug, name: `${src.data.name} (کپی)` };
    const id = await tx(async c => {
      const r = await c.query(
        `INSERT INTO products (slug, category, brand, status, data, sort) VALUES ($1,$2,$3,'draft',$4,(SELECT COALESCE(MAX(sort),0)+1 FROM products)) RETURNING id`,
        [slug, src.category, src.brand, JSON.stringify(copy)],
      );
      return String(r.rows[0].id);
    });
    await logActivity('product_duplicated', 'product', id, { from: data.id });
    return { id };
  });

export const reorderProduct = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string(), sort: z.number().int() }))
  .handler(async ({ data }) => {
    await requireAdmin();
    await q('UPDATE products SET sort=$2 WHERE id=$1', [data.id, data.sort]);
    bumpCatalog();
    return { ok: true };
  });
