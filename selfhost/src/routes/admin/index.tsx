import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlarmClock, Boxes, CalendarCheck, EyeOff, FileWarning, Flame, ImagePlay, Plus, Radar, Sparkles } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { getOverview } from '../../lib/admin/system.functions';
import { getInquiryStats } from '../../lib/admin/inquiries.functions';
import { ACTION_LABEL, Card, Kpi, PageHeader } from '../../admin/ui';
import { date, fa, money, shortDate, STATUS_STYLE } from '../../admin/fmt';

const overviewQ = queryOptions({ queryKey: ['overview'], queryFn: () => getOverview(), refetchInterval: 60_000 });
const statsQ = queryOptions({ queryKey: ['inquiries', 'stats'], queryFn: () => getInquiryStats() });

export const Route = createFileRoute('/admin/')({
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(overviewQ), context.queryClient.ensureQueryData(statsQ)]),
  pendingComponent: () => <Skeleton className="h-96 w-full" />,
  component: Dashboard,
});

function Dashboard() {
  const { data: o } = useQuery(overviewQ);
  const { data: s } = useQuery(statsQ);
  const nav = useNavigate();
  if (!o || !s) return null;
  const p = o.products;
  return (
    <div className="space-y-6">
      <PageHeader
        title="داشبورد"
        desc="نمای کلی فروش، کاتالوگ و کارهای پیش رو"
        actions={
          <>
            <Button asChild variant="outline"><Link to="/admin/scraper"><Radar className="size-4" /> اسکرپ محصول</Link></Button>
            <Button asChild><Link to="/admin/products/$id" params={{ id: 'new' }}><Plus className="size-4" /> محصول جدید</Link></Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="درخواست‌های امروز" value={fa(s.kpi.today)} icon={CalendarCheck} hint={`${fa(s.last30)} در ۳۰ روز`} onClick={() => nav({ to: '/admin/inquiries' })} />
        <Kpi label="پیگیری سررسید" value={fa(s.kpi.due)} icon={AlarmClock} tone={s.kpi.due ? 'hot' : undefined} onClick={() => nav({ to: '/admin/inquiries', search: { due: true } })} />
        <Kpi label="فوری و باز" value={fa(s.kpi.urgent)} icon={Flame} tone={s.kpi.urgent ? 'hot' : undefined} onClick={() => nav({ to: '/admin/inquiries', search: { priority: 'فوری' } })} />
        <Kpi label="جمع قیمت‌های اعلام‌شده" value={<span className="text-lg">{money(s.kpi.quoted)}</span>} icon={Sparkles} hint={`نرخ پاسخ ${fa(s.kpi.all ? Math.round((s.kpi.answered / s.kpi.all) * 100) : 0)}٪`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="روند درخواست‌ها — ۳۰ روز اخیر" className="lg:col-span-2">
          <div className="h-64 p-3" dir="ltr">
            <ResponsiveContainer>
              <AreaChart data={s.days} margin={{ left: -20, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="d" tickFormatter={shortDate} tick={{ fontSize: 11 }} interval={4} stroke="hsl(var(--muted-foreground))" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip labelFormatter={v => shortDate(String(v))} formatter={v => [fa(Number(v)), 'درخواست']} contentStyle={{ borderRadius: 10, fontFamily: 'inherit', direction: 'rtl' }} />
                <Area type="monotone" dataKey="n" stroke="hsl(var(--chart-1))" strokeWidth={2.5} fill="url(#g1)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="کاتالوگ" actions={<Link to="/admin/products" className="text-xs text-primary">مدیریت</Link>}>
          <div className="grid grid-cols-2 gap-px bg-border">
            {[
              { l: 'منتشرشده', v: p.published, i: Boxes, to: { status: 'published' as const } },
              { l: 'پیش‌نویس', v: p.draft, i: FileWarning, to: { status: 'draft' as const } },
              { l: 'مخفی', v: p.hidden, i: EyeOff, to: { status: 'hidden' as const } },
              { l: 'بدون قیمت', v: p.noprice, i: Sparkles, to: { stock: 'noprice' as const } },
              { l: 'ناموجود', v: p.out, i: FileWarning, to: { stock: 'out' as const } },
              { l: 'دارای گیف/عکس', v: p.with_media, i: ImagePlay, to: {} },
            ].map(x => (
              <button key={x.l} onClick={() => nav({ to: '/admin/products', search: x.to })} className="bg-card p-4 text-right transition hover:bg-muted/50">
                <x.i className="mb-2 size-4 text-muted-foreground" />
                <div className="num text-xl font-bold">{fa(x.v)}</div>
                <div className="text-xs text-muted-foreground">{x.l}</div>
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between px-4 py-3 text-xs text-muted-foreground">
            <span>{fa(p.new7)} محصول در ۷ روز اخیر</span>
            <span>اسکرپ: {fa(o.scrape.active)} در جریان · {fa(o.scrape.pending)} منتظر بررسی</span>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="آخرین درخواست‌ها" actions={<Link to="/admin/inquiries" className="text-xs text-primary">همه</Link>}>
          <ul className="divide-y">
            {o.inquiries.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">هنوز درخواستی ثبت نشده</li>}
            {o.inquiries.map(r => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <b className="truncate text-sm">{r.name}</b>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${STATUS_STYLE[r.status] ?? ''}`}>{r.status}</span>
                    {r.priority === 'فوری' && <Flame className="size-3.5 text-primary" />}
                  </div>
                  <div className="text-xs text-muted-foreground">{r.type} · <span dir="ltr">{fa(r.mobile)}</span></div>
                </div>
                <span className="text-xs text-muted-foreground">{date(r.at)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="فعالیت‌های اخیر" actions={<Link to="/admin/activity" className="text-xs text-primary">گزارش کامل</Link>}>
          <ul className="divide-y">
            {o.activity.map(a => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span>{ACTION_LABEL[a.action] ?? a.action} {a.entityId && <span className="text-xs text-muted-foreground">#{fa(a.entityId.slice(0, 24))}</span>}</span>
                <span className="text-xs text-muted-foreground">{date(a.at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
