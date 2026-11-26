import { createFileRoute } from '@tanstack/react-router';
import { signedIn } from 'zitejs/start';
import { zite } from 'zitejs/db';

const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export const Route = createFileRoute('/api/inquiries.csv')({
  staticData: { description: 'Downloads all inquiries as a CSV file for Excel' },
  server: {
    middleware: [signedIn],
    handlers: {
      GET: async () => {
        const { rows } = await zite.sql({ query: `SELECT "submittedAt","customerName","mobile","requestType","source","status","product","items","pricedTotal","message","adminNotes","priority","followUpAt","quotedAmount" FROM "Inquiries" ORDER BY "submittedAt" DESC` });
        const head = ['تاریخ', 'نام', 'موبایل', 'نوع', 'منبع', 'وضعیت', 'محصول', 'اقلام', 'جمع قیمت', 'پیام', 'یادداشت', 'اولویت', 'پیگیری', 'قیمت اعلام‌شده'];
        const keys = ['submittedAt', 'customerName', 'mobile', 'requestType', 'source', 'status', 'product', 'items', 'pricedTotal', 'message', 'adminNotes', 'priority', 'followUpAt', 'quotedAmount'];
        const csv = '\uFEFF' + [head.map(cell).join(','), ...rows.map(r => keys.map(k => cell(r[k])).join(','))].join('\r\n');
        return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="inquiries.csv"' } });
      },
    },
  },
});
