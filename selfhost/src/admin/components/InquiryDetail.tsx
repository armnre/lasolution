import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errMsg } from '../site';
import { format } from 'date-fns';
import { Copy, Flame, MessageCircle, Phone, Trash2 } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@project/components/ui/sheet';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { DatePicker } from '@project/components/ui/date-picker';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { deleteInquiry, listInquiries, PRIORITIES, STATUSES, updateInquiry, type InquiryRow } from '../../lib/admin/inquiries.functions';
import { date, fa, money, STATUS_STYLE } from '../fmt';

type Patch = { status?: (typeof STATUSES)[number]; priority?: (typeof PRIORITIES)[number]; adminNotes?: string; followUpAt?: string; quotedAmount?: number | null };

export function InquiryDetail({ row, onClose }: { row: InquiryRow | null; onClose: () => void }) {
  return (
    <Sheet open={!!row} onOpenChange={o => !o && onClose()}>
      <SheetContent side="left" dir="rtl" className="w-full overflow-y-auto sm:max-w-lg">
        {row && <Body key={row.id} row={row} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  );
}

function Body({ row, onClose }: { row: InquiryRow; onClose: () => void }) {
  const qc = useQueryClient();
  const [notes, setNotes] = useState(row.adminNotes);
  const [quote, setQuote] = useState(row.quotedAmount ? String(row.quotedAmount) : '');
  const save = useMutation({
    mutationFn: (v: Patch) => updateInquiry({ data: { id: row.id, ...v } }),
    onSuccess: () => { toast.success('ذخیره شد'); return qc.invalidateQueries({ queryKey: ['inquiries'] }); },
    onError: e => toast.error(errMsg(e)),
  });
  const del = useMutation({
    mutationFn: () => deleteInquiry({ data: { ids: [row.id] } }),
    onSuccess: () => { toast.success('حذف شد'); onClose(); return qc.invalidateQueries({ queryKey: ['inquiries'] }); },
    onError: e => toast.error(errMsg(e)),
  });
  const pending = save.isPending ? save.variables : undefined;
  const status = pending?.status ?? row.status;
  const priority = pending?.priority ?? row.priority;
  const follow = pending?.followUpAt ?? row.followUpAt;
  const intl = '98' + row.mobile.replace(/^0/, '');
  const quoteNum = quote ? Number(quote.replace(/[^\d]/g, '')) : null;
  return (
    <div className="flex flex-col gap-5 text-right">
      <SheetHeader className="text-right">
        <SheetTitle className="text-xl">{row.customerName}</SheetTitle>
        <p className="text-sm text-muted-foreground">{row.requestType} · {row.source} · {date(row.submittedAt)}</p>
      </SheetHeader>
      <div className="flex gap-2">
        <Button asChild className="flex-1"><a href={`tel:${row.mobile}`}><Phone className="size-4" /> <span dir="ltr">{fa(row.mobile)}</span></a></Button>
        <Button asChild variant="outline" className="flex-1"><a href={`https://wa.me/${intl}`} target="_blank" rel="noopener"><MessageCircle className="size-4" /> واتساپ</a></Button>
        <Button variant="outline" size="icon" aria-label="کپی شماره" onClick={() => navigator.clipboard.writeText(row.mobile).then(() => toast.success('شماره کپی شد'))}><Copy className="size-4" /></Button>
      </div>
      <Field label="وضعیت">
        <div className="flex flex-wrap gap-2">
          {STATUSES.map(s => <Pill key={s} on={status === s} onClick={() => save.mutate({ status: s })}>{s}</Pill>)}
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="اولویت">
          <div className="flex gap-2">{PRIORITIES.map(p => <Pill key={p} on={priority === p} onClick={() => save.mutate({ priority: p })}>{p === 'فوری' && <Flame className="size-3.5" />}{p}</Pill>)}</div>
        </Field>
        <Field label="تاریخ پیگیری بعدی">
          <DatePicker value={follow ? new Date(follow + 'T12:00:00') : undefined} onChange={d => save.mutate({ followUpAt: d ? format(d, 'yyyy-MM-dd') : '' })} />
        </Field>
      </div>
      <Field label="قیمت اعلام‌شده به مشتری (تومان)">
        <div className="flex gap-2">
          <Input inputMode="numeric" dir="ltr" value={quote} onChange={e => setQuote(e.target.value.replace(/[^\d]/g, ''))} placeholder="مثلاً 12500000" />
          <Button size="sm" className="h-10" disabled={quoteNum === (row.quotedAmount || null) || save.isPending} onClick={() => save.mutate({ quotedAmount: quoteNum })}>ثبت</Button>
        </div>
        {quoteNum ? <p className="mt-1 text-xs text-muted-foreground">{money(quoteNum)}</p> : null}
      </Field>
      {row.product && <Field label="محصول">{row.product}</Field>}
      {row.items && (
        <Field label={`اقلام سبد (${fa(row.itemCount)})`}>
          <ul className="space-y-1">{row.items.split('\n').map((it, i) => <li key={i} className="rounded-md bg-muted px-3 py-2 text-sm">{it}</li>)}</ul>
          {row.pricedTotal > 0 && <p className="mt-2 text-sm">جمع قیمت‌دار: <b>{money(row.pricedTotal)}</b></p>}
        </Field>
      )}
      {row.message && <Field label="پیام مشتری"><p className="whitespace-pre-wrap text-sm leading-7">{row.message}</p></Field>}
      <Field label="یادداشت داخلی">
        <Textarea rows={4} value={notes} onChange={e => setNotes(e.target.value)} placeholder="نتیجه تماس، قیمت اعلام‌شده، …" />
        <Button className="mt-2" size="sm" disabled={notes === row.adminNotes || save.isPending} onClick={() => save.mutate({ adminNotes: notes })}>ذخیره یادداشت</Button>
      </Field>
      <History row={row} />
      <AlertDialog>
        <AlertDialogTrigger asChild><Button variant="ghost" className="self-start text-destructive"><Trash2 className="size-4" /> حذف درخواست</Button></AlertDialogTrigger>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader className="text-right"><AlertDialogTitle>حذف این درخواست؟</AlertDialogTitle><AlertDialogDescription>این کار قابل بازگشت نیست.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="gap-2"><AlertDialogCancel>انصراف</AlertDialogCancel><AlertDialogAction onClick={() => del.mutate()}>حذف</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function History({ row }: { row: InquiryRow }) {
  const { data } = useQuery({ queryKey: ['inquiries', 'list', { mobile: row.mobile }], queryFn: () => listInquiries({ data: { mobile: row.mobile, page: 0 } }) });
  const others = (data?.items ?? []).filter(i => i.id !== row.id);
  if (!others.length) return null;
  return (
    <Field label={`سابقه این مشتری (${fa(others.length)})`}>
      <ul className="space-y-1">
        {others.slice(0, 8).map(o => (
          <li key={o.id} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
            <span className="truncate">{o.product || o.requestType}</span>
            <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground"><span className={`rounded-full px-2 py-0.5 ${STATUS_STYLE[o.status]}`}>{o.status}</span>{date(o.submittedAt)}</span>
          </li>
        ))}
      </ul>
    </Field>
  );
}

const Pill = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" onClick={onClick} className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm transition ${on ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>{children}</button>
);
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <section><h4 className="mb-2 text-xs font-semibold text-muted-foreground">{label}</h4>{children}</section>
);
