import { createFileRoute } from '@tanstack/react-router';
import { q } from '../lib/db.server';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        const base = (process.env.SITE_URL || 'https://lasolution.ir').replace(/\/$/, '');
        const [p, c, b, s] = await Promise.all([
          q<{ slug: string; updated_at: string }>(`SELECT slug, updated_at FROM products WHERE status = 'published'`),
          q<{ slug: string }>(`SELECT slug FROM categories`),
          q<{ slug: string }>(`SELECT slug FROM brands`),
          q<{ ch: string }>(`SELECT ch FROM series`),
        ]);
        const urls: [string, string?, string?][] = [
          ['/', undefined, '1.0'], ['/products', undefined, '0.9'], ['/brands', undefined, '0.7'], ['/contact', undefined, '0.5'],
          ...c.map(r => [`/category/${r.slug}`, undefined, '0.8'] as [string, string?, string?]),
          ...b.map(r => [`/brand/${r.slug}`, undefined, '0.6'] as [string, string?, string?]),
          ...s.map(r => [`/series/${encodeURIComponent(r.ch)}`, undefined, '0.5'] as [string, string?, string?]),
          ...p.map(r => [`/p/${r.slug}`, new Date(r.updated_at).toISOString().slice(0, 10), '0.7'] as [string, string?, string?]),
        ];
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
          .map(([u, m, pr]) => `<url><loc>${esc(base + u)}</loc>${m ? `<lastmod>${m}</lastmod>` : ''}<priority>${pr}</priority></url>`)
          .join('\n')}\n</urlset>`;
        return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
      },
    },
  },
});
