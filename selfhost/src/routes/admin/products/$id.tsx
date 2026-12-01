import { createFileRoute, Link, notFound, useBlocker, useNavigate } from '@tanstack/react-router';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { ArrowRight, ExternalLink, Loader2, Save } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Label } from '@project/components/ui/label';
import { Switch } from '@project/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { getAdminProduct, saveProduct, type ProductInput } from '../../../lib/admin/products.functions';
import { MechStatic } from '../../../components/Mech';
import { ListEditor, PairEditor } from '../../../admin/product/Editors';
import { MediaManager } from '../../../admin/product/MediaManager';
import { Badge, PRODUCT_STATUS } from '../../../admin/ui';
import { fa, money } from '../../../admin/fmt';
import { siteUrl, errMsg } from '../../../admin/site';
import { optionsQ } from './index';
import type { Product } from '../../../lib/types';

const productQ = (id: string) => queryOptions({ queryKey: ['products', 'detail', id], queryFn: () => getAdminProduct({ data: { id } }), staleTime: 0 });

export const Route = createFileRoute('/admin/products/$id')({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(optionsQ);
    if (params.id === 'new') return;
    const p = await context.queryClient.ensureQueryData(productQ(params.id));
    if (!p) throw notFound();
  },
  notFoundComponent: () => <div className="p-10 text-center">این محصول پیدا نشد. <Link to="/admin/products" className="text-primary">بازگشت</Link></div>,
  component: EditorPage,
});

function EditorPage() {
  const { id } = Route.useParams();
  return <Editor key={id} />;
}

type Status = 'published' | 'draft' | 'hidden';

function blank(): ProductInput {
  return {
    slug: '', name: '', model: '', category: '', brand: '', metaTitle: '', short: '', intro: '', use: '', guide: '', gaps: '',
    features: [], specs: [], faq: [], price: 0, priceMax: undefined, priceDate: '', code: '', outOfStock: false, source: '', sourceLabel: '', mechType: '', media: [],
  };
}

function fromProduct(p: Product): ProductInput {
  return {
    slug: p.slug, name: p.name ?? '', model: p.model ?? '', category: p.category, brand: p.brand, metaTitle: p.metaTitle ?? '', short: p.short ?? '',
    intro: p.intro ?? '', use: p.use ?? '', guide: p.guide ?? '', gaps: p.gaps ?? '', features: p.features ?? [], specs: p.specs ?? [], faq: p.faq ?? [],
    price: p.price ?? 0, priceMax: p.priceMax, priceDate: p.priceDate ?? '', code: p.code ?? '', outOfStock: Boolean(p.outOfStock),
    source: p.source ?? '', sourceLabel: p.sourceLabel ?? '', mechType: p.mech?.type ?? '', media: p.media ?? [],
  };
}

function Editor() {
  const { id } = Route.useParams();
  const isNew = id === 'new';
  const { data: opts } = useQuery(optionsQ);
  const { data: loaded } = useQuery({ ...productQ(id), enabled: !isNew });
  const initial = useMemo(() => (loaded ? fromProduct(loaded.product) : blank()), [loaded]);
  const [f, setF] = useState<ProductInput>(initial);
  const [status, setStatus] = useState<Status>((loaded?.status as Status) ?? 'draft');
  const [dirty, setDirty] = useState(false);
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => {
    setF(p => ({ ...p, [k]: v }));
    setDirty(true);
  };
  const qc = useQueryClient();
  const nav = useNavigate();
  useBlocker({ shouldBlockFn: () => dirty && !window.confirm('تغییرات ذخیره نشده‌اند. خارج می‌شوید؟'), enableBeforeUnload: () => dirty });

  const save = useMutation({
    mutationFn: () => saveProduct({ data: { id: isNew ? undefined : id, status, product: { ...f, priceMax: f.priceMax || undefined } } }),
    onSuccess: res => {
      setDirty(false);
      toast.success(isNew ? 'محصول ساخته شد' : 'ذخیره شد');
      setF(p => ({ ...p, slug: res.slug }));
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['overview'] });
      if (isNew) setTimeout(() => nav({ to: '/admin/products/$id', params: { id: res.id }, replace: true }), 0);
    },
    onError: e => toast.error(errMsg(e)),
  });

  const mech = useMemo(() => {
    if (loaded && loaded.product.mech?.type === f.mechType) return loaded.product.mech;
    return (f.mechType && opts?.samples[f.mechType]) || (opts?.mechs[0] ? opts.samples[opts.mechs[0]] : undefined);
  }, [f.mechType, loaded, opts]);
  const st = PRODUCT_STATUS[status];

  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        save.mutate();
      }}
      className="pb-24"
    >
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Button asChild variant="ghost" size="icon"><Link to="/admin/products" aria-label="بازگشت"><ArrowRight className="size-5" /></Link></Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-extrabold">{isNew ? 'محصول جدید' : f.name || 'ویرایش محصول'}</h1>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Badge className={st.c}>{st.l}</Badge>
            {!isNew && loaded && <span dir="ltr">/p/{f.slug}</span>}
            {dirty && <span className="text-amber-700">● ذخیره‌نشده</span>}
          </div>
        </div>
        {!isNew && status === 'published' && (
          <Button asChild variant="outline" size="sm"><a href={`${siteUrl()}/p/${f.slug}`} target="_blank" rel="noopener"><ExternalLink className="size-4" /> مشاهده</a></Button>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Tabs defaultValue="main" dir="rtl">
          <TabsList className="mb-4 flex h-auto flex-wrap justify-start">
            <TabsTrigger value="main">اطلاعات اصلی</TabsTrigger>
            <TabsTrigger value="media">رسانه و گیف <span className="num mr-1 text-xs opacity-60">{fa(f.media.length)}</span></TabsTrigger>
            <TabsTrigger value="content">توضیحات</TabsTrigger>
            <TabsTrigger value="specs">مشخصات فنی <span className="num mr-1 text-xs opacity-60">{fa(f.specs.length)}</span></TabsTrigger>
            <TabsTrigger value="faq">پرسش‌ها</TabsTrigger>
            <TabsTrigger value="seo">سئو و منبع</TabsTrigger>
          </TabsList>

          <TabsContent value="main" className="space-y-4 rounded-xl border bg-card p-5">
            <Field label="نام کامل محصول" required>
              <Input value={f.name} onChange={e => set('name', e.target.value)} placeholder="لولا گازور آرام‌بند Blum مدل CLIP top BLUMOTION" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="مدل / نام خانواده">
                <Input value={f.model} onChange={e => set('model', e.target.value)} dir="auto" />
              </Field>
              <Field label="کد کالا">
                <Input value={f.code ?? ''} onChange={e => set('code', e.target.value)} dir="ltr" />
              </Field>
              <Field label="دسته" required>
                <Select value={f.category || undefined} onValueChange={v => set('category', v)}>
                  <SelectTrigger><SelectValue placeholder="انتخاب دسته" /></SelectTrigger>
                  <SelectContent>{opts?.cats.map(c => <SelectItem key={c.slug} value={c.slug}>{c.parent ? '— ' : ''}{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="برند" required>
                <Select value={f.brand || undefined} onValueChange={v => set('brand', v)}>
                  <SelectTrigger><SelectValue placeholder="انتخاب برند" /></SelectTrigger>
                  <SelectContent>{opts?.brands.map(b => <SelectItem key={b.slug} value={b.name}>{b.fa ? `${b.fa} (${b.name})` : b.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="توضیح کوتاه" hint="در کارت محصول و نتایج جستجو نمایش داده می‌شود (حدود ۲۰۰ کاراکتر)">
              <Textarea rows={3} value={f.short} onChange={e => set('short', e.target.value)} />
            </Field>
            <Field label="ویژگی‌های کلیدی">
              <ListEditor value={f.features} onChange={v => set('features', v)} placeholder="مثلاً: آرام‌بند داخل کاسه لولا" add="افزودن" />
            </Field>
          </TabsContent>

          <TabsContent value="media" className="rounded-xl border bg-card p-5">
            <MediaManager value={f.media} onChange={v => set('media', v)} alt={f.name} />
          </TabsContent>

          <TabsContent value="content" className="space-y-4 rounded-xl border bg-card p-5">
            <Field label="معرفی"><Textarea rows={6} value={f.intro} onChange={e => set('intro', e.target.value)} /></Field>
            <Field label="کاربرد"><Textarea rows={4} value={f.use} onChange={e => set('use', e.target.value)} /></Field>
            <Field label="راهنمای انتخاب و نصب"><Textarea rows={6} value={f.guide} onChange={e => set('guide', e.target.value)} /></Field>
            <Field label="نکات / محدودیت‌ها"><Textarea rows={3} value={f.gaps} onChange={e => set('gaps', e.target.value)} /></Field>
          </TabsContent>

          <TabsContent value="specs" className="rounded-xl border bg-card p-5">
            <PairEditor value={f.specs} onChange={v => set('specs', v)} k="مشخصه (مثلاً زاویه بازشو)" v="مقدار (مثلاً ۱۱۰ درجه)" />
          </TabsContent>

          <TabsContent value="faq" className="rounded-xl border bg-card p-5">
            <PairEditor value={f.faq} onChange={v => set('faq', v)} k="پرسش" v="پاسخ" long />
          </TabsContent>

          <TabsContent value="seo" className="space-y-4 rounded-xl border bg-card p-5">
            <Field label="نامک (آدرس صفحه)" hint="خالی بماند تا از مدل ساخته شود. فقط حروف کوچک انگلیسی، عدد و خط تیره.">
              <Input value={f.slug} onChange={e => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} dir="ltr" placeholder="clip-top-blumotion" />
            </Field>
            <Field label="عنوان صفحه (Meta title)" hint={`${fa(f.metaTitle.length)} کاراکتر — پیشنهاد: کمتر از ۶۵`}>
              <Input value={f.metaTitle} onChange={e => set('metaTitle', e.target.value)} placeholder={`${f.name || 'نام محصول'} | LAsolution`} />
            </Field>
            <div className="rounded-lg border bg-muted/30 p-3">
              <div className="text-xs text-muted-foreground">پیش‌نمایش گوگل</div>
              <div className="mt-1 truncate text-[17px] text-[#1a0dab]">{f.metaTitle || `${f.name} | LAsolution`}</div>
              <div className="truncate text-xs text-emerald-700" dir="ltr">lasolution.ir › p › {f.slug || '…'}</div>
              <div className="line-clamp-2 text-sm text-muted-foreground">{f.short}</div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="آدرس منبع رسمی"><Input value={f.source} onChange={e => set('source', e.target.value)} dir="ltr" /></Field>
              <Field label="عنوان منبع"><Input value={f.sourceLabel ?? ''} onChange={e => set('sourceLabel', e.target.value)} /></Field>
            </div>
          </TabsContent>
        </Tabs>

        <aside className="space-y-4">
          <Panel title="انتشار">
            <Select value={status} onValueChange={v => { setStatus(v as Status); setDirty(true); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="published">منتشرشده — در سایت نمایش داده می‌شود</SelectItem>
                <SelectItem value="draft">پیش‌نویس</SelectItem>
                <SelectItem value="hidden">مخفی</SelectItem>
              </SelectContent>
            </Select>
            {loaded && <p className="text-xs text-muted-foreground">آخرین ذخیره: {new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(loaded.updatedAt))}</p>}
          </Panel>
          <Panel title="قیمت و موجودی">
            <Field label="قیمت (تومان)" hint={f.price ? money(f.price) : 'صفر = استعلامی'}>
              <Input type="number" min={0} dir="ltr" value={f.price || ''} onChange={e => set('price', Number(e.target.value) || 0)} />
            </Field>
            <Field label="حداکثر قیمت (برای بازه قیمت)">
              <Input type="number" min={0} dir="ltr" value={f.priceMax || ''} onChange={e => set('priceMax', Number(e.target.value) || undefined)} />
            </Field>
            <Field label="تاریخ قیمت"><Input value={f.priceDate ?? ''} onChange={e => set('priceDate', e.target.value)} placeholder="۱۰ آذر ۱۴۰۵" /></Field>
            <label className="flex items-center justify-between rounded-lg border p-3 text-sm">
              ناموجود
              <Switch checked={f.outOfStock} onCheckedChange={v => set('outOfStock', v)} />
            </label>
          </Panel>
          <Panel title="نقشه حرکت (انیمیشن خطی)">
            <div className="grid aspect-[4/3] place-items-center overflow-hidden rounded-lg border bg-[#F7F3EE] [&_svg]:size-full">
              {mech && <MechStatic mech={mech} />}
            </div>
            <Select value={f.mechType || undefined} onValueChange={v => set('mechType', v)}>
              <SelectTrigger><SelectValue placeholder="خودکار بر اساس دسته" /></SelectTrigger>
              <SelectContent>{opts?.mechs.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">این طرح متحرک در گالری محصول، کنار عکس‌ها و گیف‌ها نمایش داده می‌شود.</p>
          </Panel>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 backdrop-blur lg:mr-64">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <span className="text-sm text-muted-foreground">{dirty ? 'تغییرات ذخیره نشده‌اند' : 'همه تغییرات ذخیره شده‌اند'}</span>
          <Button type="submit" className="mr-auto min-w-32" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} ذخیره
          </Button>
        </div>
      </div>
    </form>
  );
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
      <h3 className="text-sm font-bold">{title}</h3>
      {children}
    </div>
  );
}
