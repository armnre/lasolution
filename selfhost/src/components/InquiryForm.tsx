import { Link } from '@tanstack/react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { submitInquiry } from '../lib/inquiry.functions';
import { getProductOptions } from '../lib/catalog.functions';
import type { CartItem } from '../lib/cart';
import { fa, PHONE_FA, toEn, waLink } from '../lib/util';

type Kind = 'price' | 'consult' | 'visit';
const TYPES: [Kind, string][] = [
  ['price', 'استعلام قیمت'],
  ['consult', 'مشاوره'],
  ['visit', 'بازدید'],
];

export type InquiryCtx = {
  type?: Kind;
  product?: string;
  msg?: string;
  items?: CartItem[];
  pricedTotal?: number;
  source: 'contact' | 'product' | 'cart';
};

const itemLine = (i: CartItem) => `${i.model}${i.opts ? ' — ' + i.opts : ''} · ${fa(i.qty)} عدد`;

export function InquiryForm({ ctx, onDone }: { ctx: InquiryCtx; onDone?: () => void }) {
  const [type, setType] = useState<Kind>(ctx.type ?? 'price');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [product, setProduct] = useState(ctx.product ?? '');
  const [msg, setMsg] = useState(ctx.msg ?? '');
  const [web, setWeb] = useState('');
  const [errs, setErrs] = useState<{ name?: string; phone?: string }>({});
  const options = useQuery({
    queryKey: ['products', 'options'],
    queryFn: () => getProductOptions(),
    enabled: !ctx.items,
    staleTime: Infinity,
  });
  const send = useMutation({
    mutationFn: (data: Parameters<typeof submitInquiry>[0]['data']) => submitInquiry({ data }),
    onSuccess: () => onDone?.(),
  });

  const ph = toEn(phone).replace(/[\s-]/g, '');
  const lines = (ctx.items ?? []).map(itemLine);
  const typeLabel = TYPES.find(t => t[0] === type)![1];
  const productModel = options.data?.find(o => o.slug === product)?.model ?? product;
  const waMsg = [`سلام، درخواست ${typeLabel} از سایت LAsolution`, `نام: ${name.trim()}`, `موبایل: ${ph}`]
    .concat(product ? [`محصول: ${productModel}`] : [])
    .concat(lines.length ? ['کالاها:', ...lines.map(l => '• ' + l)] : [])
    .concat(msg.trim() ? [`توضیحات: ${msg.trim()}`] : [])
    .join('\n');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errs = {};
    if (name.trim().length < 2) next.name = 'نام را وارد کنید.';
    if (!/^09\d{9}$/.test(ph)) next.phone = 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود؛ مثلاً ۰۹۱۲۳۴۵۶۷۸۹.';
    setErrs(next);
    if (next.name || next.phone) {
      document.getElementById(next.name ? 'inqName' : 'inqPhone')?.focus();
      return;
    }
    send.mutate({
      name: name.trim(),
      phone: ph,
      type,
      source: ctx.source,
      product: product ? productModel : undefined,
      items: lines.length ? lines : undefined,
      pricedTotal: ctx.pricedTotal,
      message: msg.trim() || undefined,
      website: web,
    });
  };

  if (send.isSuccess) {
    return (
      <div className="done" role="status">
        <b>درخواست شما{lines.length ? ` برای ${fa(lines.length)} قلم کالا` : ''} ثبت شد.</b>
        <p className="muted">
          کارشناس برای اعلام قیمت و موجودی با شماره <span className="num" dir="ltr">{fa(ph)}</span> تماس می‌گیرد.
        </p>
        <p className="muted">
          برای پیگیری فوری: <span className="num" dir="ltr">{PHONE_FA}</span> (تماس و واتساپ)
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <a className="btn btn-wa sm" href={waLink(waMsg)} target="_blank" rel="noopener">
            ارسال همین درخواست در واتساپ
          </a>
          <Link className="btn btn-ghost sm" to="/products">
            ادامه مشاهده محصولات
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form className="form" noValidate onSubmit={submit}>
      <div className="ftabs" role="tablist" aria-label="نوع درخواست">
        {TYPES.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={k === type} onClick={() => setType(k)}>
            {l}
          </button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="inqName">نام و نام خانوادگی</label>
        <input id="inqName" autoComplete="name" value={name} onChange={e => setName(e.target.value)} aria-invalid={errs.name ? true : undefined} />
        <span className="err">{errs.name}</span>
      </div>
      <div className="field">
        <label htmlFor="inqPhone">شماره موبایل</label>
        <input
          id="inqPhone"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="۰۹۱۲۳۴۵۶۷۸۹"
          dir="ltr"
          style={{ textAlign: 'right' }}
          value={phone}
          onChange={e => setPhone(e.target.value)}
          aria-invalid={errs.phone ? true : undefined}
        />
        <span className="err">{errs.phone}</span>
      </div>
      {ctx.items ? (
        <div className="field">
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>کالاهای سبد ({fa(ctx.items.length)} قلم)</span>
          <ul className="inq-items">
            {lines.map((l, i) => (
              <li key={i} className="num">
                {l}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="field">
          <label htmlFor="inqProduct">محصول</label>
          <select id="inqProduct" value={product} onChange={e => setProduct(e.target.value)}>
            <option value="">انتخاب نشده</option>
            {(options.data ?? (ctx.product ? [{ slug: ctx.product, model: ctx.product }] : [])).map(o => (
              <option key={o.slug} value={o.slug}>
                {o.model}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="field">
        <label htmlFor="inqMsg">توضیحات</label>
        <textarea id="inqMsg" value={msg} onChange={e => setMsg(e.target.value)} />
      </div>
      <div className="hp" aria-hidden="true">
        <label htmlFor="inqWeb">وب‌سایت</label>
        <input id="inqWeb" tabIndex={-1} autoComplete="off" value={web} onChange={e => setWeb(e.target.value)} />
      </div>
      {send.isError && <p className="err">{send.error.message}</p>}
      <button className="btn btn-primary" type="submit" disabled={send.isPending}>
        {send.isPending ? 'در حال ثبت…' : 'ثبت درخواست'}
      </button>
      <p className="src">درخواست شما ثبت و به کارشناس فروش اعلام می‌شود؛ پاسخ از طریق تماس تلفنی یا واتساپ است.</p>
    </form>
  );
}
