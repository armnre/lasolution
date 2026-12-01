import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { BarChart3, Download, ListChecks, Users } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Stats } from '../../admin/components/Stats';
import { InquiryList } from '../../admin/components/InquiryList';
import { Customers } from '../../admin/components/Customers';
import { SORTS } from '../../lib/admin/inquiries.functions';
import { PageHeader } from '../../admin/ui';

const searchSchema = z.object({
  view: z.enum(['list', 'customers', 'stats']).optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  q: z.string().optional(),
  mobile: z.string().optional(),
  due: z.boolean().optional(),
  sort: z.enum(SORTS).optional(),
  page: z.number().int().min(0).optional(),
});
type S = z.infer<typeof searchSchema>;

export const Route = createFileRoute('/admin/inquiries')({
  validateSearch: searchSchema,
  component: Inquiries,
});

const VIEWS = [
  { k: 'list', l: 'درخواست‌ها', i: ListChecks },
  { k: 'customers', l: 'مشتریان', i: Users },
  { k: 'stats', l: 'تحلیل', i: BarChart3 },
] as const;

function Inquiries() {
  const s = Route.useSearch();
  const nav = Route.useNavigate();
  const view = s.view ?? 'list';
  const go = (search: S) => nav({ search: { ...search, view: search.view === 'list' ? undefined : search.view } });
  return (
    <div>
      <PageHeader
        title="درخواست‌ها و مشتریان"
        desc="استعلام قیمت، مشاوره و بازدیدهایی که از سایت ثبت شده‌اند"
        actions={
          <Button asChild variant="outline">
            <a href="/api/admin/export.csv?kind=inquiries" download>
              <Download className="size-4" /> خروجی اکسل
            </a>
          </Button>
        }
      />
      <div className="mb-4 inline-flex rounded-xl border bg-card p-1">
        {VIEWS.map(v => (
          <button
            key={v.k}
            onClick={() => go({ view: v.k })}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm transition ${view === v.k ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <v.i className="size-4" />
            {v.l}
          </button>
        ))}
      </div>
      {view === 'list' && <InquiryList s={s} go={x => go({ ...x, view: 'list' })} />}
      {view === 'customers' && <Customers onOpen={mobile => go({ view: 'list', mobile })} />}
      {view === 'stats' && <Stats onGo={x => go({ ...x, view: 'list' })} />}
    </div>
  );
}
