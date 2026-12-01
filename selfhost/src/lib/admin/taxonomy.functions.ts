import { z } from 'zod';
import { createServerFn } from '@tanstack/react-start';
import { ZiteError } from 'zitejs/start';
import { q } from '../db.server';
import { logActivity, requireAdmin } from '../auth.server';
import { bumpCatalog } from '../catalog.server';
import { slugify } from './products.server';

const slugRule = z.string().max(80).regex(/^[a-z0-9-]*$/, { error: 'نامک فقط حروف کوچک انگلیسی، عدد و خط تیره' });

export const listCategories = createServerFn({ method: 'GET' }).handler(async () => {
  await requireAdmin();
  const rows = await q<{ slug: string; name: string; descr: string; families: string[]; parent: string; sort: number; n: number; pub: number }>(
    `SELECT c.slug, c.name, c.descr, c.families, c.parent, c.sort,
       COUNT(p.id)::int AS n, COUNT(p.id) FILTER (WHERE p.status='published')::int AS pub
     FROM categories c LEFT JOIN products p ON p.category = c.slug
     GROUP BY c.slug ORDER BY c.sort, c.name`,
  );
  return rows;
});

export const saveCategory = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      originalSlug: z.string().optional(),
      slug: slugRule,
      name: z.string().trim().min(2, { error: 'نام دسته را وارد کنید' }).max(120),
      descr: z.string().max(2000),
      parent: z.string().max(80),
      families: z.array(z.string().max(200)).max(100),
      sort: z.number().int(),
    }),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const slug = data.slug || slugify(data.name) || `cat-${Date.now().toString(36)}`;
    if (data.parent === slug) throw new ZiteError('BAD_REQUEST', 'دسته نمی‌تواند والد خودش باشد');
    if (data.originalSlug) {
      if (data.originalSlug !== slug) {
        const exists = await q('SELECT 1 FROM categories WHERE slug=$1', [slug]);
        if (exists.length) throw new ZiteError('CONFLICT', 'این نامک قبلاً استفاده شده است');
      }
      await q(
        `UPDATE categories SET slug=$2, name=$3, descr=$4, parent=$5, families=$6, sort=$7, updated_at=now() WHERE slug=$1`,
        [data.originalSlug, slug, data.name, data.descr, data.parent, JSON.stringify(data.families), data.sort],
      );
      if (data.originalSlug !== slug) {
        await q(`UPDATE products SET category=$2, data=jsonb_set(data,'{category}',to_jsonb($2::text)) WHERE category=$1`, [data.originalSlug, slug]);
        await q(`UPDATE categories SET parent=$2 WHERE parent=$1`, [data.originalSlug, slug]);
      }
    } else {
      const exists = await q('SELECT 1 FROM categories WHERE slug=$1', [slug]);
      if (exists.length) throw new ZiteError('CONFLICT', 'این نامک قبلاً استفاده شده است');
      await q(`INSERT INTO categories (slug,name,descr,parent,families,sort) VALUES ($1,$2,$3,$4,$5,$6)`, [
        slug, data.name, data.descr, data.parent, JSON.stringify(data.families), data.sort,
      ]);
    }
    bumpCatalog();
    await logActivity(data.originalSlug ? 'category_updated' : 'category_created', 'category', slug, { name: data.name });
    return { slug };
  });

export const deleteCategory = createServerFn({ method: 'POST' })
  .validator(z.object({ slug: z.string(), moveTo: z.string().optional() }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const [{ n }] = await q<{ n: number }>('SELECT COUNT(*)::int AS n FROM products WHERE category=$1', [data.slug]);
    const [{ k }] = await q<{ k: number }>('SELECT COUNT(*)::int AS k FROM categories WHERE parent=$1', [data.slug]);
    if ((n || k) && !data.moveTo) throw new ZiteError('BAD_REQUEST', 'این دسته محصول یا زیردسته دارد؛ اول دسته مقصد را انتخاب کنید');
    if (data.moveTo) {
      await q(`UPDATE products SET category=$2, data=jsonb_set(data,'{category}',to_jsonb($2::text)) WHERE category=$1`, [data.slug, data.moveTo]);
      await q(`UPDATE categories SET parent=$2 WHERE parent=$1`, [data.slug, data.moveTo]);
    }
    await q('DELETE FROM categories WHERE slug=$1', [data.slug]);
    bumpCatalog();
    await logActivity('category_deleted', 'category', data.slug, { moveTo: data.moveTo });
    return { ok: true };
  });

export const listBrands = createServerFn({ method: 'GET' }).handler(async () => {
  await requireAdmin();
  const rows = await q<{ slug: string; name: string; data: Record<string, unknown>; sort: number; n: number }>(
    `SELECT b.slug, b.name, b.data, b.sort, COUNT(p.id)::int AS n FROM brands b LEFT JOIN products p ON p.brand = b.name GROUP BY b.slug ORDER BY b.sort, b.name`,
  );
  return rows.map(r => ({
    slug: r.slug,
    name: r.name,
    sort: r.sort,
    n: r.n,
    fa: String(r.data.fa ?? ''),
    country: String(r.data.country ?? ''),
    founded: r.data.founded ? Number(r.data.founded) : null,
    tagline: String(r.data.tagline ?? ''),
    text: String(r.data.text ?? ''),
    mt: String(r.data.mt ?? ''),
    logo: String(r.data.logo ?? ''),
  }));
});

export const saveBrand = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      originalSlug: z.string().optional(),
      slug: slugRule,
      name: z.string().trim().min(2, { error: 'نام لاتین برند را وارد کنید' }).max(80),
      fa: z.string().trim().min(1, { error: 'نام فارسی برند را وارد کنید' }).max(80),
      country: z.string().max(80),
      founded: z.number().int().min(1700).max(2100).nullable(),
      tagline: z.string().max(500),
      text: z.string().max(20000),
      mt: z.string().max(300),
      logo: z.string().max(1000),
      sort: z.number().int(),
    }),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const slug = data.slug || slugify(data.name);
    const prev = data.originalSlug
      ? (await q<{ data: Record<string, unknown>; name: string }>('SELECT data, name FROM brands WHERE slug=$1', [data.originalSlug]))[0]
      : undefined;
    const { originalSlug: _o, sort, ...fields } = data;
    const merged = { sources: [], ...(prev?.data ?? {}), ...fields, slug, founded: data.founded ?? undefined };
    if (prev) {
      await q('UPDATE brands SET slug=$2, name=$3, data=$4, sort=$5, updated_at=now() WHERE slug=$1', [data.originalSlug, slug, data.name, JSON.stringify(merged), sort]);
      if (prev.name !== data.name) {
        await q(`UPDATE products SET brand=$2, data=jsonb_set(data,'{brand}',to_jsonb($2::text)) WHERE brand=$1`, [prev.name, data.name]);
      }
    } else {
      const exists = await q('SELECT 1 FROM brands WHERE slug=$1 OR name=$2', [slug, data.name]);
      if (exists.length) throw new ZiteError('CONFLICT', 'برندی با این نام یا نامک وجود دارد');
      await q('INSERT INTO brands (slug, name, data, sort) VALUES ($1,$2,$3,$4)', [slug, data.name, JSON.stringify(merged), sort]);
    }
    bumpCatalog();
    await logActivity(prev ? 'brand_updated' : 'brand_created', 'brand', slug, { name: data.name });
    return { slug };
  });

export const deleteBrand = createServerFn({ method: 'POST' })
  .validator(z.object({ slug: z.string() }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const b = (await q<{ name: string }>('SELECT name FROM brands WHERE slug=$1', [data.slug]))[0];
    if (!b) return { ok: true };
    const [{ n }] = await q<{ n: number }>('SELECT COUNT(*)::int AS n FROM products WHERE brand=$1', [b.name]);
    if (n) throw new ZiteError('BAD_REQUEST', `این برند ${n} محصول دارد؛ اول آن‌ها را حذف یا به برند دیگری منتقل کنید`);
    await q('DELETE FROM brands WHERE slug=$1', [data.slug]);
    bumpCatalog();
    await logActivity('brand_deleted', 'brand', data.slug, {});
    return { ok: true };
  });
