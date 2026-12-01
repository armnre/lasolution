import { Link } from '@tanstack/react-router';
import { Fragment, type ReactNode } from 'react';
import { toast } from 'sonner';
import { PHONE, PHONE_FA, waLink } from '../lib/util';

export type Crumb = { label: string; to?: ReactNode };

/** Breadcrumb: every entry but the last is a link node supplied by the caller. */
export function Crumbs({ items }: { items: { label: string; link?: ReactNode }[] }) {
  return (
    <nav className="crumbs" aria-label="مسیر">
      {items.map((it, i) =>
        i < items.length - 1 ? (
          <Fragment key={i}>
            {it.link}
            <span aria-hidden="true">/</span>
          </Fragment>
        ) : (
          <span key={i} aria-current="page">
            {it.label}
          </span>
        ),
      )}
    </nav>
  );
}

export const HomeCrumb = { label: 'خانه', link: <Link to="/">خانه</Link> };

export function ContactBox({ msg, inCard }: { msg: string; inCard?: boolean }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PHONE);
      toast('شماره کپی شد: ' + PHONE_FA);
    } catch {
      toast('شماره: ' + PHONE_FA);
    }
  };
  return (
    <div className="cbox" style={inCard ? { borderTop: 0, paddingTop: 0 } : undefined}>
      <div>
        <div className="muted" style={{ fontSize: 12.5 }}>
          استعلام تلفنی و واتساپ
        </div>
        <div className="num phone" dir="ltr">
          {PHONE_FA}
        </div>
      </div>
      <div className="cbtns">
        <a className="btn btn-ghost sm" href={`tel:${PHONE}`}>
          تماس
        </a>
        <a className="btn btn-wa sm" href={waLink(msg)} target="_blank" rel="noopener">
          واتساپ
        </a>
        <button type="button" className="btn btn-ghost sm" onClick={copy}>
          کپی شماره
        </button>
      </div>
    </div>
  );
}
