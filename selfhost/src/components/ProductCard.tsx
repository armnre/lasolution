import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { bindMotion, drawMech } from '../lib/mech';
import type { Card } from '../lib/types';
import { money } from '../lib/util';
import { useNearViewport } from './Mech';
import { CardAnim } from './MediaView';

export function PriceBlock({ price, priceMax }: { price: number; priceMax?: number }) {
  if (!(price > 0)) return <b>استعلام قیمت</b>;
  return (
    <b>
      {priceMax && priceMax > price ? 'از ' : ''}
      {money(price)}
    </b>
  );
}

function CardImage({ card, eager }: { card: Card; eager: boolean }) {
  const { ref, near } = useNearViewport<HTMLDivElement>(eager);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const host = useRef<HTMLDivElement | null>(null);
  const svg = near && mounted ? drawMech(card.mech, false) : '';
  useEffect(() => (svg ? bindMotion(host.current) : undefined), [svg]);
  return (
    <div
      ref={el => {
        (ref as React.MutableRefObject<HTMLDivElement | null>).current = el;
        host.current = el;
      }}
      className={`img motion${card.photo || card.anim ? ' has-ph' : ''}`}
    >
      {card.anim && card.anim.kind !== 'image' ? (
        <CardAnim anim={card.anim} alt={card.name} />
      ) : card.photo && (
        <>
          <img className="ph" src={card.photo} alt={card.name} loading="lazy" />
          <span className="phtag">برای دیدن حرکت، نشانگر را ببرید</span>
        </>
      )}
      {svg && <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: svg }} />}
    </div>
  );
}

export function ProductCard({ card, index = 99 }: { card: Card; index?: number }) {
  return (
    <Link className="pcard" to="/p/$slug" params={{ slug: card.slug }}>
      <CardImage card={card} eager={index < 6} />
      <div className="body">
        <span className="eyebrow">
          {card.brandFa} · {card.catName}
          {card.outOfStock && <span style={{ color: 'var(--danger)' }}> · ناموجود</span>}
        </span>
        <h3>{card.name}</h3>
        <p className="muted" style={{ fontSize: 13.5 }}>
          {card.short}
        </p>
        <div className="price">
          <span>{card.price > 0 ? 'آخرین قیمت' : 'قیمت'}</span>
          <PriceBlock price={card.price} priceMax={card.priceMax} />
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ items }: { items: Card[] }) {
  return (
    <div className="pgrid">
      {items.map((c, i) => (
        <ProductCard key={c.slug} card={c} index={i} />
      ))}
    </div>
  );
}
