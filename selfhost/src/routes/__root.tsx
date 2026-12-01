import { createRootRouteWithContext, HeadContent, Link, Outlet, Scripts, useRouterState } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { getNav } from '../lib/catalog.functions';
import { SiteFooter, SiteHeader } from '../components/Layout';
import { InquiryModalProvider } from '../components/InquiryModal';
import { TiltFx } from '../components/TiltFx';
import { useEffect, useState, type ReactNode } from 'react';
import type { ZiteRouterContext } from 'zitejs/start';
import { Toaster } from '@project/components/ui/sonner';
import appCss from '../index.css?url';

export const Route = createRootRouteWithContext<ZiteRouterContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { title: 'LAsolution | یراق و اکسسوری کابینت و کمد Blum و فانتونی' },
      { name: 'description', content: 'LAsolution؛ یراق‌آلات و اکسسوری کابینت و کمد از Blum، فانتونی، Platin، Hailo و JNF با مشخصات فنی از منابع رسمی سازنده و استعلام قیمت روز.' },
      { name: 'theme-color', content: '#F3F1EC' },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  loader: ({ context, location }) => (location.pathname.startsWith('/admin') ? undefined : context.queryClient.ensureQueryData(navQuery)),
  component: Shell,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: ReactNode }) {
  const isAdmin = useRouterState({ select: s => s.location.pathname.startsWith('/admin') });
  return (
    <html lang="fa" dir="rtl" className={isAdmin ? 'adm-html' : undefined}>
      <head>
        <HeadContent />
      </head>
      <body>
        <NavigationProgress />
        {children}
        <Toaster />
        <Scripts />
      </body>
    </html>
  );
}

// The bar appears at once and creeps towards the end while the page loads, so opacity and width each get their own timing.
const PHASE_CLASSES = {
  idle: 'scale-x-0 opacity-0 [transition:none]',
  running: 'scale-x-90 opacity-100 [transition:transform_8s_cubic-bezier(0.1,0.7,0.3,1),opacity_150ms]',
  done: 'scale-x-100 opacity-0 [transition:transform_200ms_ease-out,opacity_300ms_ease-out_200ms]',
} as const;

/** A thin bar while a click's next page loads, since the current page stays on screen until it's ready. */
function NavigationProgress() {
  const navigating = useRouterState({ select: state => state.status === 'pending' });
  const [phase, setPhase] = useState<keyof typeof PHASE_CLASSES>('idle');

  useEffect(() => {
    if (navigating) {
      // A click during the last bar's fade starts a new bar from empty, rather than shrinking the full one.
      setPhase(current => (current === 'done' ? 'idle' : current));
      // A quick navigation finishes before the bar would appear, so it never flickers.
      const show = setTimeout(() => setPhase('running'), 150);
      return () => clearTimeout(show);
    }
    setPhase(current => (current === 'running' ? 'done' : 'idle'));
    // Long enough for the done transition: 200 ms to fill, then a 300 ms fade.
    const hide = setTimeout(() => setPhase('idle'), 500);
    return () => clearTimeout(hide);
  }, [navigating]);

  return (
    <div
      aria-hidden
      className={`pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-primary motion-reduce:[transition:none] ${PHASE_CLASSES[phase]}`}
    />
  );
}

export const navQuery = queryOptions({ queryKey: ['categories', 'nav'], queryFn: () => getNav(), staleTime: Infinity });

function Shell() {
  const isAdmin = useRouterState({ select: s => s.location.pathname.startsWith('/admin') });
  if (isAdmin) return <Outlet />;
  return <SiteShell />;
}

function SiteShell() {
  const { data: cats } = useSuspenseQuery(navQuery);
  return (
    <InquiryModalProvider>
      <a className="skip" href="#app">
        رفتن به محتوا
      </a>
      <TiltFx />
      <SiteHeader cats={cats} />
      <main id="app" tabIndex={-1}>
        <Outlet />
      </main>
      <SiteFooter cats={cats} />
    </InquiryModalProvider>
  );
}

function NotFound() {
  return (
    <section>
      <div className="wrap empty" style={{ padding: '80px 0' }}>
        <h1>صفحه پیدا نشد</h1>
        <p className="muted">صفحه‌ای که دنبالش بودید وجود ندارد یا جابه‌جا شده است.</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 16 }}>
          <Link className="btn btn-primary" to="/">بازگشت به خانه</Link>
          <Link className="btn btn-ghost" to="/products">مشاهده محصولات</Link>
        </div>
      </div>
    </section>
  );
}
