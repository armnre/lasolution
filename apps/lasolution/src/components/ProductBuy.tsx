import { Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import type { Opt, Product } from '../lib/types';
import { cart, useCart } from '../lib/cart';
import { fa, money, toEn } from '../lib/util';
import type { Sel } from './ProductGallery';
import { useInquiryModal } from './InquiryModal';
import { ContactBox } from './Shared';

const isRange = (p: Product) => Boolean(p.priceMax && p.priceMax > p.price);
const selVar = (p: Product, sel: Sel) => (p.vars?.length ? p.vars.find(v => Object.keys(v.attrs).every(k => sel.vsel[k] === v.attrs[k])) ?? null : null);
export const unitPrice = (p: Product, sel: Sel) => {
  const v = selVar(p, sel);
  return v ? v.price : isRange(p) ? 0 : p.price;
};

export function currentOpts(p: Product, sel: Sel) {
  if (p.vopts?.length) {
    return { key: p.vopts.map(o => sel.vsel[o.name]).join('|'), text: p.vopts.map(o => `${o.name} ${sel.vsel[o.name]}`).join('، ') };
  }
  const o = p.options;
  if (!o) return { key: '', text: '' };
  const parts: string[] = [];
  const key: (string | number)[] = [];
  if (o.angle) { parts.push(fa(sel.angle) + '°'); key.push(sel.angle); }
  if (o.type) { parts.push(o.type.find(x => x.v === sel.type)?.l ?? ''); key.push(sel.type); }
  if (o.color) { parts.push(o.color.find(x => x.v === sel.color)?.l ?? ''); key.push(sel.color); }
  return { key: key.join('|'), text: parts.join('، '), angle: sel.angle, color: sel.color };
}

function Seg({ name, opts, cur, onPick }: { name: string; opts: Opt[]; cur: string | number; onPick: (v: string) => void }) {
  return (
    <div className="seg">
      {opts.map(o => (
        <span key={String(o.v)} style={{ display: 'contents' }}>
          <input type="radio" name={name} id={`${name}-${o.v}`} value={String(o.v)} checked={String(cur) === String(o.v)} onChange={() => onPick(String(o.v))} />
          <label htmlFor={`${name}-${o.v}`}>
            {o.sw && <span className="sw" style={{ background: o.sw }} />}
            {o.l}
          </label>
        </span>
      ))}
    </div>
  );
}

export function ProductOptions({ p, sel, setSel }: { p: Product; sel: Sel; setSel: (s: Sel) => void }) {
  const opt = p.options;
  return (
    <>
      {opt?.angle && <fieldset className="opt"><legend>زاویه بازشو</legend><Seg name="angle" opts={opt.angle} cur={sel.angle} onPick={v => setSel({ ...sel, angle: +v })} /></fieldset>}
      {opt?.type && <fieldset className="opt"><legend>نوع قرارگیری درب</legend><Seg name="type" opts={opt.type} cur={sel.type} onPick={v => setSel({ ...sel, type: v })} /></fieldset>}
      {opt?.color && <fieldset className="opt"><legend>رنگ</legend><Seg name="color" opts={opt.color} cur={sel.color} onPick={v => setSel({ ...sel, color: v })} /></fieldset>}
      {(p.vopts || []).map((o, oi) => (
        <fieldset key={o.name} className="opt vopt">
          <legend>{o.name}</legend>
          <Seg name={`vo${oi}`} opts={o.values.map(v => ({ v, l: v }))} cur={sel.vsel[o.name]} onPick={v => setSel({ ...sel, vsel: { ...sel.vsel, [o.name]: v } })} />
        </fieldset>
      ))}
      {opt?.angle ? (
        <p className="note">
          {sel.angle === 110
            ? 'مدل ۱۱۰ درجه لولای استاندارد است و برای درب‌های تا ۲۴ میلی‌متر، بسته به کاربرد، مناسب است.'
            : 'مدل ۱۰۷ درجه بازوی خم‌دار دارد؛ برای کاربرد دوبل و درب‌های ۱۵ میلی‌متر به بالا.'}
          {sel.type === 'inset' ? ' برای درب توکار، لولای نیم‌روکار با پایه ۹ میلی‌متری به کار می‌رود.' : ''} پایه لولا جداگانه انتخاب می‌شود.
        </p>
      ) : p.variants && p.variants !== '—' ? (
        <p className="note"><b>انواع قابل سفارش:</b> {p.variants}</p>
      ) : null}
    </>
  );
}

export function BuyBox({ p, sel, qty, setQty }: { p: Product; sel: Sel; qty: number; setQty: (n: number) => void }) {
  const openInquiry = useInquiryModal();
  const items = useCart();
  const inCart = items.filter(i => i.slug === p.slug).reduce((a, i) => a + i.qty, 0);
  const has = p.price > 0;
  const u = unitPrice(p, sel);
  const o = currentOpts(p, sel);
  const opt = p.options;
  let summary: string;
  if (p.vopts?.length) summary = `انتخاب شما: ${p.vopts.map(x => sel.vsel[x.name]).join(' · ')} · ${fa(qty)} عدد` + (u ? ` · جمع: ${money(u * qty)}` : '');
  else if (opt?.angle) summary = `انتخاب شما: ${fa(sel.angle)}° · ${opt.type?.find(x => x.v === sel.type)?.l} · ${opt.color?.find(x => x.v === sel.color)?.l} · ${fa(qty)} عدد`;
  else summary = (opt?.color ? `رنگ: ${opt.color.find(x => x.v === sel.color)?.l} · ` : '') + `تعداد: ${fa(qty)} عدد`;
  if (!p.vopts?.length && has) summary += ` · جمع: ${money(p.price * qty)}`;
  const priceNow = p.vopts?.length ? (u ? money(u) : selVar(p, sel) ? 'استعلام قیمت این گزینه' : 'استعلام قیمت روز') : has ? money(p.price) : 'استعلام قیمت روز';

  const add = () => {
    cart.add({ slug: p.slug, model: p.model, key: o.key, opts: o.text, angle: o.angle, color: o.color, qty, unit: u });
    toast(`${p.model} به سبد استعلام اضافه شد`);
  };
  return (
    <div className="buy">
      <div className="row">
        <div>
          <div className="muted" style={{ fontSize: 13 }}>{has ? 'آخرین قیمت نهایی‌شده (هر عدد)' : 'قیمت'}</div>
          <div className="price-big num">{priceNow}</div>
          {isRange(p) && <div className="muted num" style={{ fontSize: 12.5 }}>بازه قیمت گزینه‌ها: {money(p.price)} تا {money(p.priceMax!)}</div>}
          {has && p.priceDate && <div className="muted num" style={{ fontSize: 12 }}>به‌روزرسانی: {p.priceDate}</div>}
        </div>
        <div className="qty" aria-label="تعداد">
          <button type="button" aria-label="کم کردن" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
          <input
            inputMode="numeric"
            aria-label="تعداد"
            className="num"
            value={fa(qty)}
            onChange={e => {
              const n = parseInt(toEn(e.target.value), 10);
              setQty(n > 0 ? Math.min(n, 9999) : 1);
            }}
          />
          <button type="button" aria-label="افزودن" onClick={() => setQty(Math.min(9999, qty + 1))}>+</button>
        </div>
      </div>
      <div className="row"><span className="muted" style={{ fontSize: 13 }}>{summary}</span></div>
      <div className="btns">
        <button className="btn btn-primary" type="button" onClick={add}>{has ? 'افزودن به سبد خرید و استعلام' : 'افزودن به سبد استعلام'}</button>
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => openInquiry({ source: 'product', product: p.slug, msg: `${p.model} — ${o.text ? o.text + ' — ' : ''}تعداد ${fa(qty)} عدد` })}
        >
          {has ? 'استعلام موجودی و ارسال' : 'استعلام قیمت همین کالا'}
        </button>
      </div>
      {inCart > 0 && (
        <p className="src">
          {fa(inCart)} عدد از این کالا در <Link to="/cart">سبد استعلام</Link> است.
        </p>
      )}
      <ContactBox msg={`سلام، درباره ${p.model} (${p.brand}) سؤال داشتم.`} />
    </div>
  );
}
