import { Link } from '@tanstack/react-router';
import { fa } from '../lib/util';
import type { Series } from '../lib/types';

export type BrandSum = {
  slug: string;
  name: string;
  fa: string;
  country?: string;
  founded?: number;
  tagline: string;
  count: number;
  cats: string[];
};

export function BrandCard({ b }: { b: BrandSum }) {
  return (
    <Link className="bcard" to="/brand/$slug" params={{ slug: b.slug }}>
      <div className="bname lat">{b.name}</div>
      <div className="muted" style={{ fontSize: 13 }}>
        {[b.fa, b.country, b.founded ? 'از ' + fa(b.founded) : ''].filter(Boolean).join(' · ')}
      </div>
      <p style={{ fontSize: 14 }}>{b.tagline}</p>
      <div className="fam">
        {b.cats.map(c => (
          <span key={c} style={{ direction: 'rtl' }}>{c}</span>
        ))}
      </div>
      <span className="count live num">{fa(b.count)} خانواده محصول ←</span>
    </Link>
  );
}

export function SeriesCard({ x }: { x: Series }) {
  return (
    <Link className="scard" to="/series/$ch" params={{ ch: x.ch }}>
      <span className="sl lat">{x.ch}</span>
      <small className="lat">{x.en}</small>
      <b>{x.fa}</b>
      <span className="smeta">
        {x.n ? fa(x.n) + ' محصول' : 'به‌زودی'}
        {x.file ? ' · کاتالوگ PDF' : ''}
      </span>
    </Link>
  );
}

export function CatalogButtons({ x }: { x: Series }) {
  if (!x.file) return <span className="muted" style={{ fontSize: 13.5 }}>کاتالوگ این سری هنوز بارگذاری نشده است.</span>;
  const name = `Fantoni-${x.ch}-${x.en.replace(/[^A-Za-z]+/g, '-')}.pdf`;
  return (
    <>
      <a className="btn btn-ghost" href={x.file} download={name}>
        دانلود کاتالوگ سری {x.ch} (PDF، {fa(x.mb ?? 0)} مگابایت)
      </a>
      <a className="btn btn-ghost" href={x.file} target="_blank" rel="noopener">
        مشاهده آنلاین
      </a>
    </>
  );
}
