import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Search, ShieldCheck, Sparkles } from 'lucide-react';
import { getHome } from '../lib/catalog.functions';
import { drawMech, ICONS, ICON_GEN_SVG } from '../lib/mech';
import { fa } from '../lib/util';
import { MotionHost } from '../components/Mech';
import { ProductGrid } from '../components/ProductCard';
import { BrandCard } from '../components/BrandCard';
import { CountLabel } from '../components/Layout';
import { Showroom } from '../components/Showroom';

const homeQuery = queryOptions({ queryKey: ['products', 'home'], queryFn: () => getHome() });

export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery),
  component: Home,
});

function HeroSearch() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  return (
    <form
      className="hero-search"
      role="search"
      onSubmit={e => {
        e.preventDefault();
        nav({ to: '/products', search: q.trim() ? { q: q.trim() } : {} });
      }}
    >
      <Search size={18} aria-hidden />
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="جستجوی مدل، کد یا نام محصول… مثلاً AVENTOS" aria-label="جستجوی محصول" />
      <button type="submit">جستجو</button>
    </form>
  );
}

function Hero({ d }: { d: Awaited<ReturnType<typeof getHome>> }) {
  const svg = useMemo(() => drawMech(d.hero.mech, true), [d.hero.mech]);
  return (
    <div className="hero">
      <div className="hero-glow" aria-hidden />
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <div className="hero-pill"><span className="dot" /> قیمت روز · موجودی · مشاوره فنی رایگان</div>
          <h1>
            یراق‌آلات لوکس کابینت و کمد، <em>دقیق مثل مشخصات کارخانه</em>
          </h1>
          <p className="lead">
            محصولات {d.brandNames.join(' و ')} با جدول مشخصات از منابع رسمی سازنده، راهنمای انتخاب و نصب، و استعلام قیمت برای خرید پروژه‌ای و عمده.
          </p>
          <HeroSearch />
          <div className="hero-chips">
            {d.cats.slice(0, 5).map(c => (
              <Link key={c.slug} to="/category/$slug" params={{ slug: c.slug }}>{c.name}</Link>
            ))}
          </div>
          <div className="ctas">
            <Link className="btn btn-primary" to="/products">مشاهده محصولات</Link>
            <Link className="btn btn-ghost" to="/contact">درخواست استعلام</Link>
          </div>
          <div className="facts num">
            <div><b>{fa(d.facts.brands)}</b><span className="muted">برند</span></div>
            <div><b>{fa(d.facts.categories)}</b><span className="muted">گروه محصول</span></div>
            <div><b>{fa(d.facts.products)}</b><span className="muted">خانواده محصول</span></div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-badge b1"><ShieldCheck size={16} /> مشخصات از منبع رسمی</div>
          <div className="hero-badge b2"><Sparkles size={16} /> {fa(d.facts.products)} خانواده محصول</div>
        <MotionHost svg={svg} className="hero-fig" tabIndex={0}>
          <figcaption>
            <span>
              برش افقی لولا گازور · <b className="hint">نشانگر را روی تصویر ببرید تا حرکت را ببینید</b>
            </span>
            <Link to="/p/$slug" params={{ slug: d.hero.slug }} style={{ color: 'var(--bronze)' }}>
              {d.hero.model} ←
            </Link>
          </figcaption>
        </MotionHost>
        </div>
      </div>
      <div className="hero-marquee" aria-label="برندها">
        <div className="track">
          {[0, 1, 2, 3].flatMap(k => d.brands.map(b => (
            <Link key={`${k}-${b.slug}`} to="/brand/$slug" params={{ slug: b.slug }} aria-hidden={k > 0} tabIndex={k > 0 ? -1 : 0}>{b.name}</Link>
          )))}
        </div>
      </div>
    </div>
  );
}

function Home() {
  const { data: d } = useSuspenseQuery(homeQuery);
  const icons = ICONS as Record<string, string>;
  return (
    <>
      <Hero d={d} />
      <div style={{ height: 'clamp(40px,6vw,80px)' }} />
      <Showroom items={d.featured} />
      <section>
        <div className="wrap">
          <div className="sec-head">
            <div><div className="eyebrow">دسته‌بندی</div><h2>گروه‌های محصول</h2></div>
            <Link className="btn btn-ghost" to="/products">همه محصولات</Link>
          </div>
          <div className="cat-grid">
            {d.cats.map(c => (
              <Link key={c.slug} className="cat" to="/category/$slug" params={{ slug: c.slug }}>
                <div className="top">
                  <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: icons[c.slug] || ICON_GEN_SVG }} />
                  <CountLabel n={c.count} />
                </div>
                <h3>{c.name}</h3>
                <p>{c.desc}</p>
                <div className="fam">
                  {c.sub.map(f => (
                    <span key={f} style={c.subRtl ? { direction: 'rtl' } : undefined}>{f}</span>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section>
        <div className="wrap">
          <div className="sec-head">
            <div><div className="eyebrow">برندها</div><h2>برندهای LAsolution</h2></div>
            <Link className="btn btn-ghost" to="/brands">همه برندها</Link>
          </div>
          <div className="brand-grid">{d.brands.map(b => <BrandCard key={b.slug} b={b} />)}</div>
        </div>
      </section>
      <section className="band">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <div className="eyebrow">محصولات</div>
              <h2>از هر گروه، یک محصول</h2>
              <p className="muted" style={{ fontSize: 14, marginTop: 4 }}>نشانگر را روی هر تصویر ببرید تا سازوکار یا ساختار محصول را ببینید.</p>
            </div>
            <Link className="btn btn-ghost" to="/products">همه {fa(d.facts.products)} محصول</Link>
          </div>
          <ProductGrid items={d.featured} />
        </div>
      </section>
      <section>
        <div className="wrap">
          <div className="sec-head"><div><div className="eyebrow">چرا LAsolution</div><h2>خرید فنی، بدون حدس</h2></div></div>
          <div className="why">
            <div><div className="rule" /><h3>مشخصات از منبع رسمی</h3><p>هر عدد در جدول مشخصات از سایت یا کاتالوگ رسمی سازنده آمده و منبعش کنار محصول ذکر شده است.</p></div>
            <div><div className="rule" /><h3>راهنمای انتخاب</h3><p>برای هر محصول نوشته‌ایم چه اندازه و مدلی برای کدام کاربرد مناسب است و چه قطعات مکملی لازم دارد.</p></div>
            <div><div className="rule" /><h3>استعلام پروژه‌ای</h3><p>قیمت روز، موجودی و شرایط خرید عمده را با ثبت استعلام از کارشناسان بگیرید.</p></div>
          </div>
        </div>
      </section>
      <section className="band">
        <div className="wrap cta-band">
          <div><h2>فهرست یراق پروژه‌تان را دارید؟</h2><p className="muted">فهرست را بفرستید تا قیمت و موجودی را برایتان اعلام کنیم.</p></div>
          <Link className="btn btn-primary" to="/contact">ثبت استعلام</Link>
        </div>
      </section>
    </>
  );
}
