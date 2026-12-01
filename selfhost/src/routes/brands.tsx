import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { getBrands } from '../lib/catalog.functions';
import { BrandCard } from '../components/BrandCard';
import { Crumbs, HomeCrumb } from '../components/Shared';

const brandsQuery = queryOptions({ queryKey: ['brands', 'all'], queryFn: () => getBrands() });

export const Route = createFileRoute('/brands')({
  head: () => ({ meta: [{ title: 'برندها | LAsolution' }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(brandsQuery),
  component: Brands,
});

function Brands() {
  const { data } = useSuspenseQuery(brandsQuery);
  return (
    <div className="wrap">
      <Crumbs items={[HomeCrumb, { label: 'برندها' }]} />
      <div className="sec-head">
        <div>
          <div className="eyebrow">برندها</div>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>برندهای LAsolution</h1>
          <p className="muted" style={{ marginTop: 6, maxWidth: '65ch' }}>
            سازندگانی که محصولاتشان را با مشخصات فنی از منبع رسمی و راهنمای انتخاب در LAsolution معرفی می‌کنیم.
          </p>
        </div>
      </div>
      <div className="brand-grid" style={{ paddingBottom: 40 }}>
        {data.map(b => <BrandCard key={b.slug} b={b} />)}
      </div>
    </div>
  );
}
