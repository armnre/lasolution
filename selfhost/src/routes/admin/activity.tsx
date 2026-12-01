import { createFileRoute } from '@tanstack/react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { Activity as Icon, Search } from 'lucide-react';
import { Input } from '@project/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { listActivity } from '../../lib/admin/system.functions';
import { ACTION_LABEL, Empty, PageHeader, Pager } from '../../admin/ui';
import { date, fa } from '../../admin/fmt';

export const Route = createFileRoute('/admin/activity')({ component: ActivityPage });

const ENTITIES = { product: 'محصولات', inquiry: 'درخواست‌ها', category: 'دسته‌ها', brand: 'برندها', scrape: 'اسکرپ', media: 'رسانه', auth: 'ورود و امنیت' } as const;

function ActivityPage() {
  const [page, setPage] = useState(0);
  const [entity, setEntity] = useState<string>();
  const [q, setQ] = useState<string>();
  const setQd = useDebouncedCallback((v: string) => { setQ(v || undefined); setPage(0); }, 350);
  const { data } = useQuery({ queryKey: ['activity', page, entity, q], queryFn: () => listActivity({ data: { page, entity, q } }), placeholderData: keepPreviousData });
  return (
    <div>
      <PageHeader title="گزارش فعالیت" desc="همه تغییرات پنل، ورودها و تلاش‌های ناموفق — با آی‌پی و زمان" />
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input onChange={e => setQd(e.target.value)} placeholder="جستجو در عملیات، شناسه یا آی‌پی…" className="pr-9" />
        </div>
        <Select value={entity ?? 'all'} onValueChange={v => { setEntity(v === 'all' ? undefined : v); setPage(0); }}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">همه بخش‌ها</SelectItem>{Object.entries(ENTITIES).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        {!data?.items.length ? (
          <Empty icon={Icon} title="فعالیتی ثبت نشده" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr><th className="px-4 py-2.5 text-right font-medium">زمان</th><th className="px-2 text-right font-medium">عملیات</th><th className="px-2 text-right font-medium">جزئیات</th><th className="px-2 text-right font-medium">کاربر / آی‌پی</th></tr>
              </thead>
              <tbody className="divide-y">
                {data.items.map(a => (
                  <tr key={a.id} className={a.action === 'login_failed' ? 'bg-destructive/5' : ''}>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted-foreground">{date(a.at)}</td>
                    <td className="px-2 font-medium">{ACTION_LABEL[a.action] ?? a.action}</td>
                    <td className="max-w-md px-2 text-xs text-muted-foreground">
                      <span className="line-clamp-2" dir="auto">{a.entityId && `#${a.entityId.slice(0, 40)} `}{summarize(a.detail)}</span>
                    </td>
                    <td className="whitespace-nowrap px-2 text-xs"><div>{a.actor}</div><div className="text-muted-foreground" dir="ltr">{a.ip}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {data && <><Pager page={page} pages={data.pages} onPage={setPage} /><p className="mt-2 text-center text-xs text-muted-foreground">{fa(data.total)} رویداد</p></>}
    </div>
  );
}

function summarize(d: Record<string, string>) {
  return Object.entries(d ?? {})
    .filter(([, v]) => v !== '')
    .map(([k, v]) => `${k}: ${v.slice(0, 80)}`)
    .join(' · ');
}
