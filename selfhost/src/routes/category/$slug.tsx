import { createFileRoute, notFound } from '@tanstack/react-router';
import { Catalog, listQuery, listSearch } from '../../components/Catalog';

export const Route = createFileRoute('/category/$slug')({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps, params }) => {
    const d = await context.queryClient.ensureQueryData(listQuery(params.slug, deps));
    if (!d) throw notFound();
    return { title: d.cat?.name ?? 'محصولات' };
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'دسته'} | LAsolution` }] }),
  component: CategoryPage,
});

function CategoryPage() {
  const { slug } = Route.useParams();
  return <Catalog cat={slug} search={Route.useSearch()} />;
}
