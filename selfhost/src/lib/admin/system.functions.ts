import { z } from 'zod';
import { createServerFn } from '@tanstack/react-start';
import { q } from '../db.server';
import { requireAdmin } from '../auth.server';

export const getOverview = createServerFn({ method: 'GET' }).handler(async () => {
  await requireAdmin();
  const [prod, scrape, recent, latestInq, dbSize] = await Promise.all([
    q(`SELECT COUNT(*)::int AS all,
         COUNT(*) FILTER (WHERE status='published')::int AS published,
         COUNT(*) FILTER (WHERE status='draft')::int AS draft,
         COUNT(*) FILTER (WHERE status='hidden')::int AS hidden,
         COUNT(*) FILTER (WHERE (data->>'outOfStock')::boolean IS TRUE)::int AS out,
         COUNT(*) FILTER (WHERE COALESCE((data->>'price')::numeric,0)=0)::int AS noprice,
         COUNT(*) FILTER (WHERE jsonb_array_length(COALESCE(data->'media','[]'))>0)::int AS with_media,
         COUNT(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS new7
       FROM products`),
    q(`SELECT COUNT(*) FILTER (WHERE status IN ('queued','running'))::int AS active,
         (SELECT COUNT(*)::int FROM scrape_items WHERE status='pending') AS pending,
         (SELECT COUNT(*)::int FROM scrape_items WHERE status='imported') AS imported
       FROM scrape_jobs`),
    q(`SELECT id, at, actor, action, entity, entity_id FROM activity_log ORDER BY at DESC LIMIT 8`),
    q(`SELECT id, customer_name, mobile, request_type, status, priority, submitted_at FROM inquiries ORDER BY submitted_at DESC LIMIT 6`),
    q(`SELECT pg_size_pretty(pg_database_size(current_database())) AS size`),
  ]);
  return {
    products: prod[0] as Record<string, number>,
    scrape: scrape[0] as Record<string, number>,
    dbSize: String(dbSize[0]?.size ?? ''),
    activity: recent.map(r => ({ id: String(r.id), at: (r.at as Date).toISOString(), actor: String(r.actor), action: String(r.action), entity: String(r.entity), entityId: String(r.entity_id) })),
    inquiries: latestInq.map(r => ({
      id: String(r.id), name: String(r.customer_name), mobile: String(r.mobile), type: String(r.request_type),
      status: String(r.status), priority: String(r.priority), at: (r.submitted_at as Date).toISOString(),
    })),
  };
});

export const listActivity = createServerFn({ method: 'GET' })
  .validator(z.object({ page: z.number().int().min(0).default(0), entity: z.string().optional(), q: z.string().optional() }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const size = 50;
    const where: string[] = [];
    const params: unknown[] = [];
    if (data.entity) { params.push(data.entity); where.push(`entity = $${params.length}`); }
    if (data.q) { params.push(`%${data.q}%`); where.push(`(action ILIKE $${params.length} OR entity_id ILIKE $${params.length} OR detail::text ILIKE $${params.length} OR ip ILIKE $${params.length})`); }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await q(`SELECT *, COUNT(*) OVER() AS total FROM activity_log ${w} ORDER BY at DESC LIMIT ${size} OFFSET ${data.page * size}`, params);
    const total = Number(rows[0]?.total ?? 0);
    return {
      total,
      pages: Math.max(1, Math.ceil(total / size)),
      items: rows.map(r => ({
        id: String(r.id), at: (r.at as Date).toISOString(), actor: String(r.actor), ip: String(r.ip ?? ''),
        action: String(r.action), entity: String(r.entity), entityId: String(r.entity_id), detail: Object.fromEntries(Object.entries((r.detail ?? {}) as Record<string, unknown>).map(([k, v]) => [k, v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)])) as Record<string, string>,
      })),
    };
  });

export const getSystemInfo = createServerFn({ method: 'GET' }).handler(async () => {
  await requireAdmin();
  const [v] = await q<{ v: string }>(`SELECT version() AS v`);
  const [mig] = await q<{ names: string[] }>(`SELECT array_agg(name ORDER BY name) AS names FROM schema_migrations`);
  return {
    node: process.version,
    postgres: v.v.split(',')[0],
    migrations: mig?.names ?? [],
    uptimeMin: Math.round(process.uptime() / 60),
    memoryMb: Math.round(process.memoryUsage().rss / 1048576),
    adminHost: process.env.ADMIN_HOST || '',
    siteUrl: process.env.SITE_URL || '',
    browser: Boolean(process.env.CHROMIUM_PATH),
  };
});
