import { createFileRoute, Link, notFound, useNavigate } from '@tanstack/react-router';
import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { errMsg } from '../../../admin/site';
import { ArrowRight, Ban, CheckCheck, ExternalLink, Film, ImageOff, Import, Loader2, RotateCcw, ScrollText, Trash2, X } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Checkbox } from '@project/components/ui/checkbox';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Switch } from '@project/components/ui/switch';
import { Progress } from '@project/components/ui/progress';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@project/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { controlScrapeJob, getScrapeJob, importScrapeItems, setScrapeItemsStatus, updateScrapeItem, type ScrapedProduct } from '../../../lib/admin/scraper.functions';
import { getProductFormOptions } from '../../../lib/admin/products.functions';
import { Badge, Empty, Pager } from '../../../admin/ui';
import { fa, money } from '../../../admin/fmt';
import { JOB_STATUS } from './index';

const jobQ = (id: string, status: string | undefined, page: number) =>
  queryOptions({
    queryKey: ['scrape', 'job', id, status, page],
    queryFn: () => getScrapeJob({ data: { id, status, page } }),
    placeholderData: keepPreviousData,
    refetchInterval: q => (q.state.data?.job.status === 'running' || q.state.data?.job.status === 'queued' ? 2500 : false),
  });

export const Route = createFileRoute('/admin/scraper/$id')({
  loader: async ({ context, params }) => {
    const d = await context.queryClient.ensureQueryData(jobQ(params.id, undefined, 0));
    if (!d) throw notFound();
  },
  component: Job,
});

const ITEM_STATUS: Record<string, { l: string; c: string }> = {
  pending: { l: 'منتظر بررسی', c: 'bg-sky-500/12 text-sky-700 ring-sky-600/20' },
  imported: { l: 'واردشده', c: 'bg-emerald-500/12 text-emerald-700 ring-emerald-600/20' },
  duplicate: { l: 'تکراری', c: 'bg-amber-500/12 text-amber-700 ring-amber-600/20' },
  rejected: { l: 'ردشده', c: 'bg-muted text-muted-foreground ring-border' },
  failed: { l: 'خطا', c: 'bg-destructive/10 text-destructive ring-destructive/20' },
};

function Job() {
  const { id } = Route.useParams();
  const [status, setStatus] = useState<string>();
  const [page, setPage] = useState(0);
  const [sel, setSel] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const { data } = useQuery(jobQ(id, status, page));
  const qc = useQueryClient();
  const nav = useNavigate();
  const refresh = () => qc.invalidateQueries({ queryKey: ['scrape'] });
  const control = useMutation({
    mutationFn: (action: 'cancel' | 'retry' | 'delete') => controlScrapeJob({ data: { id, action } }),
    onSuccess: (_, action) => {
      if (action === 'delete') nav({ to: '/admin/scraper' });
      refresh();
    },
    onError: e => toast.error(errMsg(e)),
  });
  const mark = useMutation({
    mutationFn: (v: { status: 'pending' | 'rejected'; remove?: boolean }) => setScrapeItemsStatus({ data: { ids: sel, ...v } }),
    onSuccess: () => {
      setSel([]);
      refresh();
    },
    onError: e => toast.error(errMsg(e)),
  });
  if (!data) return null;
  const { job, counts, items } = data;
  const st = JOB_STATUS[job.status];
  const running = job.status === 'running' || job.status === 'queued';
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const selectable = items.filter(i => i.status !== 'imported' && i.status !== 'failed');
  const open = items.find(i => i.id === openItem);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <Button asChild variant="ghost" size="icon"><Link to="/admin/scraper" aria-label="بازگشت"><ArrowRight className="size-5" /></Link></Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-extrabold" dir="ltr">{job.url}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge className={st?.c}>{running && <Loader2 className="size-3 animate-spin" />}{st?.l}</Badge>
            <span>{fa(job.processed)} از {fa(job.found)} صفحه بررسی شد</span>
            {job.error && <span className="text-destructive">{job.error}</span>}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowLog(true)}><ScrollText className="size-4" /> گزارش</Button>
          {running ? (
            <Button variant="outline" size="sm" onClick={() => control.mutate('cancel')}><Ban className="size-4" /> توقف</Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => control.mutate('retry')}><RotateCcw className="size-4" /> اجرای دوباره</Button>
          )}
          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => control.mutate('delete')}><Trash2 className="size-4" /></Button>
        </div>
      </div>
      {running && <Progress value={job.found ? (job.processed / job.found) * 100 : 5} className="h-1.5" />}

      <div className="flex flex-wrap gap-1">
        {[{ k: undefined, l: 'همه', n: all }, ...Object.entries(ITEM_STATUS).map(([k, v]) => ({ k, l: v.l, n: counts[k] ?? 0 }))].map(t => (
          <button key={t.l} onClick={() => { setStatus(t.k); setPage(0); setSel([]); }} className={`rounded-full px-4 py-1.5 text-sm transition ${status === t.k ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
            {t.l} <span className="num opacity-70">{fa(t.n)}</span>
          </button>
        ))}
      </div>

      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border bg-card/95 px-3 py-2 text-sm shadow-sm backdrop-blur">
        <Checkbox checked={sel.length > 0 && sel.length === selectable.length} onCheckedChange={c => setSel(c ? selectable.map(i => i.id) : [])} aria-label="انتخاب همه" />
        <span>{sel.length ? `${fa(sel.length)} انتخاب شده` : 'انتخاب همه'}</span>
        <Button size="sm" className="mr-auto" disabled={!sel.length} onClick={() => setImporting(true)}><Import className="size-4" /> افزودن به کاتالوگ</Button>
        <Button size="sm" variant="outline" disabled={!sel.length} onClick={() => mark.mutate({ status: 'rejected' })}><X className="size-4" /> رد</Button>
        <Button size="sm" variant="ghost" className="text-destructive" disabled={!sel.length} onClick={() => mark.mutate({ status: 'rejected', remove: true })}><Trash2 className="size-4" /> حذف</Button>
      </div>

      {!items.length ? (
        <div className="rounded-xl border bg-card">{running ? <Empty icon={Loader2} title="در حال جستجوی محصولات…" /> : <Empty title="موردی نیست" />}</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map(it => (
            <ItemCard key={it.id} it={it} checked={sel.includes(it.id)} onCheck={c => setSel(p => (c ? [...p, it.id] : p.filter(x => x !== it.id)))} onOpen={() => setOpenItem(it.id)} />
          ))}
        </div>
      )}
      <Pager page={page} pages={data.pages} onPage={p => { setPage(p); setSel([]); }} />

      {importing && <ImportDialog ids={sel} onClose={() => setImporting(false)} onDone={() => { setSel([]); refresh(); qc.invalidateQueries({ queryKey: ['products'] }); }} />}
      {open && <ItemSheet it={open} onClose={() => setOpenItem(null)} onSaved={refresh} />}
      <Sheet open={showLog} onOpenChange={setShowLog}>
        <SheetContent side="left" className="w-full sm:max-w-xl" dir="rtl">
          <SheetHeader><SheetTitle>گزارش اجرا</SheetTitle></SheetHeader>
          <pre className="mt-4 h-[85vh] overflow-auto whitespace-pre-wrap rounded-lg bg-[hsl(30_10%_10%)] p-4 text-xs leading-6 text-[hsl(40_20%_85%)]" dir="auto">{job.log || '—'}</pre>
        </SheetContent>
      </Sheet>
    </div>
  );
}

type It = NonNullable<Awaited<ReturnType<typeof getScrapeJob>>>['items'][number];

function Thumb({ d }: { d: ScrapedProduct }) {
  const m = d.media?.[0];
  if (!m) return <div className="grid size-full place-items-center text-muted-foreground"><ImageOff className="size-8" /></div>;
  if (m.kind === 'video') return <video src={m.src} poster={m.poster} muted loop playsInline autoPlay className="size-full object-contain" />;
  return <img src={m.src} alt="" loading="lazy" className="size-full object-contain" />;
}

function ItemCard({ it, checked, onCheck, onOpen }: { it: It; checked: boolean; onCheck: (c: boolean) => void; onOpen: () => void }) {
  const d = it.data;
  const st = ITEM_STATUS[it.status];
  const canSelect = it.status !== 'imported' && it.status !== 'failed';
  return (
    <div className={`group overflow-hidden rounded-xl border bg-card shadow-sm transition ${checked ? 'ring-2 ring-primary' : 'hover:shadow-md'}`}>
      <div className="relative aspect-[4/3] cursor-pointer bg-white" onClick={onOpen}>
        <Thumb d={d} />
        <div className="absolute right-2 top-2" onClick={e => e.stopPropagation()}>
          {canSelect && <Checkbox checked={checked} onCheckedChange={c => onCheck(!!c)} className="size-5 bg-white shadow" aria-label="انتخاب" />}
        </div>
        <div className="absolute left-2 top-2 flex gap-1">
          <Badge className={`${st?.c} bg-white/90`}>{st?.l}</Badge>
        </div>
        {(d.media?.length ?? 0) > 1 && <span className="absolute bottom-2 left-2 rounded bg-black/60 px-1.5 text-[11px] text-white">{fa(d.media!.length)} رسانه</span>}
        {d.media?.some(m => m.kind !== 'image') && <Film className="absolute bottom-2 right-2 size-4 text-white drop-shadow" />}
      </div>
      <button onClick={onOpen} className="block w-full p-3 text-right">
        <div className="line-clamp-2 min-h-10 text-sm font-semibold">{d.title || it.url}</div>
        <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
          <span className="num">{d.price ? money(d.price) : 'بدون قیمت'}</span>
          {d.score != null && <span title="کامل بودن اطلاعات">{fa(d.score)}٪</span>}
        </div>
        {it.error && <div className="mt-1 line-clamp-2 text-xs text-destructive">{it.error}</div>}
        {it.productSlug && <div className="mt-1 text-xs text-emerald-700" dir="ltr">→ /p/{it.productSlug}</div>}
      </button>
    </div>
  );
}

function ItemSheet({ it, onClose, onSaved }: { it: It; onClose: () => void; onSaved: () => void }) {
  const d = it.data;
  const [title, setTitle] = useState(d.title ?? '');
  const [price, setPrice] = useState(d.price ?? 0);
  const [removed, setRemoved] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: () => updateScrapeItem({ data: { id: it.id, title, price, removeMedia: removed } }),
    onSuccess: () => { toast.success('ذخیره شد'); onSaved(); onClose(); },
    onError: e => toast.error(errMsg(e)),
  });
  return (
    <Sheet open onOpenChange={o => !o && onClose()}>
      <SheetContent side="left" className="w-full overflow-y-auto sm:max-w-2xl" dir="rtl">
        <SheetHeader><SheetTitle className="text-right">بررسی محصول</SheetTitle></SheetHeader>
        <div className="mt-4 space-y-4">
          <a href={it.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary" dir="ltr"><ExternalLink className="size-3" />{it.url}</a>
          <div className="space-y-1.5"><Label>عنوان</Label><Input value={title} onChange={e => setTitle(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>قیمت (تومان)</Label><Input type="number" dir="ltr" value={price || ''} onChange={e => setPrice(Number(e.target.value) || 0)} /></div>
          {!!d.media?.length && (
            <div>
              <Label>رسانه‌ها ({fa(d.media.length - removed.length)})</Label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {d.media.map(m => (
                  <div key={m.src} className={`relative aspect-square overflow-hidden rounded-lg border bg-white ${removed.includes(m.src) ? 'opacity-30' : ''}`}>
                    {m.kind === 'video' ? <video src={m.src} poster={m.poster} muted loop autoPlay playsInline className="size-full object-contain" /> : <img src={m.src} alt="" className="size-full object-contain" />}
                    <button onClick={() => setRemoved(r => (r.includes(m.src) ? r.filter(x => x !== m.src) : [...r, m.src]))} className="absolute left-1 top-1 rounded bg-black/60 p-1 text-white" aria-label="حذف">
                      {removed.includes(m.src) ? <RotateCcw className="size-3" /> : <Trash2 className="size-3" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {d.brand && <p className="text-sm">برند در سایت مبدأ: <b>{d.brand}</b>{d.sku && <> · کد: <span dir="ltr">{d.sku}</span></>}</p>}
          {!!d.specs?.length && (
            <div>
              <Label>مشخصات ({fa(d.specs.length)})</Label>
              <table className="mt-2 w-full text-sm"><tbody className="divide-y">{d.specs.map(([k, v], i) => <tr key={i}><td className="py-1.5 text-muted-foreground">{k}</td><td className="py-1.5">{v}</td></tr>)}</tbody></table>
            </div>
          )}
          {d.description && <div><Label>توضیحات</Label><p className="mt-2 max-h-64 overflow-y-auto whitespace-pre-line rounded-lg bg-muted/30 p-3 text-sm">{d.description}</p></div>}
          <p className="text-xs text-muted-foreground">روش استخراج: {d.via?.join('، ')}</p>
          <Button onClick={() => save.mutate()} disabled={save.isPending} className="w-full">ذخیره تغییرات</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ImportDialog({ ids, onClose, onDone }: { ids: string[]; onClose: () => void; onDone: () => void }) {
  const { data: opts } = useQuery({ queryKey: ['products', 'form-options'], queryFn: () => getProductFormOptions() });
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [status, setStatus] = useState<'published' | 'draft' | 'hidden'>('draft');
  const [mechType, setMechType] = useState<string>();
  const [updateExisting, setUpdateExisting] = useState(false);
  const run = useMutation({
    mutationFn: () => importScrapeItems({ data: { ids, category, brand, status, mechType, updateExisting } }),
    onSuccess: r => {
      toast.success(`${fa(r.created)} محصول جدید${r.updated ? ` و ${fa(r.updated)} به‌روزرسانی` : ''}`);
      onDone();
      onClose();
    },
    onError: e => toast.error(errMsg(e)),
  });
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent dir="rtl">
        <DialogHeader className="text-right"><DialogTitle>افزودن {fa(ids.length)} محصول به کاتالوگ</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5"><Label>دسته</Label>
            <Select value={category || undefined} onValueChange={setCategory}><SelectTrigger><SelectValue placeholder="انتخاب دسته" /></SelectTrigger>
              <SelectContent>{opts?.cats.map(c => <SelectItem key={c.slug} value={c.slug}>{c.parent ? '— ' : ''}{c.name}</SelectItem>)}</SelectContent></Select>
          </div>
          <div className="space-y-1.5"><Label>برند</Label>
            <Select value={brand || undefined} onValueChange={setBrand}><SelectTrigger><SelectValue placeholder="انتخاب برند" /></SelectTrigger>
              <SelectContent>{opts?.brands.map(b => <SelectItem key={b.slug} value={b.name}>{b.fa || b.name}</SelectItem>)}</SelectContent></Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>وضعیت</Label>
              <Select value={status} onValueChange={v => setStatus(v as typeof status)}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="draft">پیش‌نویس (پیشنهادی)</SelectItem><SelectItem value="published">انتشار فوری</SelectItem><SelectItem value="hidden">مخفی</SelectItem></SelectContent></Select>
            </div>
            <div className="space-y-1.5"><Label>نقشه حرکت</Label>
              <Select value={mechType} onValueChange={setMechType}><SelectTrigger><SelectValue placeholder="خودکار" /></SelectTrigger>
                <SelectContent>{opts?.mechs.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent></Select>
            </div>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
            اگر قبلاً از همین آدرس وارد شده، به‌روزرسانی شود
            <Switch checked={updateExisting} onCheckedChange={setUpdateExisting} />
          </label>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>انصراف</Button>
          <Button disabled={!category || !brand || run.isPending} onClick={() => run.mutate()}>{run.isPending ? <Loader2 className="size-4 animate-spin" /> : <CheckCheck className="size-4" />} افزودن</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
