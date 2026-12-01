import { createFileRoute } from '@tanstack/react-router';
import { Catalog, listQuery, listSearch } from '../components/Catalog';

export const Route = createFileRoute('/products')({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(listQuery(undefined, deps)),
  head: () => ({ meta: [{ title: 'همه محصولات | LAsolution' }] }),
  component: () => <Catalog search={Route.useSearch()} />,
});
