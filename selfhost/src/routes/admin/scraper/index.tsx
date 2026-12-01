import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { errMsg } from '../../../admin/site';
import { Globe, Loader2, Radar, Settings2, Sparkles } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Switch } from '@project/components/ui/switch';
import { Progress } from '@project/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@project/components/ui/collapsible';
import { createScrapeJobs, listScrapeJobs } from '../../../lib/admin/scraper.functions';
import { Badge, Card, Empty, PageHeader, Pager } from '../../../admin/ui';
import { date, fa } from '../../../admin/fmt';

const jobsQ = (page: number) =>
  queryOptions({
    queryKey: ['scrape', 'jobs', page],
    queryFn: () => listScrapeJobs({ data: { page } }),
    refetchInterval: q => (q.state.data?.items.some(j => j.status === 'queued' || j.status === 'running') ? 2500 : 15000),
  });

export const Route = createFileRoute('/admin/scraper/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(jobsQ(0)),
  component: Scraper,
});

export const JOB_STATUS: Record<string, { l: string; c: string }> = {
  queued: { l: 'در صف', c: 'bg-muted text-muted-foreground ring-border' },
  running: { l: 'در حال اجرا', c: 'bg-sky-500/12 text-sky-700 ring-sky-600/20' },
  done: { l: 'پایان‌یافته', c: 'bg-emerald-500/12 text-emerald-700 ring-emerald-600/20' },
  failed: { l: 'خطا', c: 'bg-destructive/10 text-destructive ring-destructive/20' },
  cancelled: { l: 'متوقف', c: 'bg-amber-500/12 text-amber-700 ring-amber-600/20' },
};
const MODES = { auto: 'تشخیص خودکار', single: 'یک محصول', listing: 'صفحه فهرست / دسته', sitemap: 'نقشه سایت (XML)' } as const;

function Scraper() {
  const [page, setPage] = useState(0);
  const { data } = useQuery(jobsQ(page));
  return (
    <div className="space-y-6">
      <PageHeader title="اسکرپر محصولات" desc="آدرس هر سایتی را بدهید؛ محصولات با عکس، گیف، قیمت و مشخصات استخراج می‌شوند و بعد از بررسی شما وارد کاتالوگ می‌شوند." />
      <NewJob />
      <Card title="کارهای اسکرپ">
        {!data?.items.length ? (
          <Empty icon={Radar} title="هنوز اسکرپی انجام نشده" />
        ) : (
          <ul className="divide-y">
            {data.items.map(j => {
              const st = JOB_STATUS[j.status];
              const pct = j.found ? Math.round((j.processed / j.found) * 100) : j.status === 'done' ? 100 : 0;
              return (
                <li key={j.id}>
                  <Link to="/admin/scraper/$id" params={{ id: j.id }} className="flex flex-wrap items-center gap-3 px-4 py-3 transition hover:bg-muted/40">
                    <Globe className="size-5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium" dir="ltr">{j.url}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <Badge className={st?.c}>{j.status === 'running' && <Loader2 className="size-3 animate-spin" />}{st?.l}</Badge>
                        <span>{MODES[j.mode as keyof typeof MODES]}</span>
                        <span>{date(j.createdAt)}</span>
                        {j.error && <span className="text-destructive">{j.error.slice(0, 80)}</span>}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-xs">
                      <Stat n={j.pending} l="منتظر" />
                      <Stat n={j.imported} l="واردشده" />
                      <Stat n={j.duplicate} l="تکراری" />
                      <Stat n={j.failed} l="خطا" />
                    </div>
                    {(j.status === 'running' || j.status === 'queued') && (
                      <div className="w-full"><Progress value={pct} className="h-1.5" /><div className="mt-1 text-[11px] text-muted-foreground">{fa(j.processed)} از {fa(j.found || 0)}</div></div>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {data && <Pager page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}

function Stat({ n, l }: { n: number; l: string }) {
  return (
    <div className="text-center">
      <div className="num font-bold">{fa(n)}</div>
      <div className="text-[10px] text-muted-foreground">{l}</div>
    </div>
  );
}

function NewJob() {
  const qc = useQueryClient();
  const [urls, setUrls] = useState('');
  const [mode, setMode] = useState<keyof typeof MODES>('auto');
  const [o, setO] = useState({ maxItems: 50, maxPages: 5, render: 'auto' as 'auto' | 'never' | 'always', downloadMedia: true, maxImages: 10, linkPattern: '', priceUnit: 'auto' as 'auto' | 'toman' | 'rial', delayMs: 600 });
  const list = urls.split(/\s+/).map(s => s.trim()).filter(Boolean);
  const bad = list.filter(u => !/^https?:\/\/[^\s/]+\.[^\s]+/.test(u));
  const go = useMutation({
    mutationFn: () => createScrapeJobs({ data: { urls: list, mode, options: { ...o, linkPattern: o.linkPattern || undefined } } }),
    onSuccess: r => {
      toast.success(`${fa(r.ids.length)} کار به صف اضافه شد`);
      setUrls('');
      qc.invalidateQueries({ queryKey: ['scrape'] });
    },
    onError: e => toast.error(errMsg(e)),
  });
  return (
    <Card>
      <div className="space-y-4 p-5">
        <div className="space-y-1.5">
          <Label>آدرس‌ها (هر خط یک آدرس — صفحه محصول، صفحه دسته/فروشگاه یا sitemap.xml)</Label>
          <Textarea dir="ltr" rows={3} value={urls} onChange={e => setUrls(e.target.value)} placeholder={'https://example.com/product/soft-close-hinge\nhttps://example.com/shop/hinges/'} className="font-mono text-sm" />
          {bad.length > 0 && <p className="text-xs text-destructive">آدرس نامعتبر: {bad.join('، ')}</p>}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label>نوع صفحه</Label>
            <Select value={mode} onValueChange={v => setMode(v as keyof typeof MODES)}>
              <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(MODES).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>حداکثر محصول</Label>
            <Input type="number" dir="ltr" className="w-28" min={1} max={1000} value={o.maxItems} onChange={e => setO({ ...o, maxItems: Math.min(1000, Math.max(1, Number(e.target.value) || 1)) })} />
          </div>
          <Button className="mr-auto" size="lg" disabled={!list.length || bad.length > 0 || go.isPending} onClick={() => go.mutate()}>
            {go.isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} شروع اسکرپ
          </Button>
        </div>
        <Collapsible>
          <CollapsibleTrigger asChild><Button variant="ghost" size="sm"><Settings2 className="size-4" /> تنظیمات پیشرفته</Button></CollapsibleTrigger>
          <CollapsibleContent className="mt-3 grid gap-4 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label>رندر جاوااسکریپت (مرورگر)</Label>
              <Select value={o.render} onValueChange={v => setO({ ...o, render: v as typeof o.render })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">خودکار — فقط اگر لازم بود</SelectItem>
                  <SelectItem value="always">همیشه (سایت‌های React/Next/Vue)</SelectItem>
                  <SelectItem value="never">هرگز (سریع‌تر)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>حداکثر صفحات فهرست</Label><Input type="number" dir="ltr" min={1} max={50} value={o.maxPages} onChange={e => setO({ ...o, maxPages: Math.min(50, Math.max(1, Number(e.target.value) || 1)) })} /></div>
            <div className="space-y-1.5"><Label>حداکثر عکس/گیف هر محصول</Label><Input type="number" dir="ltr" min={0} max={30} value={o.maxImages} onChange={e => setO({ ...o, maxImages: Math.min(30, Math.max(0, Number(e.target.value) || 0)) })} /></div>
            <div className="space-y-1.5">
              <Label>واحد قیمت سایت مبدأ</Label>
              <Select value={o.priceUnit} onValueChange={v => setO({ ...o, priceUnit: v as typeof o.priceUnit })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="auto">تشخیص خودکار</SelectItem><SelectItem value="toman">تومان</SelectItem><SelectItem value="rial">ریال (تبدیل به تومان)</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>مکث بین درخواست‌ها (میلی‌ثانیه)</Label><Input type="number" dir="ltr" min={0} max={10000} value={o.delayMs} onChange={e => setO({ ...o, delayMs: Math.min(10000, Math.max(0, Number(e.target.value) || 0)) })} /></div>
            <div className="space-y-1.5"><Label>الگوی لینک محصول (Regex، اختیاری)</Label><Input dir="ltr" value={o.linkPattern} onChange={e => setO({ ...o, linkPattern: e.target.value })} placeholder="/product/" /></div>
            <label className="flex items-center justify-between gap-3 rounded-lg border bg-card p-3 text-sm sm:col-span-2 lg:col-span-3">
              <span>دانلود و بهینه‌سازی عکس‌ها و گیف‌ها روی سرور خودمان (پیشنهادی — لینک مستقیم سایت دیگر ممکن است بعداً از کار بیفتد)</span>
              <Switch checked={o.downloadMedia} onCheckedChange={v => setO({ ...o, downloadMedia: v })} />
            </label>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </Card>
  );
}
