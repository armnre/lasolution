import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDebouncedCallback } from 'use-debounce';
import { toast } from 'sonner';
import { errMsg } from '../site';
import { AlarmClock, ChevronLeft, ChevronRight, Flame, Inbox, Search, Trash2, X } from 'lucide-react';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Checkbox } from '@project/components/ui/checkbox';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { bulkUpdateInquiries, deleteInquiry, listInquiries, PRIORITIES, STATUSES, type InquiryRow } from '../../lib/admin/inquiries.functions';
import { date, fa, isDue, shortDate, STATUS_STYLE } from '../fmt';
import { InquiryDetail } from './InquiryDetail';

type S = { status?: string; priority?: string; q?: string; mobile?: string; due?: boolean; sort?: 'new' | 'old' | 'followup'; page?: number };
type Go = (s: S & { view: 'list' }) => void;

export function InquiryList({ s, go }: { s: S; go: Go }) {
  const set = (p: Partial<S>) => go({ ...s, page: undefined, ...p, view: 'list' });
  const { data, isLoading } = useQuery({ queryKey: ['inquiries', 'list', s], queryFn: () => listInquiries({ data: { ...s, page: s.page ?? 0 } }), placeholderData: keepPreviousData });
  const [openId, setOpenId] = useState<string | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const setQ = useDebouncedCallback((q: string) => set({ q: q || undefined }), 350);
  const all = data ? Object.values(data.byStatus).reduce((a, b) => a + b, 0) : 0;
  const tabs = [{ k: undefined, l: 'همه', n: all }, ...STATUSES.map(k => ({ k, l: k, n: data?.byStatus[k] ?? 0 }))];
  const items = data?.items ?? [];
  const open = items.find(i => i.id === openId) ?? null;
  return (
    <div>
      <div className="-mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
        {tabs.map(t => (
          <button key={t.l} onClick={() => set({ status: t.k })}
            className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${s.status === t.k ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
            {t.l} <span className="opacity-70">{fa(t.n)}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input defaultValue={s.q} onChange={e => setQ(e.target.value)} placeholder="نام، موبایل، محصول یا یادداشت…" className="pr-9" />
        </div>
        <Select value={s.priority ?? 'all'} onValueChange={v => set({ priority: v === 'all' ? undefined : v })}>
          <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">همه اولویت‌ها</SelectItem>{PRIORITIES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={s.sort ?? 'new'} onValueChange={v => set({ sort: v === 'new' ? undefined : (v as S['sort']) })}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="new">جدیدترین</SelectItem><SelectItem value="old">قدیمی‌ترین</SelectItem><SelectItem value="followup">تاریخ پیگیری</SelectItem></SelectContent>
        </Select>
        <Button variant={s.due ? 'default' : 'outline'} size="sm" onClick={() => set({ due: s.due ? undefined : true })}><AlarmClock className="size-4" /> سررسید</Button>
        {s.mobile && <Button variant="secondary" size="sm" onClick={() => set({ mobile: undefined })}>مشتری: <span dir="ltr">{fa(s.mobile)}</span><X className="size-3" /></Button>}
      </div>
      {sel.length > 0 && <BulkBar ids={sel} clear={() => setSel([])} />}
      <div className="mt-3 overflow-hidden rounded-xl border bg-card">
        {isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : !items.length ? (
          <div className="flex flex-col items-center gap-2 p-14 text-muted-foreground"><Inbox className="size-10" /><p>درخواستی پیدا نشد</p></div>
        ) : (
          <ul className="divide-y">
            <li className="flex items-center gap-3 bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
              <Checkbox checked={sel.length === items.length} onCheckedChange={c => setSel(c ? items.map(i => i.id) : [])} aria-label="انتخاب همه" />
              {fa(data?.total ?? 0)} درخواست
            </li>
            {items.map(r => <Row key={r.id} r={r} checked={sel.includes(r.id)} onCheck={c => setSel(p => (c ? [...p, r.id] : p.filter(x => x !== r.id)))} onOpen={() => setOpenId(r.id)} />)}
          </ul>
        )}
      </div>
      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button variant="outline" size="icon" disabled={!s.page} onClick={() => go({ ...s, view: 'list', page: (s.page ?? 1) - 1 })}><ChevronRight className="size-4" /></Button>
          <span>صفحه {fa((s.page ?? 0) + 1)} از {fa(data.pages)}</span>
          <Button variant="outline" size="icon" disabled={(s.page ?? 0) + 1 >= data.pages} onClick={() => go({ ...s, view: 'list', page: (s.page ?? 0) + 1 })}><ChevronLeft className="size-4" /></Button>
        </div>
      )}
      <InquiryDetail row={open} onClose={() => setOpenId(null)} />
    </div>
  );
}

function BulkBar({ ids, clear }: { ids: string[]; clear: () => void }) {
  const qc = useQueryClient();
  const done = (msg: string) => { toast.success(msg); clear(); return qc.invalidateQueries({ queryKey: ['inquiries'] }); };
  const upd = useMutation({ mutationFn: (status: (typeof STATUSES)[number]) => bulkUpdateInquiries({ data: { ids, status } }), onSuccess: () => done('وضعیت‌ها به‌روز شد'), onError: e => toast.error(errMsg(e)) });
  const del = useMutation({ mutationFn: () => deleteInquiry({ data: { ids } }), onSuccess: () => done('حذف شد'), onError: e => toast.error(errMsg(e)) });
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
      <b>{fa(ids.length)} مورد انتخاب شد</b>
      <Select onValueChange={v => upd.mutate(v as (typeof STATUSES)[number])} disabled={upd.isPending}>
        <SelectTrigger className="h-8 w-40 bg-card"><SelectValue placeholder="تغییر وضعیت به…" /></SelectTrigger>
        <SelectContent>{STATUSES.map(x => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
      </Select>
      <AlertDialog>
        <AlertDialogTrigger asChild><Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="size-4" /> حذف</Button></AlertDialogTrigger>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader className="text-right"><AlertDialogTitle>حذف {fa(ids.length)} درخواست؟</AlertDialogTitle><AlertDialogDescription>این کار قابل بازگشت نیست.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="gap-2"><AlertDialogCancel>انصراف</AlertDialogCancel><AlertDialogAction onClick={() => del.mutate()}>حذف</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Button size="sm" variant="ghost" className="mr-auto" onClick={clear}>لغو</Button>
    </div>
  );
}

function Row({ r, checked, onCheck, onOpen }: { r: InquiryRow; checked: boolean; onCheck: (c: boolean) => void; onOpen: () => void }) {
  const due = isDue(r);
  return (
    <li className={`flex items-center gap-3 px-4 transition hover:bg-muted/50 ${checked ? 'bg-primary/5' : ''}`}>
      <Checkbox checked={checked} onCheckedChange={c => onCheck(!!c)} aria-label="انتخاب" />
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-4 py-3 text-right">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <b className="truncate">{r.customerName}</b>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${STATUS_STYLE[r.status] ?? STATUS_STYLE['بسته شد']}`}>{r.status}</span>
            {r.priority === 'فوری' && <Flame className="size-4 shrink-0 text-primary" aria-label="فوری" />}
            {r.followUpAt && <span className={`hidden shrink-0 items-center gap-1 text-[11px] sm:inline-flex ${due ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}><AlarmClock className="size-3" />{shortDate(r.followUpAt)}</span>}
          </div>
          <p className="truncate text-sm text-muted-foreground">{r.requestType} · {r.product || (r.itemCount ? `${fa(r.itemCount)} قلم از سبد` : r.source)}</p>
        </div>
        <div className="hidden shrink-0 text-left text-sm sm:block">
          <div dir="ltr">{fa(r.mobile)}</div>
          <div className="text-xs text-muted-foreground">{date(r.submittedAt)}</div>
        </div>
        <ChevronLeft className="size-4 shrink-0 text-muted-foreground" />
      </button>
    </li>
  );
}
