import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { Download, LayoutDashboard, ListChecks, Users } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Stats } from '../components/Stats';
import { InquiryList } from '../components/InquiryList';
import { Customers } from '../components/Customers';
import { SORTS } from '../lib/inquiries.functions';

const searchSchema = z.object({
  view: z.enum(['dash', 'list', 'customers']).optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  q: z.string().optional(),
  mobile: z.string().optional(),
  due: z.boolean().optional(),
  sort: z.enum(SORTS).optional(),
  page: z.number().int().min(0).optional(),
});
export type AdminSearch = z.infer<typeof searchSchema>;

export const Route = createFileRoute('/')({
  ssr: 'data-only',
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: 'مدیریت LAsolution' }, { name: 'robots', content: 'noindex,nofollow' }] }),
  component: Admin,
});

const VIEWS = [
  { k: 'dash', l: 'داشبورد', i: LayoutDashboard },
  { k: 'list', l: 'درخواست‌ها', i: ListChecks },
  { k: 'customers', l: 'مشتریان', i: Users },
] as const;

function Admin() {
  const s = Route.useSearch();
  const nav = Route.useNavigate();
  const view = s.view ?? 'dash';
  const go = (search: AdminSearch) => nav({ search });
  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <div className="grid size-9 place-items-center rounded-lg bg-primary font-black text-primary-foreground">LA</div>
          <div className="hidden sm:block"><h1 className="font-bold leading-tight">پنل مدیریت LAsolution</h1><p className="text-xs text-muted-foreground">درخواست‌ها و مشتریان سایت</p></div>
          <nav className="flex gap-1 sm:mr-6">
            {VIEWS.map(v => (
              <button key={v.k} onClick={() => go({ view: v.k })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm transition ${view === v.k ? 'bg-primary/10 font-semibold text-primary' : 'text-muted-foreground hover:bg-muted'}`}>
                <v.i className="size-4" /><span className="hidden sm:inline">{v.l}</span>
              </button>
            ))}
          </nav>
          <Button asChild variant="outline" size="sm" className="mr-auto"><a href="/api/inquiries.csv" download><Download className="size-4" /><span className="hidden md:inline">خروجی اکسل</span></a></Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {view === 'dash' && <Stats onGo={go} />}
        {view === 'list' && <InquiryList s={s} go={go} />}
        {view === 'customers' && <Customers onOpen={mobile => go({ view: 'list', mobile })} />}
      </main>
    </div>
  );
}
