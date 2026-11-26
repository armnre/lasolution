export const fa = (n: number | string) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d]);
export const money = (n: number) => fa(Math.round(n).toLocaleString('en-US')) + ' تومان';
export const date = (iso: string) =>
  iso ? new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)) : '';
/** A plain YYYY-MM-DD day, shown in the Persian calendar. */
export const shortDate = (d: string) => (d ? new Intl.DateTimeFormat('fa-IR', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(d + 'T00:00:00Z')) : '');
export const todayTehran = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date());
export const isDue = (r: { followUpAt: string; status: string }) => !!r.followUpAt && r.followUpAt <= todayTehran() && r.status !== 'بسته شد';
export const STATUS_STYLE: Record<string, string> = {
  'جدید': 'bg-primary/10 text-primary',
  'در حال پیگیری': 'bg-amber-500/15 text-amber-700',
  'پاسخ داده شد': 'bg-emerald-500/15 text-emerald-700',
  'بسته شد': 'bg-muted text-muted-foreground',
};
