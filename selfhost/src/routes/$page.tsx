import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { Crumbs, HomeCrumb } from '../components/Shared';

type Page = { title: string; lead: string; body?: string[]; faq?: [string, string][]; cta?: boolean };

const INFO: Record<string, Page> = {
  about: {
    title: 'درباره LAsolution',
    lead: 'LAsolution (ال‌ای سولوشن) — Luxury Architecture Solution — عرضه‌کننده یراق‌آلات و متریال معماری لوکس برای کابینت، کمد و فضای داخلی است.',
    body: [
      'تمرکز ما خرید فنی و دقیق است: برای هر محصول، مشخصات از سایت یا کاتالوگ رسمی سازنده آمده و منبعش کنار محصول ذکر شده است تا طراح، کابینت‌ساز و کارفرما بدون حدس انتخاب کنند.',
      'محصولات Blum، فانتونی و برندهای مکمل را با راهنمای انتخاب و نصب معرفی می‌کنیم و قیمت روز، موجودی و شرایط خرید پروژه‌ای را از طریق استعلام اعلام می‌کنیم.',
    ],
  },
  blog: {
    title: 'بلاگ تخصصی',
    lead: 'مقاله‌های راهنمای انتخاب و نصب یراق‌آلات، با لینک به محصولات مرتبط، به‌زودی در این بخش منتشر می‌شود.',
    body: ['تا آن زمان، راهنمای انتخاب و نکات نگهداری هر محصول در تب «انتخاب و نصب» صفحه همان محصول در دسترس است.'],
  },
  faq: {
    title: 'سوالات متداول',
    lead: 'پرسش‌های پرتکرار درباره استعلام، خرید و نصب.',
    faq: [
      ['قیمت‌های سایت به‌روز است؟', 'قیمت نمایش‌داده‌شده آخرین قیمت نهایی‌شده است و تاریخ به‌روزرسانی کنار آن آمده است. قیمت روز و موجودی پس از ثبت استعلام توسط کارشناس اعلام می‌شود.'],
      ['سبد استعلام چیست؟', 'کالاهای مورد نیاز پروژه را با گزینه‌ها و تعدادشان به سبد استعلام اضافه کنید و همه را با یک درخواست بفرستید تا قیمت و موجودی یک‌جا اعلام شود.'],
      ['خرید عمده و پروژه‌ای دارید؟', 'بله. فهرست اقلام پروژه را از صفحه تماس یا سبد استعلام بفرستید تا شرایط خرید عمده اعلام شود.'],
      ['مشخصات فنی از کجا آمده است؟', 'از سایت یا کاتالوگ رسمی سازنده؛ لینک منبع در پایین اطلاعات هر محصول آمده است.'],
    ],
  },
  delivery: {
    title: 'ارسال و تحویل',
    lead: 'زمان و روش ارسال بسته به موجودی کالا و مقصد، هنگام اعلام قیمت توسط کارشناس هماهنگ می‌شود.',
    body: ['برای سفارش‌های پروژه‌ای، تحویل مرحله‌ای متناسب با زمان‌بندی اجرای پروژه قابل هماهنگی است.'],
  },
  warranty: {
    title: 'گارانتی',
    lead: 'محصولات طبق شرایط ضمانت سازنده عرضه می‌شوند؛ جزئیات ضمانت هر کالا هنگام استعلام اعلام می‌شود.',
    body: ['نصب صحیح طبق راهنمای سازنده و رعایت ظرفیت بار اعلام‌شده، شرط استفاده از ضمانت است.'],
  },
  samples: {
    title: 'نمونه کالا',
    lead: 'برای پروژه‌ها می‌توانید پیش از سفارش اصلی، نمونه کالا درخواست کنید.',
    body: ['درخواست نمونه را از فرم تماس با نوع «مشاوره» ثبت کنید و نام محصول و کاربرد را بنویسید.'],
    cta: true,
  },
  consulting: {
    title: 'مشاوره انتخاب',
    lead: 'برای انتخاب لولا، ریل یا درب بالارو مناسب پروژه، درخواست مشاوره ثبت کنید.',
    body: ['ابعاد کابینت، ضخامت و وزن درب و نوع کاربرد را در توضیحات بنویسید تا کارشناس دقیق‌تر راهنمایی کند.'],
    cta: true,
  },
};

export const Route = createFileRoute('/$page')({
  loader: ({ params }) => {
    const page = INFO[params.page];
    if (!page) throw notFound();
    return { title: page.title };
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? ''} | LAsolution` }] }),
  component: InfoPage,
});

function InfoPage() {
  const { page } = Route.useParams();
  const p = INFO[page];
  return (
    <div className="wrap">
      <Crumbs items={[HomeCrumb, { label: p.title }]} />
      <div className="info-page">
        <h1>{p.title}</h1>
        <p className="muted">{p.lead}</p>
        {p.body?.map((t, i) => <p key={i}>{t}</p>)}
        {p.faq && (
          <div className="faq">
            {p.faq.map(([q, a]) => (
              <details key={q}><summary>{q}</summary><p>{a}</p></details>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link className="btn btn-ghost" to="/products">مشاهده محصولات</Link>
          {p.cta && <Link className="btn btn-primary" to="/contact">ثبت درخواست مشاوره</Link>}
        </div>
      </div>
    </div>
  );
}
