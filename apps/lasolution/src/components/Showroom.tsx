import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import type { Card } from '../lib/types';
import { MechStatic } from './Mech';

/** A slowly spinning 3D carousel of products; hover pauses it, each card opens its product. */
export function Showroom({ items }: { items: Card[] }) {
  const list = items.slice(0, 10);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (list.length < 3) return null;
  return (
    <section className="showroom">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <div className="eyebrow">منتخب</div>
            <h2>پیشنهادهای ویژه</h2>
            <p className="muted" style={{ marginTop: 8 }}>برای دیدن جزئیات، روی هر محصول بزنید.</p>
          </div>
          <Link className="btn btn-ghost" to="/products" style={{ background: 'rgba(255,255,255,.06)', color: '#fff', borderColor: 'rgba(255,255,255,.14)' }}>
            همه محصولات
          </Link>
        </div>
      </div>
      <div className="wrap">
      </div>
      <div className="marquee">
        <div className="marquee-track">
          {[...list, ...list].map((c, i) => (
            <Link key={c.slug + i} aria-hidden={i >= list.length || undefined} tabIndex={i >= list.length ? -1 : undefined} className="rail-card" to="/p/$slug" params={{ slug: c.slug }}>
              <div className="face">{c.photo ? <img src={c.photo} alt={c.name} loading="lazy" /> : mounted && <MechStatic mech={c.mech} />}</div>
              <small>{c.brandFa} · {c.catName}</small>
              <b>{c.name}</b>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
