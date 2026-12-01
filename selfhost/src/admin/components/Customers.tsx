import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { ChevronLeft, Search, Users } from 'lucide-react';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { listCustomers } from '../../lib/admin/inquiries.functions';
import { date, fa, money } from '../fmt';

export function Customers({ onOpen }: { onOpen: (mobile: string) => void }) {
  const [q, setQ] = useState('');
  const [dq] = useDebounce(q, 300);
  const { data, isLoading } = useQuery({ queryKey: ['inquiries', 'customers', dq], queryFn: () => listCustomers({ data: { q: dq || undefined } }) });
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-lg font-bold">مشتریان</h2><p className="text-sm text-muted-foreground">بر اساس شماره موبایل؛ برای دیدن همه درخواست‌های هر مشتری کلیک کنید.</p></div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="نام یا موبایل…" className="pr-9" />
        </div>
      </div>
      <div className="mt-4 overflow-hidden rounded-xl border bg-card">
        {isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : !data?.length ? (
          <div className="flex flex-col items-center gap-2 p-14 text-muted-foreground"><Users className="size-10" /><p>مشتری‌ای پیدا نشد</p></div>
        ) : (
          <ul className="divide-y">
            {data.map(c => (
              <li key={c.mobile}>
                <button onClick={() => onOpen(c.mobile)} className="flex w-full items-center gap-4 px-4 py-3 text-right transition hover:bg-muted/50">
                  <div className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 font-bold text-primary">{c.name.trim().charAt(0) || '؟'}</div>
                  <div className="min-w-0 flex-1">
                    <b className="block truncate">{c.name || 'بدون نام'}</b>
                    <span className="text-sm text-muted-foreground" dir="ltr">{fa(c.mobile)}</span>
                  </div>
                  <div className="hidden text-left text-sm md:block">
                    <div>{fa(c.n)} درخواست{c.open ? <span className="text-primary"> · {fa(c.open)} باز</span> : null}</div>
                    <div className="text-xs text-muted-foreground">{c.quoted ? money(c.quoted) + ' · ' : ''}{date(c.last)}</div>
                  </div>
                  <span className="text-sm md:hidden">{fa(c.n)}</span>
                  <ChevronLeft className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
