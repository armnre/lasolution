// PostgreSQL access (server only). Replaces the Zite database client.
import pg from 'pg';

let pool: pg.Pool | undefined;
export function db() {
  pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10, idleTimeoutMillis: 30_000 });
  return pool;
}

type InquiryInput = {
  customerName?: string | null; mobile?: string | null; requestType?: string | null; source?: string | null;
  product?: string | null; items?: string | null; itemCount?: number | null; pricedTotal?: number | null;
  message?: string | null; status?: string | null;
};

export const zite = {
  inquiries: {
    async create({ record: r }: { record: InquiryInput }) {
      const { rows } = await db().query(
        `INSERT INTO inquiries (customer_name, mobile, request_type, source, product, items, item_count, priced_total, message, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,COALESCE($10,'جدید')) RETURNING id`,
        [r.customerName, r.mobile, r.requestType, r.source, r.product ?? null, r.items ?? null, r.itemCount ?? null, r.pricedTotal ?? null, r.message ?? null, r.status ?? null],
      );
      return { id: String(rows[0].id) };
    },
  },
};
