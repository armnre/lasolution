import { z } from 'zod';
import { signedInFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';

export const STATUSES = ['جدید', 'در حال پیگیری', 'پاسخ داده شد', 'بسته شد'] as const;
export const PRIORITIES = ['عادی', 'فوری'] as const;
export const SORTS = ['new', 'old', 'followup'] as const;

export type InquiryRow = {
  id: string; customerName: string; mobile: string; requestType: string; source: string;
  product: string; items: string; itemCount: number; pricedTotal: number; message: string;
  status: string; adminNotes: string; submittedAt: string;
  priority: string; followUpAt: string; quotedAmount: number;
};

const str = (v: unknown) => (v == null ? '' : String(v));
const toRow = (r: Record<string, unknown>): InquiryRow => ({
  id: str(r.id), customerName: str(r.customerName), mobile: str(r.mobile), requestType: str(r.requestType),
  source: str(r.source), product: str(r.product), items: str(r.items), itemCount: Number(r.itemCount ?? 0),
  pricedTotal: Number(r.pricedTotal ?? 0), message: str(r.message), status: str(r.status) || 'جدید',
  adminNotes: str(r.adminNotes), submittedAt: str(r.submittedAt),
  priority: str(r.priority) || 'عادی', followUpAt: str(r.followUpAt).slice(0, 10), quotedAmount: Number(r.quotedAmount ?? 0),
});
const COLS = `"id","customerName","mobile","requestType","source","product","items","itemCount","pricedTotal","message","status","adminNotes","submittedAt","priority","followUpAt"::text AS "followUpAt","quotedAmount"`;
const ORDER = { new: `"submittedAt" DESC`, old: `"submittedAt" ASC`, followup: `"followUpAt" ASC NULLS LAST, "submittedAt" DESC` };

export const listInquiries = signedInFn({ method: 'GET', description: 'Lists website inquiries with filters, search, sorting and per-status counts' })
  .validator(z.object({
    status: z.string().optional(), q: z.string().optional(), page: z.number().int().min(0).default(0),
    priority: z.string().optional(), due: z.boolean().optional(), mobile: z.string().optional(), sort: z.enum(SORTS).optional(),
  }))
  .handler(async ({ data }) => {
    const size = 30;
    const where: string[] = [];
    const params: unknown[] = [];
    const add = (sql: (p: string) => string, v: unknown) => { params.push(v); where.push(sql(`$${params.length}`)); };
    if (data.status) add(p => `COALESCE("status",'جدید') = ${p}`, data.status);
    if (data.priority) add(p => `COALESCE("priority",'عادی') = ${p}`, data.priority);
    if (data.mobile) add(p => `"mobile" = ${p}`, data.mobile);
    if (data.due) where.push(`"followUpAt" <= (now() AT TIME ZONE 'Asia/Tehran')::date AND COALESCE("status",'جدید') <> 'بسته شد'`);
    if (data.q) add(p => `("customerName" ILIKE ${p} OR "mobile" ILIKE ${p} OR "product" ILIKE ${p} OR "items" ILIKE ${p} OR "adminNotes" ILIKE ${p})`, `%${data.q}%`);
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows, counts] = await Promise.all([
      zite.sql({ query: `SELECT ${COLS}, COUNT(*) OVER() AS "total" FROM "Inquiries" ${w} ORDER BY ${ORDER[data.sort ?? 'new']} LIMIT ${size} OFFSET ${data.page * size}`, params }),
      zite.sql({ query: `SELECT COALESCE("status",'جدید') AS "status", COUNT(*)::int AS "n" FROM "Inquiries" GROUP BY 1` }),
    ]);
    const byStatus: Record<string, number> = {};
    for (const c of counts.rows) byStatus[str(c.status)] = Number(c.n);
    const total = Number(rows.rows[0]?.total ?? 0);
    return { items: rows.rows.map(toRow), total, pages: Math.max(1, Math.ceil(total / size)), byStatus };
  });

export const updateInquiry = signedInFn({ method: 'POST', description: 'Updates an inquiry status, priority, follow-up date, quote and notes' })
  .validator(z.object({
    id: z.string(), status: z.enum(STATUSES).optional(), priority: z.enum(PRIORITIES).optional(), adminNotes: z.string().max(5000).optional(),
    followUpAt: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).optional(), quotedAmount: z.number().min(0).nullable().optional(),
  }))
  .handler(async ({ data }) => {
    const found = await zite.inquiries.findOne({ id: data.id });
    if (!found) throw new ZiteError('NOT_FOUND', 'این درخواست پیدا نشد');
    const { id, ...rest } = data;
    const record: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rest)) if (v !== undefined) record[k] = v === '' ? null : v;
    await zite.inquiries.update({ id, record });
    return { ok: true };
  });

export const bulkUpdateInquiries = signedInFn({ method: 'POST', description: 'Changes the status of several inquiries at once' })
  .validator(z.object({ ids: z.array(z.string()).min(1).max(100), status: z.enum(STATUSES) }))
  .handler(async ({ data }) => {
    await Promise.all(data.ids.map(id => zite.inquiries.update({ id, record: { status: data.status } })));
    return { ok: true };
  });

export const deleteInquiry = signedInFn({ method: 'POST', description: 'Deletes one or more inquiries' })
  .validator(z.object({ ids: z.array(z.string()).min(1).max(100) }))
  .handler(async ({ data }) => {
    await Promise.all(data.ids.map(id => zite.inquiries.delete({ id })));
    return { ok: true };
  });

export const listCustomers = signedInFn({ method: 'GET', description: 'Customers grouped by mobile number with request counts' })
  .validator(z.object({ q: z.string().optional() }))
  .handler(async ({ data }) => {
    const params: unknown[] = [];
    let w = `WHERE COALESCE("mobile",'') <> ''`;
    if (data.q) { params.push(`%${data.q}%`); w += ` AND ("customerName" ILIKE $1 OR "mobile" ILIKE $1)`; }
    const { rows } = await zite.sql({
      query: `SELECT "mobile", (array_agg("customerName" ORDER BY "submittedAt" DESC))[1] AS "name", COUNT(*)::int AS "n",
        COUNT(*) FILTER (WHERE COALESCE("status",'جدید') IN ('جدید','در حال پیگیری'))::int AS "open",
        COALESCE(SUM("quotedAmount"),0)::float8 AS "quoted", MAX("submittedAt") AS "last"
        FROM "Inquiries" ${w} GROUP BY 1 ORDER BY MAX("submittedAt") DESC LIMIT 200`,
      params,
    });
    return rows.map(r => ({ mobile: str(r.mobile), name: str(r.name), n: Number(r.n), open: Number(r.open), quoted: Number(r.quoted), last: str(r.last) }));
  });

export const getInquiryStats = signedInFn({ method: 'GET', description: 'Inquiry analytics: KPIs, daily counts for 30 days, top products and sources' })
  .handler(async () => {
    const [daily, top, src, kpi] = await Promise.all([
      zite.sql({ query: `SELECT to_char(("submittedAt" AT TIME ZONE 'Asia/Tehran')::date,'YYYY-MM-DD') AS "d", COUNT(*)::int AS "n" FROM "Inquiries" WHERE "submittedAt" > now() - interval '30 days' GROUP BY 1 ORDER BY 1` }),
      zite.sql({ query: `SELECT "product" AS "p", COUNT(*)::int AS "n" FROM "Inquiries" WHERE "product" IS NOT NULL AND "product" <> '' GROUP BY 1 ORDER BY 2 DESC LIMIT 6` }),
      zite.sql({ query: `SELECT COALESCE("source",'نامشخص') AS "s", COUNT(*)::int AS "n" FROM "Inquiries" GROUP BY 1 ORDER BY 2 DESC` }),
      zite.sql({ query: `SELECT
        COUNT(*) FILTER (WHERE ("submittedAt" AT TIME ZONE 'Asia/Tehran')::date = (now() AT TIME ZONE 'Asia/Tehran')::date)::int AS "today",
        COUNT(*) FILTER (WHERE "followUpAt" <= (now() AT TIME ZONE 'Asia/Tehran')::date AND COALESCE("status",'جدید') <> 'بسته شد')::int AS "due",
        COUNT(*) FILTER (WHERE "priority" = 'فوری' AND COALESCE("status",'جدید') IN ('جدید','در حال پیگیری'))::int AS "urgent",
        COUNT(*)::int AS "all",
        COUNT(*) FILTER (WHERE "status" IN ('پاسخ داده شد','بسته شد'))::int AS "answered",
        COALESCE(SUM("quotedAmount"),0)::float8 AS "quoted"
        FROM "Inquiries"` }),
    ]);
    const map = new Map(daily.rows.map(r => [String(r.d), Number(r.n)]));
    const days = Array.from({ length: 30 }, (_, i) => {
      const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date(Date.now() - (29 - i) * 864e5));
      return { d: key, n: map.get(key) ?? 0 };
    });
    const k = kpi.rows[0] ?? {};
    return {
      days, last30: days.reduce((a, b) => a + b.n, 0),
      top: top.rows.map(r => ({ p: String(r.p), n: Number(r.n) })),
      sources: src.rows.map(r => ({ s: String(r.s), n: Number(r.n) })),
      kpi: { today: Number(k.today ?? 0), due: Number(k.due ?? 0), urgent: Number(k.urgent ?? 0), all: Number(k.all ?? 0), answered: Number(k.answered ?? 0), quoted: Number(k.quoted ?? 0) },
    };
  });
