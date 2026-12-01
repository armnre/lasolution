import { createFileRoute } from '@tanstack/react-router';
import { q } from '../../lib/db.server';

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: async () => {
        try {
          const [r] = await q<{ n: number }>(`SELECT COUNT(*)::int AS n FROM products WHERE status='published'`);
          return Response.json({ ok: true, products: r.n, uptime: Math.round(process.uptime()) }, { headers: { 'cache-control': 'no-store' } });
        } catch (e) {
          console.error('health check failed', e);
          return Response.json({ ok: false }, { status: 503, headers: { 'cache-control': 'no-store' } });
        }
      },
    },
  },
});
