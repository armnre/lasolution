import { createFileRoute, Link, Outlet, redirect, useRouter, useRouterState } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Activity,
  Boxes,
  ExternalLink,
  FolderTree,
  Gauge,
  Inbox,
  LogOut,
  Menu,
  Radar,
  Settings,
  Tags,
} from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@project/components/ui/sheet';
import { Button } from '@project/components/ui/button';
import { adminLogout, getAdminSession } from '../../lib/admin/auth.functions';

export const Route = createFileRoute('/admin')({
  ssr: 'data-only',
  head: () => ({ meta: [{ title: 'پنل مدیریت LAsolution' }, { name: 'robots', content: 'noindex,nofollow' }] }),
  beforeLoad: async ({ location }) => {
    const { user } = await getAdminSession();
    const onLogin = location.pathname === '/admin/login';
    if (!user && !onLogin) throw redirect({ to: '/admin/login', search: { next: location.href } });
    if (user && onLogin) throw redirect({ to: '/admin' });
    return { admin: user };
  },
  component: AdminLayout,
});

const NAV = [
  { to: '/admin', l: 'داشبورد', i: Gauge, exact: true },
  { to: '/admin/inquiries', l: 'درخواست‌ها و مشتریان', i: Inbox },
  { to: '/admin/products', l: 'محصولات', i: Boxes },
  { to: '/admin/categories', l: 'دسته‌بندی‌ها', i: FolderTree },
  { to: '/admin/brands', l: 'برندها', i: Tags },
  { to: '/admin/scraper', l: 'اسکرپر محصولات', i: Radar },
  { to: '/admin/activity', l: 'گزارش فعالیت', i: Activity },
  { to: '/admin/settings', l: 'تنظیمات و امنیت', i: Settings },
] as const;

function AdminLayout() {
  const { admin } = Route.useRouteContext();
  if (!admin) return <div className="adm"><Outlet /></div>;
  return (
    <div className="adm flex" dir="rtl">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
        <SideNav />
      </aside>
      <div className="min-w-0 flex-1">
        <MobileBar />
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const path = useRouterState({ select: s => s.location.pathname });
  const router = useRouter();
  const out = useMutation({
    mutationFn: () => adminLogout(),
    onSuccess: () => router.navigate({ to: '/admin/login', search: {}, reloadDocument: true }),
  });
  const site = typeof window !== 'undefined' ? window.location.origin.replace('://adminpanel.', '://') : '/';
  return (
    <div className="flex h-full flex-col bg-[hsl(var(--sidebar))] text-[hsl(40_20%_86%)]">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-[hsl(43_70%_55%)] to-[hsl(38_75%_30%)] font-black text-[hsl(30_10%_10%)] shadow-lg shadow-black/30">
          LA
        </div>
        <div>
          <div className="font-bold leading-tight text-white">LAsolution</div>
          <div className="text-xs text-[hsl(40_10%_60%)]">پنل مدیریت</div>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {NAV.map(n => {
          const active = 'exact' in n ? path === n.to || path === n.to + '/' : path.startsWith(n.to);
          return (
            <Link
              key={n.to}
              to={n.to}
              onClick={onNavigate}
              className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                active ? 'bg-white/10 font-semibold text-white shadow-inner' : 'text-[hsl(40_10%_70%)] hover:bg-white/5 hover:text-white'
              }`}
            >
              <n.i className={`size-[18px] ${active ? 'text-[hsl(43_75%_58%)]' : 'opacity-70 group-hover:opacity-100'}`} />
              {n.l}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-1 border-t border-white/10 p-3">
        <a href={site} target="_blank" rel="noopener" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-[hsl(40_10%_70%)] hover:bg-white/5 hover:text-white">
          <ExternalLink className="size-4" /> مشاهده سایت
        </a>
        <button
          onClick={() => out.mutate()}
          disabled={out.isPending}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-[hsl(40_10%_70%)] hover:bg-white/5 hover:text-white"
        >
          <LogOut className="size-4" /> خروج
        </button>
      </div>
    </div>
  );
}

function MobileBar() {
  const [open, setOpen] = useState(false);
  return (
    <div className="sticky top-0 z-30 flex items-center gap-3 border-b bg-card/90 px-4 py-3 backdrop-blur lg:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="منو">
            <Menu className="size-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="right" className="w-72 border-0 p-0">
          <SheetTitle className="sr-only">منوی پنل</SheetTitle>
          <SideNav onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <b>پنل مدیریت LAsolution</b>
    </div>
  );
}
