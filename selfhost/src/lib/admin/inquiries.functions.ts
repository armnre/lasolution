import { z } from 'zod';
import { createServerFn } from '@tanstack/react-start';
import { ZiteError } from 'zitejs/start';
import { q } from '../db.server';
import { logActivity, requireAdmin } from '../auth.server';

export const STATUSES = ['جدید', 'در حال پیگیری', 'پاسخ داده شد', 'بسته شد'] as const;
export const PRIORITIES = ['عادی', 'فوری'] as const;
export const SORTS = ['new', 'old', 'followup'] as const;

export type InquiryRow = {
  id: string; customerName: string; mobile: string; requestType: string; source: string;
  product: string; items: string; itemCount: number; pricedTotal: number; message: string;
  status: string; adminNotes: string; submittedAt: string;
  priority: string; followUpAt: string; quotedAmount: number;
};

const str = (v: unknown) => (v == null ? '' : v instanceof Date ? v.toISOString() : String(v));
const toRow = (r: Record<string, unknown>): InquiryRow => ({
  id: str(r.id), customerName: str(r.customer_name), mobile: str(r.mobile), requestType: str(r.request_type),
  source: str(r.source), product: str(r.product), items: str(r.items), itemCount: Number(r.item_count ?? 0),
  pricedTotal: Number(r.priced_total ?? 0), message: str(r.message), status: str(r.status) || 'جدید',
  adminNotes: str(r.admin_notes), submittedAt: str(r.submitted_at),
  priority: str(r.priority) || 'عادی', followUpAt: str(r.follow_up_at).slice(0, 10), quotedAmount: Number(r.quoted_amount ?? 0),
});
const COLS = `id,customer_name,mobile,request_type,source,product,items,item_count,priced_total,message,status,admin_notes,submitted_at,priority,follow_up_at::text AS follow_up_at,quoted_amount`;
const ORDER = { new: 'submitted_at DESC', old: 'submitted_at ASC', followup: 'follow_up_at ASC NULLS LAST, submitted_at DESC' };
const TODAY = `(now() AT TIME ZONE 'Asia/Tehran')::date`;

export const listInquiries = createServerFn({ method: 'GET' })
  .validator(z.object({
    status: z.string().optional(), q: z.string().optional(), page: z.number().int().min(0).default(0),
    priority: z.string().optional(), due: z.boolean().optional(), mobile: z.string().optional(), sort: z.enum(SORTS).optional(),
  }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const size = 30;
    const where: string[] = [];
    const params: unknown[] = [];
    const add = (sql: (p: string) => string, v: unknown) => { params.push(v); where.push(sql(`$${params.length}`)); };
    if (data.status) add(p => `status = ${p}`, data.status);
    if (data.priority) add(p => `priority = ${p}`, data.priority);
    if (data.mobile) add(p => `mobile = ${p}`, data.mobile);
    if (data.due) where.push(`follow_up_at <= ${TODAY} AND status <> 'بسته شد'`);
    if (data.q) add(p => `(customer_name ILIKE ${p} OR mobile ILIKE ${p} OR product ILIKE ${p} OR items ILIKE ${p} OR admin_notes ILIKE ${p} OR message ILIKE ${p})`, `%${data.q}%`);
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows, counts] = await Promise.all([
      q(`SELECT ${COLS}, COUNT(*) OVER() AS total FROM inquiries ${w} ORDER BY ${ORDER[data.sort ?? 'new']} LIMIT ${size} OFFSET ${data.page * size}`, params),
      q<{ status: string; n: number }>(`SELECT status, COUNT(*)::int AS n FROM inquiries GROUP BY 1`),
    ]);
    const byStatus: Record<string, number> = {};
    for (const c of counts) byStatus[c.status] = Number(c.n);
    const total = Number(rows[0]?.total ?? 0);
    return { items: rows.map(toRow), total, pages: Math.max(1, Math.ceil(total / size)), byStatus };
  });

export const updateInquiry = createServerFn({ method: 'POST' })
  .validator(z.object({
    id: z.string(), status: z.enum(STATUSES).optional(), priority: z.enum(PRIORITIES).optional(), adminNotes: z.string().max(5000).optional(),
    followUpAt: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).optional(), quotedAmount: z.number().min(0).nullable().optional(),
  }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const map: Record<string, string> = { status: 'status', priority: 'priority', adminNotes: 'admin_notes', followUpAt: 'follow_up_at', quotedAmount: 'quoted_amount' };
    const sets: string[] = [];
    const params: unknown[] = [data.id];
    for (const [k, col] of Object.entries(map)) {
      const v = (data as Record<string, unknown>)[k];
      if (v === undefined) continue;
      params.push(v === '' ? (k === 'adminNotes' ? '' : null) : v);
      sets.push(`${col} = $${params.length}`);
    }
    if (!sets.length) return { ok: true };
    const rows = await q(`UPDATE inquiries SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 RETURNING id`, params);
    if (!rows.length) throw new ZiteError('NOT_FOUND', 'این درخواست پیدا نشد');
    await logActivity('inquiry_updated', 'inquiry', data.id, { ...data, id: undefined });
    return { ok: true };
  });

export const bulkUpdateInquiries = createServerFn({ method: 'POST' })
  .validator(z.object({ ids: z.array(z.string()).min(1).max(200), status: z.enum(STATUSES) }))
  .handler(async ({ data }) => {
    await requireAdmin();
    await q(`UPDATE inquiries SET status=$2, updated_at=now() WHERE id = ANY($1::bigint[])`, [data.ids, data.status]);
    await logActivity('inquiry_bulk_status', 'inquiry', data.ids.join(','), { status: data.status });
    return { ok: true };
  });

export const deleteInquiry = createServerFn({ method: 'POST' })
  .validator(z.object({ ids: z.array(z.string()).min(1).max(200) }))
  .handler(async ({ data }) => {
    await requireAdmin();
    await q(`DELETE FROM inquiries WHERE id = ANY($1::bigint[])`, [data.ids]);
    await logActivity('inquiry_deleted', 'inquiry', data.ids.join(','), {});
    return { ok: true };
  });

export const listCustomers = createServerFn({ method: 'GET' })
  .validator(z.object({ q: z.string().optional() }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const params: unknown[] = [];
    let w = `WHERE COALESCE(mobile,'') <> ''`;
    if (data.q) { params.push(`%${data.q}%`); w += ` AND (customer_name ILIKE $1 OR mobile ILIKE $1)`; }
    const rows = await q(
      `SELECT mobile, (array_agg(customer_name ORDER BY submitted_at DESC))[1] AS name, COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE status IN ('جدید','در حال پیگیری'))::int AS open,
        COALESCE(SUM(quoted_amount),0)::float8 AS quoted, MAX(submitted_at) AS last
        FROM inquiries ${w} GROUP BY 1 ORDER BY MAX(submitted_at) DESC LIMIT 300`,
      params,
    );
    return rows.map(r => ({ mobile: str(r.mobile), name: str(r.name), n: Number(r.n), open: Number(r.open), quoted: Number(r.quoted), last: str(r.last) }));
  });

export const getInquiryStats = createServerFn({ method: 'GET' }).handler(async () => {
  await requireAdmin();
  const [daily, top, src, types, kpi] = await Promise.all([
    q(`SELECT to_char((submitted_at AT TIME ZONE 'Asia/Tehran')::date,'YYYY-MM-DD') AS d, COUNT(*)::int AS n FROM inquiries WHERE submitted_at > now() - interval '30 days' GROUP BY 1 ORDER BY 1`),
    q(`SELECT product AS p, COUNT(*)::int AS n FROM inquiries WHERE product IS NOT NULL AND product <> '' GROUP BY 1 ORDER BY 2 DESC LIMIT 6`),
    q(`SELECT COALESCE(source,'نامشخص') AS s, COUNT(*)::int AS n FROM inquiries GROUP BY 1 ORDER BY 2 DESC`),
    q(`SELECT COALESCE(request_type,'نامشخص') AS s, COUNT(*)::int AS n FROM inquiries GROUP BY 1 ORDER BY 2 DESC`),
    q(`SELECT
        COUNT(*) FILTER (WHERE (submitted_at AT TIME ZONE 'Asia/Tehran')::date = ${TODAY})::int AS today,
        COUNT(*) FILTER (WHERE follow_up_at <= ${TODAY} AND status <> 'بسته شد')::int AS due,
        COUNT(*) FILTER (WHERE priority = 'فوری' AND status IN ('جدید','در حال پیگیری'))::int AS urgent,
        COUNT(*)::int AS all,
        COUNT(*) FILTER (WHERE status IN ('پاسخ داده شد','بسته شد'))::int AS answered,
        COALESCE(SUM(quoted_amount),0)::float8 AS quoted
        FROM inquiries`),
  ]);
  const map = new Map(daily.map(r => [String(r.d), Number(r.n)]));
  const days = Array.from({ length: 30 }, (_, i) => {
    const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date(Date.now() - (29 - i) * 864e5));
    return { d: key, n: map.get(key) ?? 0 };
  });
  const k = kpi[0] ?? {};
  return {
    days, last30: days.reduce((a, b) => a + b.n, 0),
    top: top.map(r => ({ p: String(r.p), n: Number(r.n) })),
    sources: src.map(r => ({ s: String(r.s), n: Number(r.n) })),
    types: types.map(r => ({ s: String(r.s), n: Number(r.n) })),
    kpi: { today: Number(k.today ?? 0), due: Number(k.due ?? 0), urgent: Number(k.urgent ?? 0), all: Number(k.all ?? 0), answered: Number(k.answered ?? 0), quoted: Number(k.quoted ?? 0) },
  };
});
