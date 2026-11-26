// Self-host replacements for the Zite platform helpers the app imports.
import { createRouter } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query';

export type ZiteRouterContext = { queryClient: QueryClient; user: null };

type Code = 'BAD_REQUEST' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT' | 'RATE_LIMITED';
export class ZiteError extends Error {
  code: Code;
  constructor(code: Code, message: string) {
    super(message);
    this.code = code;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createZiteRouter<T extends { routeTree: any; [k: string]: unknown }>({ routeTree, ...rest }: T) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });
  const router = createRouter({
    routeTree,
    context: { queryClient, user: null },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    ...rest,
  });
  setupRouterSsrQueryIntegration({ router, queryClient });
  return router;
}
