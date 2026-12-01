import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { AlarmClock, CalendarCheck, Flame, Percent, Wallet } from 'lucide-react';
import { Skeleton } from '@project/components/ui/skeleton';
import { getInquiryStats, listInquiries, STATUSES } from '../../lib/admin/inquiries.functions';
import { fa, money, STATUS_STYLE } from '../fmt';

type Go = (s: { view?: 'list'; status?: string; priority?: string; due?: boolean }) => void;
const dayLabel = (d: string) => new Intl.DateTimeFormat('fa-IR', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(d));

export function Stats({ onGo }: { onGo: Go }) {
  const { data } = useQuery({ queryKey: ['inquiries', 'stats'], queryFn: () => getInquiryStats() });
  const { data: counts } = useQuery({ queryKey: ['inquiries', 'counts'], queryFn: () => listInquiries({ data: { page: 0 } }) });
  if (!data) return <div className="grid gap-3"><Skeleton className="h-24 w-full rounded-xl" /><Skeleton className="h-64 w-full rounded-xl" /></div>;
  const k = data.kpi;
  const rate = k.all ? Math.round((k.answered / k.all) * 100) : 0;
  const maxSrc = Math.max(1, ...data.sources.map(s => s.n));
  const kpis = [
    { l: 'امروز', v: fa(k.today), i: CalendarCheck, on: () => onGo({ view: 'list' }) },
    { l: 'پیگیری سررسید', v: fa(k.due), i: AlarmClock, on: () => onGo({ view: 'list', due: true }), hot: k.due > 0 },
    { l: 'فوری و باز', v: fa(k.urgent), i: Flame, on: () => onGo({ view: 'list', priority: 'فوری' }), hot: k.urgent > 0 },
    { l: 'نرخ پاسخ', v: fa(rate) + '٪', i: Percent },
    { l: 'جمع قیمت اعلام‌شده', v: money(k.quoted), i: Wallet },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {kpis.map(x => (
          <button key={x.l} disabled={!x.on} onClick={x.on} className={`rounded-xl border bg-card p-4 text-right transition enabled:hover:border-primary/40 enabled:hover:shadow-sm ${x.hot ? 'border-primary/40' : ''} ${x.l.startsWith('جمع') ? 'col-span-2 md:col-span-1' : ''}`}>
            <x.i className={`size-4 ${x.hot ? 'text-primary' : 'text-muted-foreground'}`} />
            <div className="mt-2 truncate text-2xl font-black">{x.v}</div>
            <div className="text-xs text-muted-foreground">{x.l}</div>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {STATUSES.map(s => (
          <button key={s} onClick={() => onGo({ view: 'list', status: s })} className="rounded-xl border bg-card p-4 text-right transition hover:border-primary/40">
            <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[s]}`}>{s}</span>
            <div className="mt-3 text-3xl font-black">{counts ? fa(counts.byStatus[s] ?? 0) : '…'}</div>
          </button>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="rounded-xl border bg-card p-4 lg:col-span-2">
          <div className="flex items-baseline justify-between"><h3 className="font-bold">درخواست‌های ۳۰ روز اخیر</h3><span className="text-2xl font-black text-primary">{fa(data.last30)}</span></div>
          <div className="mt-3 h-48" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.days}>
                <XAxis dataKey="d" tickFormatter={dayLabel} tick={{ fontSize: 10 }} interval={6} axisLine={false} tickLine={false} reversed />
                <Tooltip cursor={{ fill: 'hsl(var(--muted))' }} labelFormatter={l => dayLabel(String(l))} formatter={v => [fa(Number(v)), 'درخواست']} />
                <Bar dataKey="n" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-3 font-bold">منبع درخواست</h3>
            {data.sources.map(s => (
              <div key={s.s} className="mb-2 text-sm">
                <div className="flex justify-between"><span>{s.s}</span><b>{fa(s.n)}</b></div>
                <div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(s.n / maxSrc) * 100}%` }} /></div>
              </div>
            ))}
            {!data.sources.length && <p className="text-sm text-muted-foreground">هنوز داده‌ای نیست</p>}
          </div>
          <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-2 font-bold">پرتقاضاترین محصولات</h3>
            <ol className="space-y-1 text-sm">{data.top.map(t => <li key={t.p} className="flex justify-between gap-2"><span className="truncate">{t.p}</span><b>{fa(t.n)}</b></li>)}</ol>
            {!data.top.length && <p className="text-sm text-muted-foreground">هنوز داده‌ای نیست</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
