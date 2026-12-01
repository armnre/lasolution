import { Link, useNavigate } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { listProducts } from '../lib/catalog.functions';
import { fa } from '../lib/util';
import { ProductGrid } from './ProductCard';
import { Crumbs, HomeCrumb } from './Shared';
import { useEffect, useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@project/components/ui/sheet';

const SORTS: { v: string; l: string }[] = [
  { v: 'new', l: 'جدیدترین' },
  { v: 'name', l: 'نام' },
  { v: 'cheap', l: 'ارزان‌ترین' },
  { v: 'exp', l: 'گران‌ترین' },
];

function SearchBox({ q, onChange }: { q?: string; onChange: (q?: string) => void }) {
  const [v, setV] = useState(q ?? '');
  useEffect(() => setV(q ?? ''), [q]);
  const push = useDebouncedCallback((x: string) => onChange(x.trim() || undefined), 350);
  return (
    <div className="lsearch">
      <Search size={17} aria-hidden />
      <input value={v} placeholder="جستجو در محصولات…" aria-label="جستجو در محصولات" onChange={e => { setV(e.target.value); push(e.target.value); }} />
      {v && <button type="button" aria-label="پاک کردن" onClick={() => { setV(''); onChange(undefined); }}><X size={16} /></button>}
    </div>
  );
}

export const listSearch = z.object({
  q: z.string().optional(),
  sort: z.enum(['new', 'name', 'cheap', 'exp']).optional(),
  brand: z.string().optional(),
  n: z.number().int().optional(),
});
export type ListSearch = z.infer<typeof listSearch>;

export const listQuery = (cat: string | undefined, s: ListSearch) => {
  const args = { cat, q: s.q, sort: s.sort, brand: s.brand, limit: Math.min(800, s.n ?? 24) };
  return queryOptions({ queryKey: ['products', 'list', args], queryFn: () => listProducts({ data: args }) });
};

const CatLink = ({ slug, children, className, current }: { slug: string | null; children: React.ReactNode; className?: string; current: boolean }) =>
  slug ? (
    <Link to="/category/$slug" params={{ slug }} className={className} aria-current={current ? 'true' : 'false'}>{children}</Link>
  ) : (
    <Link to="/products" className={className} aria-current={current ? 'true' : 'false'}>{children}</Link>
  );

export function Catalog({ cat, search }: { cat?: string; search: ListSearch }) {
  const { data } = useSuspenseQuery(listQuery(cat, search));
  const navigate = useNavigate();
  const d = data!;
  const set = (patch: Partial<ListSearch>) =>
    navigate({ to: '.', search: (prev: ListSearch) => ({ ...prev, n: undefined, ...patch }), replace: true, resetScroll: false } as never);
  const brandOpts = [{ name: '', label: 'همه برندها', count: d.baseTotal }, ...d.brands.map(b => ({ name: b.name, label: b.name, count: b.count }))];
  const shown = d.items.length;
  const active = (search.brand ? 1 : 0) + (search.sort ? 1 : 0);
  return (
    <div className="wrap">
      <Crumbs
        items={[
          HomeCrumb,
          { label: 'محصولات', link: <Link to="/products">محصولات</Link> },
          ...d.path.map(x => ({ label: x.name, link: <Link to="/category/$slug" params={{ slug: x.slug }}>{x.name}</Link> })),
        ]}
      />
      <div className="list-hero">
        <div>
          <div className="eyebrow">{d.cat ? 'دسته‌بندی' : 'کاتالوگ'}</div>
          <h1>{search.q ? `نتایج «${search.q}»` : d.cat ? d.cat.name : 'همه محصولات'}</h1>
          {d.cat && <p className="muted">{d.cat.desc}</p>}
        </div>
        <span className="lh-count num">{fa(d.total)}<small>محصول</small></span>
      </div>
      <div className="mbar">
        <SearchBox q={search.q} onChange={q => set({ q })} />
        <Sheet>
          <SheetTrigger asChild>
            <button type="button" className="mfilter-btn">
              <SlidersHorizontal size={17} /> فیلتر
              {active > 0 && <span className="badge num">{fa(active)}</span>}
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="msheet" dir="rtl">
            <SheetHeader><SheetTitle>فیلتر و مرتب‌سازی</SheetTitle></SheetHeader>
            <div className="msheet-body">
              <h4>مرتب‌سازی</h4>
              <div className="mopts">
                {SORTS.map(o => (
                  <button key={o.v} type="button" aria-pressed={(search.sort ?? 'new') === o.v} onClick={() => set({ sort: o.v === 'new' ? undefined : (o.v as ListSearch['sort']) })}>{o.l}</button>
                ))}
              </div>
              <h4>برند</h4>
              <div className="mopts">
                {brandOpts.map(b => (
                  <button key={b.name} type="button" aria-pressed={(search.brand ?? '') === b.name} onClick={() => set({ brand: b.name || undefined })}>
                    {b.label} <span className="num">{fa(b.count)}</span>
                  </button>
                ))}
              </div>
              <h4>دسته‌ها</h4>
              <div className="mcats">
                {d.side.map(s => (
                  <CatLink key={s.slug ?? 'all'} slug={s.slug} current={s.active} className={s.depth ? 'sub' : undefined}>
                    <span>{s.label}</span><span className="count num">{fa(s.count)}</span>
                  </CatLink>
                ))}
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
      <div className="chips" role="navigation" aria-label="دسته‌ها">
        {d.side.map(s => (
          <CatLink key={s.slug ?? 'all'} slug={s.slug} current={s.active}>{s.label}</CatLink>
        ))}
      </div>
      <div className="list-layout">
        <aside className="filters" aria-label="فیلتر">
          <h3>دسته‌ها</h3>
          {d.side.map(s => (
            <CatLink key={s.slug ?? 'all'} slug={s.slug} current={s.active} className={s.depth ? 'sub' : undefined}>
              <span>{s.label}</span>
              <span className="count num">{fa(s.count)}</span>
            </CatLink>
          ))}
          <h3 style={{ marginTop: 14 }}>برند</h3>
          {brandOpts.map(b => (
            <button key={b.name} type="button" className="bfilter" aria-pressed={(search.brand ?? '') === b.name} onClick={() => set({ brand: b.name || undefined })}>
              <span>{b.label}</span>
              <span className="count num">{fa(b.count)}</span>
            </button>
          ))}
        </aside>
        <div style={{ minWidth: 0 }}>
          <div className="toolbar">
            <SearchBox q={search.q} onChange={q => set({ q })} />
            <span className="muted num">نمایش {fa(shown)} از {fa(d.total)}</span>
            <label className="muted" style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5 }}>
              <select aria-label="مرتب‌سازی" value={search.sort ?? 'new'} onChange={e => set({ sort: e.target.value === 'new' ? undefined : (e.target.value as ListSearch['sort']) })}>
                <option value="new">مرتب‌سازی: جدیدترین</option>
                <option value="name">نام</option>
                <option value="cheap">ارزان‌ترین</option>
                <option value="exp">گران‌ترین</option>
              </select>
            </label>
          </div>
          {shown > 0 && <ProductGrid items={d.items} />}
          {d.total > shown && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 20 }}>
              <button className="btn btn-ghost" type="button" onClick={() => set({ n: shown + 24 })}>
                نمایش {fa(Math.min(24, d.total - shown))} محصول دیگر ({fa(d.total - shown)} باقی‌مانده)
              </button>
            </div>
          )}
          {d.soon.length > 0 && (
            <div className="empty" style={{ marginTop: shown ? 20 : 0 }}>
              <h3>{shown ? 'به‌زودی در این دسته' : 'محصولات این دسته در حال آماده‌سازی است'}</h3>
              <p className="muted">این خانواده‌ها پس از تطبیق با موجودی و دریافت تصاویر مجاز منتشر می‌شوند. برای قیمت و موجودی فعلی، استعلام بگیرید.</p>
              <div className="soon-grid">{d.soon.map(f => <div key={f} className="ghost-card"><b>{f}</b><small>در فهرست انتشار</small></div>)}</div>
              <div><Link className="btn btn-ghost" to="/contact">استعلام قیمت این دسته</Link></div>
            </div>
          )}
          {!d.total && !d.soon.length && (
            <div className="empty">
              <h3>محصولی پیدا نشد</h3>
              <p className="muted">عبارت دیگری را جستجو کنید یا از دسته‌ها انتخاب کنید.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
