import { createFileRoute } from '@tanstack/react-router';
import { q } from '../../../lib/db.server';
import { requireAdmin } from '../../../lib/auth.server';

const cell = (v: unknown) => `"${String(v instanceof Date ? v.toISOString() : v ?? '').replace(/"/g, '""')}"`;

export const Route = createFileRoute('/api/admin/export.csv')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          await requireAdmin();
        } catch {
          return new Response('Unauthorized', { status: 401 });
        }
        const kind = new URL(request.url).searchParams.get('kind') === 'products' ? 'products' : 'inquiries';
        let head: string[];
        let rows: unknown[][];
        if (kind === 'products') {
          const r = await q(`SELECT p.slug, p.status, p.data->>'name' AS name, p.data->>'model' AS model, c.name AS cat, p.brand, p.data->>'code' AS code,
              p.data->>'price' AS price, p.data->>'priceMax' AS price_max, p.data->>'outOfStock' AS oos, p.source_url, p.updated_at
            FROM products p LEFT JOIN categories c ON c.slug=p.category ORDER BY p.sort, p.id`);
          head = ['نامک', 'وضعیت', 'نام', 'مدل', 'دسته', 'برند', 'کد', 'قیمت', 'حداکثر قیمت', 'ناموجود', 'منبع', 'به‌روزرسانی'];
          rows = r.map(x => [x.slug, x.status, x.name, x.model, x.cat, x.brand, x.code, x.price, x.price_max, x.oos, x.source_url, x.updated_at]);
        } else {
          const r = await q(`SELECT submitted_at, customer_name, mobile, request_type, source, status, product, items, priced_total, message, admin_notes, priority, follow_up_at, quoted_amount FROM inquiries ORDER BY submitted_at DESC`);
          head = ['تاریخ', 'نام', 'موبایل', 'نوع', 'منبع', 'وضعیت', 'محصول', 'اقلام', 'جمع قیمت', 'پیام', 'یادداشت', 'اولویت', 'پیگیری', 'قیمت اعلام‌شده'];
          rows = r.map(x => Object.values(x));
        }
        const csv = '\uFEFF' + [head.map(cell).join(','), ...rows.map(r => r.map(cell).join(','))].join('\r\n');
        const date = new Date().toISOString().slice(0, 10);
        return new Response(csv, {
          headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${kind}-${date}.csv"`, 'Cache-Control': 'no-store' },
        });
      },
    },
  },
});
