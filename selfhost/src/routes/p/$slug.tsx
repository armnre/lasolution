import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getProduct } from '../../lib/catalog.functions';
import type { Product } from '../../lib/types';
import { ProductGallery, type Sel } from '../../components/ProductGallery';
import { BuyBox, ProductOptions } from '../../components/ProductBuy';
import { ProductTabs } from '../../components/ProductTabs';
import { ProductGrid } from '../../components/ProductCard';
import { Crumbs, HomeCrumb } from '../../components/Shared';
import { fa } from '../../lib/util';

const productQuery = (slug: string) => queryOptions({ queryKey: ['products', 'detail', slug], queryFn: () => getProduct({ data: { slug } }) });

export const Route = createFileRoute('/p/$slug')({
  loader: async ({ context, params }) => {
    const d = await context.queryClient.ensureQueryData(productQuery(params.slug));
    if (!d) throw notFound();
    const p = d.product;
    return {
      title: p.metaTitle || p.name,
      desc: p.short,
      ld: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: p.name,
        sku: p.code || p.slug,
        description: p.short,
        brand: { '@type': 'Brand', name: p.brand },
        category: d.cat.name,
        ...(p.price > 0
          ? { offers: { '@type': 'Offer', price: p.price * 10, priceCurrency: 'IRR', availability: p.outOfStock ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock' } }
          : {}),
      }),
    };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.title ?? 'محصول'} | LAsolution` }, { name: 'description', content: loaderData?.desc ?? '' }],
    scripts: loaderData ? [{ type: 'application/ld+json', children: loaderData.ld }] : [],
  }),
  component: ProductRoute,
});

function ProductRoute() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(productQuery(slug));
  return <ProductPage key={slug} d={data!} />;
}

const quickSpecs = (p: Product) => p.specs.filter(s => !['برند', 'نوع'].includes(s[0])).slice(0, 3);

function ProductPage({ d }: { d: NonNullable<Awaited<ReturnType<typeof getProduct>>> }) {
  const { product: p, brand: b, cat, path, maint, related } = d;
  const [sel, setSel] = useState<Sel>(() => ({
    angle: 110,
    type: 'full',
    color: p.options?.color ? String(p.options.color[0].v) : 'nickel',
    vsel: Object.fromEntries((p.vopts || []).map(o => [o.name, o.values[0]])),
  }));
  const [qty, setQty] = useState(p.brand === 'Blum' ? 10 : 1);
  const hinge = Boolean(p.options?.angle);
  return (
    <div className="wrap">
      <Crumbs
        items={[
          HomeCrumb,
          { label: 'محصولات', link: <Link to="/products">محصولات</Link> },
          ...path.map(x => ({ label: x.name, link: <Link to="/category/$slug" params={{ slug: x.slug }}>{x.name}</Link> })),
          { label: p.model },
        ]}
      />
      <div className="pd">
        <ProductGallery p={p} sel={sel} />
        <div className="pinfo">
          <div>
            <div className="eyebrow">
              <Link to="/brand/$slug" params={{ slug: b.slug }} style={{ textDecoration: 'none' }}>{b.fa} {p.brand}</Link>
              {b.country ? ' · ' + b.country : ''} · {cat.name}
              {p.series && <> · <Link to="/series/$ch" params={{ ch: p.series }} style={{ textDecoration: 'none' }}>سری {p.series}</Link></>}
              {p.code && <> · <span className="num">کد {p.code}</span></>}
              {p.outOfStock && <> · <span style={{ color: 'var(--danger)' }}>ناموجود</span></>}
            </div>
            <h1 style={{ marginTop: 6 }}>{p.name}</h1>
            <p className="muted" style={{ marginTop: 8 }}>{p.short}</p>
          </div>
          <div className="quick num">
            {hinge ? (
              <>
                <div><small>زاویه بازشو</small><b>{fa(sel.angle)} درجه</b></div>
                <div><small>ضخامت درب</small><b>{sel.angle === 110 ? 'تا ' + fa(24) + ' میلی‌متر' : 'از ' + fa(15) + ' میلی‌متر'}</b></div>
                <div><small>تنظیم</small><b>سه‌بعدی</b></div>
              </>
            ) : (
              quickSpecs(p).map((s, i) => <div key={i}><small>{s[0]}</small><b>{s[1]}</b></div>)
            )}
          </div>
          <ProductOptions p={p} sel={sel} setSel={setSel} />
          <BuyBox p={p} sel={sel} qty={qty} setQty={setQty} />
          <p className="src">
            {p.sourceLabel ? (
              `منبع مشخصات و قیمت: ${p.sourceLabel}.`
            ) : (
              <>
                منبع مشخصات فنی: <a href={p.source} target="_blank" rel="noopener">سایت رسمی {p.brand}</a>. متن و تصاویر این صفحه اختصاصی LAsolution است.
              </>
            )}{' '}
            {b.tm || ''}
          </p>
        </div>
      </div>
      <ProductTabs p={p} maint={maint} />
      {related.length > 0 && (
        <section style={{ paddingTop: 24 }}>
          <div className="sec-head">
            <div><div className="eyebrow">در همین گروه</div><h2>محصولات مرتبط</h2></div>
            <Link className="btn btn-ghost" to="/category/$slug" params={{ slug: cat.slug }}>همه {cat.name}</Link>
          </div>
          <ProductGrid items={related} />
        </section>
      )}
    </div>
  );
}
