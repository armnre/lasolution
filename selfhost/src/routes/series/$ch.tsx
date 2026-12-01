import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { getSeries } from '../../lib/catalog.functions';
import { fa } from '../../lib/util';
import { CatalogButtons, SeriesCard } from '../../components/BrandCard';
import { ProductGrid } from '../../components/ProductCard';
import { ContactBox, Crumbs, HomeCrumb } from '../../components/Shared';

const seriesQuery = (ch: string) => queryOptions({ queryKey: ['products', 'series', ch], queryFn: () => getSeries({ data: { ch } }) });

export const Route = createFileRoute('/series/$ch')({
  loader: async ({ context, params }) => {
    const d = await context.queryClient.ensureQueryData(seriesQuery(params.ch));
    if (!d) throw notFound();
    return { title: `سری ${d.series.ch} فانتونی — ${d.series.fa}` };
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'سری'} | LAsolution` }] }),
  component: SeriesPage,
});

function SeriesPage() {
  const { ch } = Route.useParams();
  const { data } = useSuspenseQuery(seriesQuery(ch));
  const { series: x, items, others } = data!;
  return (
    <div className="wrap">
      <Crumbs
        items={[
          HomeCrumb,
          { label: 'برندها', link: <Link to="/brands">برندها</Link> },
          { label: 'Fantoni', link: <Link to="/brand/$slug" params={{ slug: 'fantoni' }}>Fantoni</Link> },
          { label: 'سری ' + x.ch },
        ]}
      />
      <div className="series-hero">
        <div className="sl lat">{x.ch}</div>
        <div>
          <div className="eyebrow lat">{x.en}</div>
          <h1>{x.fa}</h1>
          <p className="muted" style={{ marginTop: 8 }}>
            {fa(items.length)} محصول فانتونی در این سری{x.pages ? ` · کاتالوگ ${fa(x.pages)} صفحه‌ای` : ''}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
            <CatalogButtons x={x} />
          </div>
        </div>
        {x.cover && <img className="scover" src={x.cover} alt={`جلد کاتالوگ سری ${x.ch}`} />}
      </div>
      {items.length ? (
        <ProductGrid items={items} />
      ) : (
        <>
          <p className="muted" style={{ paddingBlock: 24 }}>
            فعلاً محصولی از این سری در فروشگاه ثبت نشده است. برای سفارش از روی کاتالوگ استعلام بگیرید.
          </p>
          <ContactBox msg={`استعلام محصولات سری ${x.ch} فانتونی`} />
        </>
      )}
      <section style={{ paddingBlock: 28 }}>
        <h2 style={{ fontSize: 20, marginBottom: 14 }}>سری‌های دیگر فانتونی</h2>
        <div className="series small">{others.map(y => <SeriesCard key={y.ch} x={y} />)}</div>
      </section>
    </div>
  );
}
