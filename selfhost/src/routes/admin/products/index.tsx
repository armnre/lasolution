import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';
import { useDebouncedCallback } from 'use-debounce';
import { toast } from 'sonner';
import { Boxes, Copy, Download, ExternalLink, ImagePlay, MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Checkbox } from '@project/components/ui/checkbox';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@project/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { bulkProducts, duplicateProduct, getProductFormOptions, listAdminProducts } from '../../../lib/admin/products.functions';
import { MechStatic } from '../../../components/Mech';
import { Badge, Empty, PageHeader, Pager, PRODUCT_STATUS } from '../../../admin/ui';
import { fa, money } from '../../../admin/fmt';
import { siteUrl, errMsg } from '../../../admin/site';

const searchSchema = z.object({
  q: z.string().optional(),
  category: z.string().optional(),
  brand: z.string().optional(),
  status: z.enum(['published', 'draft', 'hidden']).optional(),
  stock: z.enum(['in', 'out', 'noprice']).optional(),
  sort: z.enum(['updated', 'name', 'price', 'order']).optional(),
  page: z.number().int().min(0).optional(),
});
type S = z.infer<typeof searchSchema>;

export const optionsQ = queryOptions({ queryKey: ['products', 'form-options'], queryFn: () => getProductFormOptions(), staleTime: 60_000 });
const listQ = (s: S) =>
  queryOptions({ queryKey: ['products', 'list', s], queryFn: () => listAdminProducts({ data: { ...s, page: s.page ?? 0, size: 30 } }), placeholderData: keepPreviousData });

export const Route = createFileRoute('/admin/products/')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => Promise.all([context.queryClient.ensureQueryData(listQ(deps)), context.queryClient.ensureQueryData(optionsQ)]),
  component: Products,
});

function Products() {
  const s = Route.useSearch();
  const nav = useNavigate({ from: '/admin/products/' });
  const set = (p: Partial<S>) => nav({ search: { ...s, page: undefined, ...p } });
  const { data, isFetching } = useQuery(listQ(s));
  const { data: opts } = useQuery(optionsQ);
  const [sel, setSel] = useState<string[]>([]);
  const setQ = useDebouncedCallback((q: string) => set({ q: q || undefined }), 350);
  const items = data?.items ?? [];
  const all = data ? Object.values(data.byStatus).reduce((a, b) => a + b, 0) : 0;
  const tabs = [{ k: undefined, l: 'همه', n: all }, ...(['published', 'draft', 'hidden'] as const).map(k => ({ k, l: PRODUCT_STATUS[k].l, n: data?.byStatus[k] ?? 0 }))];

  return (
    <div>
      <PageHeader
        title="محصولات"
        desc="کاتالوگ کامل سایت: ویرایش، قیمت، موجودی، رسانه و انتشار"
        actions={
          <>
            <Button asChild variant="outline"><a href="/api/admin/export.csv?kind=products" download><Download className="size-4" /> خروجی</a></Button>
            <Button asChild><Link to="/admin/products/$id" params={{ id: 'new' }}><Plus className="size-4" /> محصول جدید</Link></Button>
          </>
        }
      />
      <div className="flex gap-1 overflow-x-auto">
        {tabs.map(t => (
          <button key={t.l} onClick={() => set({ status: t.k })} className={`shrink-0 rounded-full px-4 py-1.5 text-sm transition ${s.status === t.k ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
            {t.l} <span className="num opacity-70">{fa(t.n)}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input defaultValue={s.q} onChange={e => setQ(e.target.value)} placeholder="نام، مدل، کد یا نامک…" className="pr-9" />
        </div>
        <Select value={s.category ?? 'all'} onValueChange={v => set({ category: v === 'all' ? undefined : v })}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه دسته‌ها</SelectItem>
            {opts?.cats.map(c => <SelectItem key={c.slug} value={c.slug}>{c.parent ? '— ' : ''}{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={s.brand ?? 'all'} onValueChange={v => set({ brand: v === 'all' ? undefined : v })}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه برندها</SelectItem>
            {opts?.brands.map(b => <SelectItem key={b.slug} value={b.name}>{b.fa || b.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={s.stock ?? 'all'} onValueChange={v => set({ stock: v === 'all' ? undefined : (v as S['stock']) })}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه موجودی‌ها</SelectItem>
            <SelectItem value="in">موجود</SelectItem>
            <SelectItem value="out">ناموجود</SelectItem>
            <SelectItem value="noprice">بدون قیمت</SelectItem>
          </SelectContent>
        </Select>
        <Select value={s.sort ?? 'updated'} onValueChange={v => set({ sort: v === 'updated' ? undefined : (v as S['sort']) })}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="updated">آخرین ویرایش</SelectItem>
            <SelectItem value="order">ترتیب نمایش</SelectItem>
            <SelectItem value="name">نام</SelectItem>
            <SelectItem value="price">گران‌ترین</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {sel.length > 0 && <BulkBar ids={sel} clear={() => setSel([])} cats={opts?.cats ?? []} />}
      <div className={`mt-3 overflow-hidden rounded-xl border bg-card shadow-sm transition-opacity ${isFetching ? 'opacity-70' : ''}`}>
        {!data ? (
          <div className="space-y-2 p-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
        ) : !items.length ? (
          <Empty icon={Boxes} title="محصولی پیدا نشد">
            <Button asChild size="sm" className="mt-2"><Link to="/admin/products/$id" params={{ id: 'new' }}>افزودن محصول</Link></Button>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="w-10 px-4 py-2.5"><Checkbox checked={sel.length === items.length} onCheckedChange={c => setSel(c ? items.map(i => i.id) : [])} aria-label="انتخاب همه" /></th>
                  <th className="px-2 py-2.5 text-right font-medium">محصول <span className="num">({fa(data.total)})</span></th>
                  <th className="hidden px-2 py-2.5 text-right font-medium md:table-cell">دسته / برند</th>
                  <th className="px-2 py-2.5 text-right font-medium">قیمت</th>
                  <th className="px-2 py-2.5 text-right font-medium">وضعیت</th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map(r => (
                  <Row key={r.id} r={r} checked={sel.includes(r.id)} onCheck={c => setSel(p => (c ? [...p, r.id] : p.filter(x => x !== r.id)))} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {data && <Pager page={s.page ?? 0} pages={data.pages} onPage={page => nav({ search: { ...s, page } })} />}
    </div>
  );
}

type Item = Awaited<ReturnType<typeof listAdminProducts>>['items'][number];

function Row({ r, checked, onCheck }: { r: Item; checked: boolean; onCheck: (c: boolean) => void }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const dup = useMutation({
    mutationFn: () => duplicateProduct({ data: { id: r.id } }),
    onSuccess: res => {
      toast.success('کپی ساخته شد');
      qc.invalidateQueries({ queryKey: ['products'] });
      nav({ to: '/admin/products/$id', params: { id: res.id } });
    },
    onError: e => toast.error(errMsg(e)),
  });
  const del = useMutation({
    mutationFn: () => bulkProducts({ data: { ids: [r.id], action: 'delete' } }),
    onSuccess: () => {
      toast.success('حذف شد');
      return qc.invalidateQueries({ queryKey: ['products'] });
    },
    onError: e => toast.error(errMsg(e)),
  });
  const st = PRODUCT_STATUS[r.status];
  return (
    <tr className={`transition hover:bg-muted/40 ${checked ? 'bg-primary/5' : ''}`}>
      <td className="px-4"><Checkbox checked={checked} onCheckedChange={c => onCheck(!!c)} aria-label="انتخاب" /></td>
      <td className="px-2 py-2">
        <Link to="/admin/products/$id" params={{ id: r.id }} className="flex items-center gap-3">
          <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border bg-[#F7F3EE] [&_svg]:size-full">
            {r.thumb ? <img src={r.thumb} alt="" loading="lazy" className="size-full object-cover" /> : <MechStatic mech={r.mech} />}
            {r.mediaCount > 0 && (
              <span className="absolute bottom-0.5 left-0.5 inline-flex items-center gap-0.5 rounded bg-black/60 px-1 text-[10px] text-white">
                <ImagePlay className="size-2.5" />{fa(r.mediaCount)}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <div className="line-clamp-1 font-semibold">{r.name}</div>
            <div className="text-xs text-muted-foreground" dir="ltr">{r.model}{r.code ? ` · ${r.code}` : ''}</div>
          </div>
        </Link>
      </td>
      <td className="hidden px-2 md:table-cell">
        <div className="text-sm">{r.catName}</div>
        <div className="text-xs text-muted-foreground">{r.brand}</div>
      </td>
      <td className="px-2 whitespace-nowrap">
        {r.price ? <span className="num">{money(r.price)}</span> : <span className="text-xs text-muted-foreground">استعلامی</span>}
        {r.outOfStock && <div className="text-[11px] text-destructive">ناموجود</div>}
      </td>
      <td className="px-2"><Badge className={st?.c}>{st?.l ?? r.status}</Badge></td>
      <td className="px-2">
        <DropdownMenu dir="rtl">
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="عملیات"><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => nav({ to: '/admin/products/$id', params: { id: r.id } })}><Pencil className="size-4" /> ویرایش</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => dup.mutate()}><Copy className="size-4" /> کپی</DropdownMenuItem>
            {r.status === 'published' && (
              <DropdownMenuItem onSelect={() => window.open(`${siteUrl()}/p/${r.slug}`, '_blank')}><ExternalLink className="size-4" /> مشاهده در سایت</DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive" onSelect={() => setConfirm(true)}><Trash2 className="size-4" /> حذف</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <AlertDialog open={confirm} onOpenChange={setConfirm}>
          <AlertDialogContent dir="rtl">
            <AlertDialogHeader className="text-right"><AlertDialogTitle>حذف «{r.name}»؟</AlertDialogTitle><AlertDialogDescription>محصول از سایت و پنل حذف می‌شود و قابل بازگشت نیست. برای پنهان کردن موقت، وضعیت را «مخفی» کنید.</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter className="gap-2"><AlertDialogCancel>انصراف</AlertDialogCancel><AlertDialogAction onClick={() => del.mutate()}>حذف</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </td>
    </tr>
  );
}

function BulkBar({ ids, clear, cats }: { ids: string[]; clear: () => void; cats: { slug: string; name: string; parent: string }[] }) {
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const run = useMutation({
    mutationFn: (v: { action: Parameters<typeof bulkProducts>[0]['data']['action']; category?: string }) => bulkProducts({ data: { ids, ...v } }),
    onSuccess: () => {
      toast.success('انجام شد');
      clear();
      return qc.invalidateQueries({ queryKey: ['products'] });
    },
    onError: e => toast.error(errMsg(e)),
  });
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
      <b>{fa(ids.length)} محصول</b>
      <Button size="sm" variant="outline" className="bg-card" onClick={() => run.mutate({ action: 'published' })}>انتشار</Button>
      <Button size="sm" variant="outline" className="bg-card" onClick={() => run.mutate({ action: 'draft' })}>پیش‌نویس</Button>
      <Button size="sm" variant="outline" className="bg-card" onClick={() => run.mutate({ action: 'hidden' })}>مخفی</Button>
      <Button size="sm" variant="outline" className="bg-card" onClick={() => run.mutate({ action: 'instock' })}>موجود</Button>
      <Button size="sm" variant="outline" className="bg-card" onClick={() => run.mutate({ action: 'outofstock' })}>ناموجود</Button>
      <Select onValueChange={v => run.mutate({ action: 'move', category: v })}>
        <SelectTrigger className="h-8 w-44 bg-card"><SelectValue placeholder="انتقال به دسته…" /></SelectTrigger>
        <SelectContent>{cats.map(c => <SelectItem key={c.slug} value={c.slug}>{c.parent ? '— ' : ''}{c.name}</SelectItem>)}</SelectContent>
      </Select>
      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirm(true)}><Trash2 className="size-4" /> حذف</Button>
      <Button size="sm" variant="ghost" className="mr-auto" onClick={clear}>لغو</Button>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader className="text-right"><AlertDialogTitle>حذف {fa(ids.length)} محصول؟</AlertDialogTitle><AlertDialogDescription>این کار قابل بازگشت نیست.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="gap-2"><AlertDialogCancel>انصراف</AlertDialogCancel><AlertDialogAction onClick={() => run.mutate({ action: 'delete' })}>حذف</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
