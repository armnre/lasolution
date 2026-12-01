import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { getBrand } from '../../lib/catalog.functions';
import { fa } from '../../lib/util';
import { SeriesCard } from '../../components/BrandCard';
import { ProductGrid } from '../../components/ProductCard';
import { Crumbs, HomeCrumb } from '../../components/Shared';

const brandQuery = (slug: string) => queryOptions({ queryKey: ['brands', 'detail', slug], queryFn: () => getBrand({ data: { slug } }) });

export const Route = createFileRoute('/brand/$slug')({
  loader: async ({ context, params }) => {
    const d = await context.queryClient.ensureQueryData(brandQuery(params.slug));
    if (!d) throw notFound();
    return { title: d.brand.name };
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'برند'} | LAsolution` }] }),
  component: BrandPage,
});

function BrandPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(brandQuery(slug));
  const { brand: b, count, priced, series, sections } = data!;
  return (
    <div className="wrap">
      <Crumbs items={[HomeCrumb, { label: 'برندها', link: <Link to="/brands">برندها</Link> }, { label: b.name }]} />
      <div className="brand-hero">
        <div>
          <div className="eyebrow">برند{b.country ? ' · ' + b.country : ''}</div>
          <h1 className="bname big lat">{b.name}</h1>
          <div className="muted">{b.fa}</div>
          <div className="facts num" style={{ marginTop: 20 }}>
            {b.founded ? <div><b>{fa(b.founded)}</b><span className="muted">سال تأسیس</span></div> : null}
            {b.country ? <div><b>{b.country}</b><span className="muted">کشور</span></div> : null}
            <div><b>{fa(count)}</b><span className="muted">محصول</span></div>
            <div><b>{fa(priced)}</b><span className="muted">با قیمت</span></div>
          </div>
        </div>
        <div className="brand-text">
          {b.text.split('\n\n').map((t, i) => <p key={i}>{t}</p>)}
          <p className="src">
            منابع:{' '}
            {b.sources.map((x, i) => (
              <span key={x[1]}>
                {i > 0 && '، '}
                <a href={x[1]} target="_blank" rel="noopener">{x[0]}</a>
              </span>
            ))}
            . {b.tm || ''}
          </p>
        </div>
      </div>
      {series.length > 0 && (
        <section style={{ paddingBlock: 28 }} id="series">
          <div className="sec-head">
            <div>
              <div className="eyebrow">دسته‌بندی فانتونی</div>
              <h2>سری‌های محصول فانتونی</h2>
              <p className="muted" style={{ marginTop: 6, maxWidth: '70ch' }}>
                دسته‌بندی محصولات فانتونی بر اساس سری‌های کاتالوگ رسمی است. هر سری صفحه محصولات و کاتالوگ PDF خودش را دارد.
              </p>
            </div>
          </div>
          <div className="series">{series.map(x => <SeriesCard key={x.ch} x={x} />)}</div>
        </section>
      )}
      {sections.map(c => (
        <section key={c.slug} style={{ paddingBlock: 28 }}>
          <div className="sec-head">
            <div><div className="eyebrow">{b.name}</div><h2>{c.name}</h2></div>
            <Link className="btn btn-ghost" to="/category/$slug" params={{ slug: c.slug }}>همه {c.name}</Link>
          </div>
          <ProductGrid items={c.items} />
        </section>
      ))}
    </div>
  );
}
