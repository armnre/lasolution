import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useCart } from '../lib/cart';
import type { NavCat } from '../lib/types';
import { fa, PHONE_FA, WA } from '../lib/util';
import { ICONS, ICON_GEN_SVG } from '../lib/mech';

export function CountLabel({ n }: { n: number }) {
  return n ? <span className="count live num">{fa(n)} محصول</span> : <span className="count">به‌زودی</span>;
}

function SearchBox() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate({ to: '/products', search: q.trim() ? { q: q.trim() } : {} });
  };
  return (
    <form className="search" role="search" onSubmit={submit}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input type="search" placeholder="جستجوی محصول…" aria-label="جستجو" value={q} onChange={e => setQ(e.target.value)} />
    </form>
  );
}

function CartButton() {
  const items = useCart();
  return (
    <Link className="cartbtn" to="/cart" aria-label="سبد استعلام">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M5 7h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 7Z" />
        <path d="M9 7V5.5a3 3 0 0 1 6 0V7" />
      </svg>
      <span className="cartlbl">سبد استعلام</span>
      {items.length > 0 && <span className="badge num">{fa(items.length)}</span>}
    </Link>
  );
}

function Mega({ cats, onClose }: { cats: NavCat[]; onClose: () => void }) {
  const icons = ICONS as Record<string, string>;
  const total = cats.reduce((n, c) => n + c.count, 0);
  return (
    <div className="mega" id="mega">
      <div className="mega-in">
        <div className="mega-list">
          {cats.map(c => (
            <Link key={c.slug} className="mega-item" to="/category/$slug" params={{ slug: c.slug }} onClick={onClose}>
              <span className="mi-ico" dangerouslySetInnerHTML={{ __html: icons[c.slug] || ICON_GEN_SVG }} />
              <span className="mi-txt">
                <b>{c.name}</b>
                <small>{c.count ? `${fa(c.count)} محصول` : 'به‌زودی'}</small>
              </span>
            </Link>
          ))}
        </div>
        <div className="mega-side">
          <span className="eyebrow">کاتالوگ کامل</span>
          <b>{fa(total)} محصول از برندهای معتبر</b>
          <p>لولا، ریل، درب بالارو، اکسسوری کمد و روشنایی؛ با مشخصات فنی رسمی.</p>
          <Link className="btn btn-primary" to="/products" onClick={onClose}>مشاهده همه محصولات</Link>
          <Link className="mega-link" to="/brands" onClick={onClose}>مرور بر اساس برند ←</Link>
        </div>
      </div>
    </div>
  );
}

function Drawer({ cats, onClose }: { cats: NavCat[]; onClose: () => void }) {
  return (
    <div className="drawer" role="dialog" aria-modal="true" aria-label="منو">
      <div className="wrap">
        <div className="dhead">
          <span className="logo">
            <b>
              LA<span>solution</span>
            </b>
          </span>
          <button className="x" type="button" onClick={onClose} aria-label="بستن منو">
            ✕
          </button>
        </div>
        <nav onClick={e => (e.target as HTMLElement).closest('a') && onClose()}>
          <Link to="/">خانه</Link>
          <details>
            <summary>
              محصولات <span aria-hidden="true">▾</span>
            </summary>
            <Link to="/products">همه محصولات</Link>
            {cats.map(c => (
              <Link key={c.slug} to="/category/$slug" params={{ slug: c.slug }}>
                {c.name} <CountLabel n={c.count} />
              </Link>
            ))}
          </details>
          <Link to="/brands">برندها</Link>
          <Link to="/$page" params={{ page: 'blog' }}>بلاگ</Link>
          <Link to="/$page" params={{ page: 'about' }}>درباره ما</Link>
          <Link to="/contact">تماس</Link>
          <Link to="/cart">سبد استعلام</Link>
        </nav>
        <div style={{ marginTop: 20 }}>
          <Link className="btn btn-primary" style={{ width: '100%' }} to="/contact" onClick={onClose}>
            درخواست استعلام
          </Link>
        </div>
      </div>
    </div>
  );
}

export function SiteHeader({ cats }: { cats: NavCat[] }) {
  const [mega, setMega] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const megaRef = useRef<HTMLDivElement>(null);
  const path = useRouterState({ select: s => s.location.pathname });
  useEffect(() => {
    setMega(false);
    setDrawer(false);
  }, [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMega(false);
        setDrawer(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (megaRef.current && !megaRef.current.contains(e.target as Node)) setMega(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick);
    };
  }, []);
  const hoverT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hoverOpen = (v: boolean) => {
    clearTimeout(hoverT.current);
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) return;
    hoverT.current = setTimeout(() => setMega(v), v ? 120 : 220);
  };
  const navCls = (active: boolean) => (active ? { 'aria-current': 'page' as const } : {});
  const prodActive = path.startsWith('/products') || path.startsWith('/category') || path.startsWith('/p/');
  return (
    <>
      <header className="site">
        <div className="wrap hbar" style={{ position: 'relative' }} ref={megaRef} onMouseLeave={() => hoverOpen(false)}>
          <Link className="logo" to="/" aria-label="LAsolution — خانه">
            <b>
              LA<span>solution</span>
            </b>
            <small>Luxury Architecture Solution</small>
          </Link>
          <nav className="main" aria-label="منوی اصلی">
            <Link to="/" {...navCls(path === '/')}>خانه</Link>
            <button type="button" aria-expanded={mega} aria-controls="mega" onClick={() => setMega(m => !m)} onMouseEnter={() => hoverOpen(true)} {...navCls(prodActive)}>
              محصولات <span className={`chev${mega ? ' up' : ''}`} aria-hidden>⌄</span>
            </button>
            <Link to="/brands" {...navCls(path.startsWith('/brand') || path.startsWith('/series'))}>برندها</Link>
            <Link to="/$page" params={{ page: 'blog' }} {...navCls(path === '/blog')}>بلاگ</Link>
            <Link to="/$page" params={{ page: 'about' }} {...navCls(path === '/about')}>درباره ما</Link>
            <Link to="/contact" {...navCls(path === '/contact')}>تماس</Link>
          </nav>
          <div className="hspacer" />
          <SearchBox />
          <CartButton />
          <Link className="btn btn-primary hq" to="/contact">
            درخواست استعلام
          </Link>
          <button className="burger" type="button" aria-label="باز کردن منو" aria-expanded={drawer} onClick={() => setDrawer(true)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          {mega && (
            <div onMouseEnter={() => hoverOpen(true)} style={{ display: 'contents' }}>
              <Mega cats={cats} onClose={() => setMega(false)} />
            </div>
          )}
        </div>
      </header>
      {drawer && <Drawer cats={cats} onClose={() => setDrawer(false)} />}
    </>
  );
}

export function SiteFooter({ cats }: { cats: NavCat[] }) {
  const info = (page: string, label: string) => (
    <li>
      <Link to="/$page" params={{ page }}>
        {label}
      </Link>
    </li>
  );
  return (
    <>
      <footer>
        <div className="wrap fgrid">
          <div>
            <div className="logo" style={{ marginBottom: 12 }}>
              <b>
                LA<span>solution</span>
              </b>
              <small>Luxury Architecture Solution</small>
            </div>
            <p className="muted" style={{ fontSize: 14, maxWidth: '38ch' }}>
              یراق و اکسسوری کابینت و کمد از Blum و فانتونی، با مشخصات فنی از منابع رسمی سازنده و استعلام قیمت روز.
            </p>
          </div>
          <div>
            <h4>دسته‌ها</h4>
            <ul>
              {cats.map(c => (
                <li key={c.slug}>
                  <Link to="/category/$slug" params={{ slug: c.slug }}>
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4>شرکت</h4>
            <ul>
              <li><Link to="/brands">برندها</Link></li>
              {info('about', 'درباره ما')}
              {info('blog', 'بلاگ تخصصی')}
              <li><Link to="/contact">تماس و استعلام</Link></li>
            </ul>
          </div>
          <div>
            <h4>پشتیبانی</h4>
            <ul>
              {info('faq', 'سوالات متداول')}
              {info('delivery', 'ارسال و تحویل')}
              {info('warranty', 'گارانتی')}
              {info('samples', 'نمونه کالا')}
              {info('consulting', 'مشاوره انتخاب')}
            </ul>
          </div>
        </div>
        <div className="wrap fbottom">
          <span>
            © LAsolution · تماس و واتساپ: <span className="num" dir="ltr">{PHONE_FA}</span>
          </span>
          <span>
            طراحی و توسعه توسط{' '}
            <a href="https://paramistech.com" target="_blank" rel="noopener">
              ParamisTech
            </a>
          </span>
        </div>
      </footer>
      <MobileTabs />
      <a className="wafab" href={WA} target="_blank" rel="noopener" aria-label={`گفت‌وگو در واتساپ: ${PHONE_FA}`}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3a.4.4 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3Z" />
        </svg>
      </a>
    </>
  );
}

const ico = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** Bottom tab bar on phones, like a native app. */
function MobileTabs() {
  const path = useRouterState({ select: s => s.location.pathname });
  const items = useCart();
  const cur = (p: string) => (p === '/' ? path === '/' : path.startsWith(p)) ? 'page' : undefined;
  return (
    <nav className="mtab" aria-label="ناوبری پایین">
      <Link to="/" aria-current={cur('/')}>{ico('M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z')}خانه</Link>
      <Link to="/products" aria-current={cur('/products')}>{ico('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z')}محصولات</Link>
      <Link to="/cart" aria-current={cur('/cart')}>
        {ico('M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0')}سبد
        {items.length > 0 && <span className="dot num">{fa(items.length)}</span>}
      </Link>
      <Link to="/contact" aria-current={cur('/contact')}>{ico('M4 5h16v11H8l-4 4z')}استعلام</Link>
    </nav>
  );
}
