import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { fa } from './fmt';

export function PageHeader({ title, desc, actions }: { title: string; desc?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-3 text-sm">
      <Button variant="outline" size="icon" disabled={page <= 0} onClick={() => onPage(page - 1)} aria-label="صفحه قبل">
        <ChevronRight className="size-4" />
      </Button>
      <span>
        صفحه {fa(page + 1)} از {fa(pages)}
      </span>
      <Button variant="outline" size="icon" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)} aria-label="صفحه بعد">
        <ChevronLeft className="size-4" />
      </Button>
    </div>
  );
}

export function Empty({ icon: Icon = Inbox, title, children }: { icon?: typeof Inbox; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 p-14 text-center text-muted-foreground">
      <Icon className="size-10 opacity-60" />
      <p className="font-medium text-foreground">{title}</p>
      {children}
    </div>
  );
}

export const PRODUCT_STATUS: Record<string, { l: string; c: string }> = {
  published: { l: 'منتشرشده', c: 'bg-emerald-500/12 text-emerald-700 ring-emerald-600/20' },
  draft: { l: 'پیش‌نویس', c: 'bg-amber-500/12 text-amber-700 ring-amber-600/20' },
  hidden: { l: 'مخفی', c: 'bg-muted text-muted-foreground ring-border' },
};

export function Badge({ className, children }: { className?: string; children: ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${className ?? ''}`}>{children}</span>;
}

export function Kpi({ label, value, icon: Icon, hint, tone, onClick }: { label: string; value: ReactNode; icon: typeof Inbox; hint?: ReactNode; tone?: 'hot' | 'ok'; onClick?: () => void }) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      onClick={onClick}
      className={`group rounded-xl border bg-card p-4 text-right shadow-sm transition ${onClick ? 'hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md' : ''}`}
    >
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        {label}
        <span className={`grid size-8 place-items-center rounded-lg ${tone === 'hot' ? 'bg-destructive/10 text-destructive' : tone === 'ok' ? 'bg-emerald-500/10 text-emerald-700' : 'bg-accent text-accent-foreground'}`}>
          <Icon className="size-4" />
        </span>
      </div>
      <div className="num mt-2 text-2xl font-bold">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </Comp>
  );
}

export function Card({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border bg-card shadow-sm ${className ?? ''}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <h2 className="text-sm font-bold">{title}</h2>
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

export const ACTION_LABEL: Record<string, string> = {
  login: 'ورود به پنل',
  login_failed: 'ورود ناموفق',
  logout: 'خروج',
  password_changed: 'تغییر رمز',
  product_created: 'افزودن محصول',
  product_updated: 'ویرایش محصول',
  product_duplicated: 'کپی محصول',
  product_bulk_published: 'انتشار گروهی',
  product_bulk_draft: 'پیش‌نویس گروهی',
  product_bulk_hidden: 'مخفی‌سازی گروهی',
  product_bulk_delete: 'حذف گروهی محصولات',
  product_bulk_move: 'انتقال گروهی',
  product_bulk_instock: 'موجود کردن گروهی',
  product_bulk_outofstock: 'ناموجود کردن گروهی',
  category_created: 'افزودن دسته',
  category_updated: 'ویرایش دسته',
  category_deleted: 'حذف دسته',
  brand_created: 'افزودن برند',
  brand_updated: 'ویرایش برند',
  brand_deleted: 'حذف برند',
  inquiry_updated: 'به‌روزرسانی درخواست',
  inquiry_bulk_status: 'تغییر وضعیت گروهی درخواست‌ها',
  inquiry_deleted: 'حذف درخواست',
  scrape_queued: 'شروع اسکرپ',
  scrape_cancel: 'توقف اسکرپ',
  scrape_retry: 'تکرار اسکرپ',
  scrape_delete: 'حذف کار اسکرپ',
  scrape_imported: 'ورود محصولات اسکرپ‌شده',
  media_uploaded: 'آپلود رسانه',
};
