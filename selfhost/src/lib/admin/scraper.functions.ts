import { z } from 'zod';
import { createServerFn } from '@tanstack/react-start';
import { ZiteError } from 'zitejs/start';
import { q } from '../db.server';
import { logActivity, requireAdmin } from '../auth.server';
import { bumpCatalog } from '../catalog.server';
import { mechFor, uniqueSlug } from './products.server';
import type { Media, Product } from '../types';

/** What the scraper worker stores for each product it finds (scrape_items.data). */
export type ScrapedProduct = {
  title?: string;
  model?: string;
  brand?: string;
  sku?: string;
  price?: number;
  priceMax?: number;
  currency?: string;
  inStock?: boolean;
  short?: string;
  description?: string;
  features?: string[];
  specs?: [string, string][];
  breadcrumbs?: string[];
  media?: Media[];
  host?: string;
  via?: string[];
  score?: number;
};

const jobOptions = z.object({
  maxItems: z.number().int().min(1).max(1000).default(50),
  maxPages: z.number().int().min(1).max(50).default(5),
  render: z.enum(['auto', 'never', 'always']).default('auto'),
  downloadMedia: z.boolean().default(true),
  maxImages: z.number().int().min(0).max(30).default(10),
  linkPattern: z.string().max(300).optional(),
  priceUnit: z.enum(['auto', 'toman', 'rial']).default('auto'),
  delayMs: z.number().int().min(0).max(10000).default(600),
});

export const createScrapeJobs = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      urls: z.array(z.string().url({ error: 'آدرس معتبر نیست' }).max(2000)).min(1).max(50),
      mode: z.enum(['auto', 'single', 'listing', 'sitemap']),
      options: jobOptions,
    }),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const ids: string[] = [];
    for (const url of data.urls) {
      const u = new URL(url);
      if (!/^https?:$/.test(u.protocol)) throw new ZiteError('BAD_REQUEST', 'فقط آدرس‌های http و https');
      const r = await q<{ id: string }>(`INSERT INTO scrape_jobs (url, mode, options) VALUES ($1,$2,$3) RETURNING id`, [url, data.mode, JSON.stringify(data.options)]);
      ids.push(String(r[0].id));
    }
    await q(`SELECT pg_notify('lasolution_scrape', 'new')`);
    await logActivity('scrape_queued', 'scrape', ids.join(','), { urls: data.urls, mode: data.mode });
    return { ids };
  });

export const listScrapeJobs = createServerFn({ method: 'GET' })
  .validator(z.object({ page: z.number().int().min(0).default(0) }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const rows = await q(
      `SELECT j.id, j.url, j.mode, j.status, j.found, j.processed, j.error, j.created_at, j.started_at, j.finished_at,
         COUNT(i.id) FILTER (WHERE i.status='pending')::int AS pending,
         COUNT(i.id) FILTER (WHERE i.status='imported')::int AS imported,
         COUNT(i.id) FILTER (WHERE i.status='duplicate')::int AS duplicate,
         COUNT(i.id) FILTER (WHERE i.status='failed')::int AS failed,
         COUNT(*) OVER() AS total
       FROM scrape_jobs j LEFT JOIN scrape_items i ON i.job_id = j.id
       GROUP BY j.id ORDER BY j.created_at DESC LIMIT 30 OFFSET ${data.page * 30}`,
    );
    const total = Number(rows[0]?.total ?? 0);
    return {
      total,
      pages: Math.max(1, Math.ceil(total / 30)),
      items: rows.map(r => ({
        id: String(r.id), url: String(r.url), mode: String(r.mode), status: String(r.status),
        found: Number(r.found), processed: Number(r.processed), error: (r.error as string) ?? '',
        pending: Number(r.pending), imported: Number(r.imported), duplicate: Number(r.duplicate), failed: Number(r.failed),
        createdAt: (r.created_at as Date).toISOString(),
        finishedAt: r.finished_at ? (r.finished_at as Date).toISOString() : null,
      })),
    };
  });

export const getScrapeJob = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.string(), status: z.string().optional(), page: z.number().int().min(0).default(0) }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const job = (await q(`SELECT * FROM scrape_jobs WHERE id=$1`, [data.id]))[0];
    if (!job) return null;
    const params: unknown[] = [data.id];
    let w = 'WHERE job_id=$1';
    if (data.status) { params.push(data.status); w += ` AND status=$2`; }
    const size = 48;
    const [items, counts] = await Promise.all([
      q(`SELECT id, url, status, data, error, product_slug, COUNT(*) OVER() AS total FROM scrape_items ${w} ORDER BY id LIMIT ${size} OFFSET ${data.page * size}`, params),
      q<{ status: string; n: number }>(`SELECT status, COUNT(*)::int AS n FROM scrape_items WHERE job_id=$1 GROUP BY 1`, [data.id]),
    ]);
    const total = Number(items[0]?.total ?? 0);
    return {
      job: {
        id: String(job.id), url: String(job.url), mode: String(job.mode), status: String(job.status),
        options: job.options as z.infer<typeof jobOptions>, found: Number(job.found), processed: Number(job.processed),
        error: (job.error as string) ?? '', log: String(job.log ?? ''),
        createdAt: (job.created_at as Date).toISOString(),
        finishedAt: job.finished_at ? (job.finished_at as Date).toISOString() : null,
      },
      counts: Object.fromEntries(counts.map(c => [c.status, c.n])) as Record<string, number>,
      total,
      pages: Math.max(1, Math.ceil(total / size)),
      items: items.map(r => ({
        id: String(r.id), url: String(r.url), status: String(r.status), data: r.data as ScrapedProduct,
        error: (r.error as string) ?? '', productSlug: (r.product_slug as string) ?? '',
      })),
    };
  });

export const controlScrapeJob = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string(), action: z.enum(['cancel', 'retry', 'delete']) }))
  .handler(async ({ data }) => {
    await requireAdmin();
    if (data.action === 'cancel') await q(`UPDATE scrape_jobs SET status='cancelled', finished_at=now() WHERE id=$1 AND status IN ('queued','running')`, [data.id]);
    if (data.action === 'retry') {
      await q(`DELETE FROM scrape_items WHERE job_id=$1 AND status IN ('failed')`, [data.id]);
      await q(`UPDATE scrape_jobs SET status='queued', error=NULL, started_at=NULL, finished_at=NULL WHERE id=$1`, [data.id]);
      await q(`SELECT pg_notify('lasolution_scrape', 'new')`);
    }
    if (data.action === 'delete') await q(`DELETE FROM scrape_jobs WHERE id=$1`, [data.id]);
    await logActivity(`scrape_${data.action}`, 'scrape', data.id, {});
    return { ok: true };
  });

export const updateScrapeItem = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.string(),
      title: z.string().max(300).optional(),
      price: z.number().min(0).optional(),
      short: z.string().max(1000).optional(),
      removeMedia: z.array(z.string()).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const it = (await q<{ data: ScrapedProduct }>(`SELECT data FROM scrape_items WHERE id=$1`, [data.id]))[0];
    if (!it) throw new ZiteError('NOT_FOUND', 'این مورد پیدا نشد');
    const d = { ...it.data };
    if (data.title !== undefined) d.title = data.title;
    if (data.price !== undefined) d.price = data.price;
    if (data.short !== undefined) d.short = data.short;
    if (data.removeMedia?.length) d.media = (d.media ?? []).filter(m => !data.removeMedia!.includes(m.src));
    await q(`UPDATE scrape_items SET data=$2 WHERE id=$1`, [data.id, JSON.stringify(d)]);
    return { ok: true };
  });

export const setScrapeItemsStatus = createServerFn({ method: 'POST' })
  .validator(z.object({ ids: z.array(z.string()).min(1).max(1000), status: z.enum(['pending', 'rejected']), remove: z.boolean().optional() }))
  .handler(async ({ data }) => {
    await requireAdmin();
    if (data.remove) await q(`DELETE FROM scrape_items WHERE id = ANY($1::bigint[])`, [data.ids]);
    else await q(`UPDATE scrape_items SET status=$2 WHERE id = ANY($1::bigint[]) AND status <> 'imported'`, [data.ids, data.status]);
    return { ok: true };
  });

function paragraphs(s?: string) {
  return (s ?? '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
}

export const importScrapeItems = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      ids: z.array(z.string()).min(1).max(1000),
      category: z.string().min(1, { error: 'دسته مقصد را انتخاب کنید' }),
      brand: z.string().min(1, { error: 'برند را انتخاب کنید' }),
      status: z.enum(['published', 'draft', 'hidden']),
      mechType: z.string().optional(),
      updateExisting: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const items = await q<{ id: string; url: string; data: ScrapedProduct; status: string }>(
      `SELECT id, url, data, status FROM scrape_items WHERE id = ANY($1::bigint[]) AND status IN ('pending','duplicate','rejected')`,
      [data.ids],
    );
    const mech = await mechFor(data.category, data.mechType || undefined);
    let created = 0;
    let updated = 0;
    for (const it of items) {
      const s = it.data;
      const name = (s.title || s.model || '').trim();
      if (!name) continue;
      const existing = (await q<{ id: string; slug: string; data: Product }>(`SELECT id, slug, data FROM products WHERE source_url=$1 LIMIT 1`, [it.url]))[0];
      if (existing && !data.updateExisting) {
        await q(`UPDATE scrape_items SET status='duplicate', product_slug=$2 WHERE id=$1`, [it.id, existing.slug]);
        continue;
      }
      const host = s.host || new URL(it.url).hostname;
      const product: Product = {
        ...(existing?.data ?? {}),
        slug: existing?.slug ?? (await uniqueSlug(s.model || s.sku || name)),
        category: data.category,
        brand: data.brand,
        model: s.model || name,
        name,
        metaTitle: `${name} | LAsolution`,
        short: s.short || paragraphs(s.description).slice(0, 220),
        intro: paragraphs(s.description),
        use: existing?.data.use ?? '',
        features: s.features ?? [],
        guide: existing?.data.guide ?? '',
        specs: s.specs ?? [],
        faq: existing?.data.faq ?? [],
        gaps: existing?.data.gaps ?? '',
        source: it.url,
        sourceLabel: host,
        mech: existing?.data.mech ?? mech,
        price: s.price ?? 0,
        priceMax: s.priceMax || undefined,
        priceDate: s.price ? new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'Asia/Tehran', dateStyle: 'medium' }).format(new Date()) : undefined,
        code: s.sku || undefined,
        outOfStock: s.inStock === false,
        media: s.media ?? [],
      };
      if (existing) {
        await q(`UPDATE products SET data=$2, category=$3, brand=$4, updated_at=now() WHERE id=$1`, [existing.id, JSON.stringify(product), data.category, data.brand]);
        updated++;
      } else {
        await q(
          `INSERT INTO products (slug, category, brand, status, data, source_url, sort) VALUES ($1,$2,$3,$4,$5,$6,(SELECT COALESCE(MAX(sort),0)+1 FROM products))`,
          [product.slug, data.category, data.brand, data.status, JSON.stringify(product), it.url],
        );
        created++;
      }
      await q(`UPDATE scrape_items SET status='imported', product_slug=$2 WHERE id=$1`, [it.id, product.slug]);
    }
    bumpCatalog();
    await logActivity('scrape_imported', 'product', '', { created, updated, category: data.category, brand: data.brand, status: data.status });
    return { created, updated };
  });
