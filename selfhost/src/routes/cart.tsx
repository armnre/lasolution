import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { getCartProducts } from '../lib/catalog.functions';
import { cart, useCart, type CartItem } from '../lib/cart';
import { fa, money, toEn } from '../lib/util';
import { MechStatic } from '../components/Mech';
import { ContactBox, Crumbs, HomeCrumb } from '../components/Shared';
import { InquiryForm } from '../components/InquiryForm';
import type { Card } from '../lib/types';

export const Route = createFileRoute('/cart')({
  ssr: false,
  head: () => ({ meta: [{ title: 'سبد استعلام | LAsolution' }] }),
  component: CartPage,
});

type Info = Card & { model: string; hasOptions: boolean };

function CartRow({ i, k, info }: { i: CartItem; k: number; info?: Info }) {
  const unit = i.unit ?? info?.price ?? 0;
  return (
    <div className="citem">
      <div className="thumb">{info && <MechStatic mech={info.mech} override={info.hasOptions ? { angle: i.angle, color: i.color } : undefined} />}</div>
      <div style={{ minWidth: 0 }}>
        <h3><Link to="/p/$slug" params={{ slug: i.slug }}>{info?.name ?? i.model}</Link></h3>
        <p className="muted" style={{ fontSize: 13 }}>{i.opts ? i.opts + ' · ' : ''}{info?.catName}</p>
        <p className="num" style={{ fontSize: 13.5, marginTop: 2 }}>
          {unit > 0 ? <>{money(unit)} × {fa(i.qty)} = <b>{money(unit * i.qty)}</b></> : <span className="muted">قیمت: استعلام</span>}
        </p>
      </div>
      <div className="ctrl">
        <div className="qty" aria-label={`تعداد ${i.model}`}>
          <button type="button" aria-label="کم کردن" onClick={() => cart.setQty(k, i.qty - 1)}>−</button>
          <input className="num cqty" inputMode="numeric" aria-label="تعداد" value={fa(i.qty)} onChange={e => cart.setQty(k, parseInt(toEn(e.target.value), 10) || 1)} />
          <button type="button" aria-label="افزودن" onClick={() => cart.setQty(k, i.qty + 1)}>+</button>
        </div>
        <button type="button" className="linkbtn" onClick={() => toast(`${cart.remove(k).model} از سبد حذف شد`)}>حذف از سبد</button>
      </div>
    </div>
  );
}

function CartPage() {
  const items = useCart();
  const [sent, setSent] = useState(false);
  const slugs = [...new Set(items.map(i => i.slug))].sort();
  const info = useQuery({ queryKey: ['products', 'cart', slugs], queryFn: () => getCartProducts({ data: { slugs } }), enabled: slugs.length > 0 });
  const by = new Map((info.data ?? []).map(x => [x.slug, x]));
  if (!items.length) {
    return (
      <div className="wrap">
        <Crumbs items={[HomeCrumb, { label: 'سبد استعلام' }]} />
        <div className="empty" style={{ marginBottom: 40 }}>
          <h1 style={{ fontSize: 24, fontWeight: 800 }}>{sent ? 'درخواست شما ثبت شد' : 'سبد استعلام خالی است'}</h1>
          {sent ? (
            <p className="muted">کارشناس فروش برای اعلام قیمت روز و موجودی اقلام سبد با شماره‌ای که ثبت کردید تماس می‌گیرد. سبد استعلام خالی شد.</p>
          ) : <p className="muted">کالاهای مورد نیاز پروژه را با دکمه «افزودن به سبد استعلام» در صفحه هر محصول اضافه کنید، بعد همه را با یک درخواست بفرستید تا قیمت و موجودی را یک‌جا اعلام کنیم.</p>}
          <div><Link className="btn btn-primary" to="/products">مشاهده محصولات</Link></div>
        </div>
      </div>
    );
  }
  const lineP = (i: CartItem) => i.unit ?? by.get(i.slug)?.price ?? 0;
  const total = items.reduce((a, i) => a + i.qty, 0);
  const priced = items.filter(i => lineP(i) > 0);
  const sum = priced.reduce((a, i) => a + lineP(i) * i.qty, 0);
  const unpriced = items.length - priced.length;
  const waMsg = 'سلام، برای این اقلام استعلام قیمت و موجودی می‌خواستم:\n' + items.map(i => `- ${i.model}${i.opts ? ' (' + i.opts + ')' : ''}: ${i.qty} عدد`).join('\n');
  return (
    <div className="wrap">
      <Crumbs items={[HomeCrumb, { label: 'سبد استعلام' }]} />
      <div className="sec-head" style={{ marginBottom: 16 }}>
        <div>
          <div className="eyebrow">سبد استعلام</div>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>{fa(items.length)} قلم کالا برای استعلام</h1>
          <p className="muted" style={{ marginTop: 4, fontSize: 14 }}>تعداد را تنظیم کنید و درخواست را بفرستید؛ قیمت روز و موجودی همه اقلام یک‌جا اعلام می‌شود.</p>
        </div>
      </div>
      <div className="cart-layout">
        <div style={{ minWidth: 0 }}>
          <div className="citems">
            {items.map((i, k) => <CartRow key={i.slug + i.key} i={i} k={k} info={by.get(i.slug)} />)}
            <div className="cart-sum num">
              <span>
                جمع اقلام: {fa(items.length)} قلم · {fa(total)} عدد
                {priced.length > 0 && <> · جمع قیمت‌دار: <b>{money(sum)}</b></>}
                {unpriced > 0 && ` · ${fa(unpriced)} قلم استعلامی`}
              </span>
              <button type="button" className="linkbtn" onClick={() => cart.clear()}>خالی کردن سبد</button>
            </div>
          </div>
          <p style={{ marginTop: 12 }}><Link className="btn btn-ghost" to="/products">افزودن کالای دیگر</Link></p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 14 }}>ارسال درخواست استعلام</h2>
            <InquiryForm ctx={{ source: 'cart', items, pricedTotal: sum }} onDone={() => { setSent(true); cart.clear(); }} />
          </div>
          <div className="card"><ContactBox msg={waMsg} inCard /></div>
        </div>
      </div>
    </div>
  );
}
