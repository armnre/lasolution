import { z } from 'zod';
import { publicFn } from 'zitejs/start';
import {
  DATA,
  ancestors,
  brandBy,
  brandOf,
  brandSummary,
  catBy,
  childCats,
  navCats,
  norm,
  prodBy,
  prodsIn,
  prodsOfBrand,
  searchHay,
  seriesBy,
  toCard,
  topCats,
} from './catalog.server';
import { MAINT } from './maint.server';

export const getNav = publicFn({ method: 'GET', description: 'Top-level product categories with counts for the menus and footer' }).handler(
  async () => navCats(),
);

export const getHome = publicFn({ method: 'GET', description: 'Home page content: categories, brands, featured products and hero drawing' }).handler(
  async () => {
    const featured = DATA.brands
      .flatMap(b => topCats().map(c => prodsIn(c.slug).find(p => p.brand === b.name)))
      .filter(Boolean)
      .slice(0, 9)
      .map(p => toCard(p!));
    const hero = DATA.products[0];
    return {
      facts: { brands: DATA.brands.length, categories: DATA.categories.length, products: DATA.products.length },
      brandNames: DATA.brands.map(b => b.name),
      cats: navCats(),
      brands: DATA.brands.map(brandSummary),
      featured,
      hero: { slug: hero.slug, model: hero.model, mech: hero.mech },
    };
  },
);

const listInput = z.object({
  cat: z.string().optional(),
  q: z.string().optional(),
  sort: z.enum(['new', 'name', 'cheap', 'exp']).optional(),
  brand: z.string().optional(),
  limit: z.number().int().min(1).max(800).optional(),
});

export const listProducts = publicFn({ method: 'GET', description: 'Product listing with category, brand, search and sort filters' })
  .validator(listInput)
  .handler(async ({ data }) => {
    const cat = data.cat ? catBy(data.cat) : undefined;
    if (data.cat && !cat) return null;
    const base = cat ? prodsIn(cat.slug) : DATA.products;
    let list = base.slice();
    const sort = data.sort ?? 'new';
    if (sort === 'name') list.sort((a, b) => a.model.localeCompare(b.model, 'fa'));
    if (sort === 'cheap') list.sort((a, b) => (a.price || 9e15) - (b.price || 9e15));
    if (sort === 'exp') list.sort((a, b) => (b.priceMax || b.price) - (a.priceMax || a.price));
    if (data.brand) list = list.filter(p => p.brand === data.brand);
    const q = data.q?.trim();
    if (q) {
      const qq = norm(q);
      list = list.filter(p => searchHay(p).includes(qq));
    }
    const open = cat ? ancestors(cat.slug).map(x => x.slug) : [];
    type Side = { label: string; slug: string | null; count: number; active: boolean; depth: number };
    const walk = (slug: string, d: number): Side[] => {
      const c = catBy(slug)!;
      const row: Side = { label: c.name, slug: c.slug, count: prodsIn(c.slug).length, active: cat?.slug === c.slug, depth: d };
      return [row, ...(open.includes(c.slug) ? childCats(c.slug).flatMap(x => walk(x.slug, d + 1)) : [])];
    };
    const side: Side[] = [
      { label: 'همه محصولات', slug: null, count: DATA.products.length, active: !cat, depth: 0 },
      ...topCats().flatMap(c => walk(c.slug, 0)),
    ];
    const brands = DATA.brands.map(b => ({ name: b.name, count: base.filter(p => p.brand === b.name).length }));
    const limit = data.limit ?? 24;
    const soon = !data.brand && cat ? (cat.families || []).filter(f => !list.some(p => p.model === f)) : [];
    return {
      cat: cat ? { slug: cat.slug, name: cat.name, desc: cat.desc } : null,
      path: cat ? ancestors(cat.slug).map(x => ({ slug: x.slug, name: x.name })) : [],
      total: list.length,
      baseTotal: base.length,
      items: list.slice(0, limit).map(toCard),
      side,
      brands,
      soon,
    };
  });

export const getProduct = publicFn({ method: 'GET', description: 'Full details of one product with its category path, brand and related products' })
  .validator(z.object({ slug: z.string() }))
  .handler(async ({ data }) => {
    const p = prodBy(data.slug);
    if (!p) return null;
    const b = brandOf(p);
    const path = ancestors(p.category);
    const related = prodsIn(p.category)
      .filter(x => x.slug !== p.slug)
      .slice(0, 3)
      .map(toCard);
    return {
      product: p,
      brand: { slug: b.slug, name: b.name, fa: b.fa, country: b.country, tm: b.tm },
      cat: { slug: p.category, name: catBy(p.category)?.name ?? '' },
      path: path.map(x => ({ slug: x.slug, name: x.name })),
      maint: MAINT[p.category] || MAINT[path[0]?.slug] || MAINT._,
      related,
    };
  });

export const getBrands = publicFn({ method: 'GET', description: 'All brands with product counts' }).handler(async () => DATA.brands.map(brandSummary));

export const getBrand = publicFn({ method: 'GET', description: 'One brand page with its story, sources, product sections or Fantoni series' })
  .validator(z.object({ slug: z.string() }))
  .handler(async ({ data }) => {
    const b = brandBy(data.slug);
    if (!b) return null;
    const list = prodsOfBrand(b);
    const isFantoni = b.slug === 'fantoni';
    const sections = isFantoni
      ? []
      : DATA.categories
          .filter(c => list.some(p => p.category === c.slug))
          .map(c => ({ slug: c.slug, name: c.name, items: list.filter(p => p.category === c.slug).slice(0, 6).map(toCard) }));
    return {
      brand: b,
      count: list.length,
      priced: list.filter(p => p.price > 0).length,
      series: isFantoni ? DATA.series : [],
      sections,
    };
  });

export const getSeries = publicFn({ method: 'GET', description: 'One Fantoni catalogue series with its products and PDF' })
  .validator(z.object({ ch: z.string() }))
  .handler(async ({ data }) => {
    const x = seriesBy(data.ch);
    if (!x) return null;
    return {
      series: x,
      items: DATA.products.filter(p => p.series === x.ch).map(toCard),
      others: DATA.series.filter(y => y.ch !== x.ch),
    };
  });

export const getProductOptions = publicFn({ method: 'GET', description: 'Product list for the inquiry form product picker' }).handler(async () =>
  DATA.products.map(p => ({ slug: p.slug, model: p.model })),
);

export const getCartProducts = publicFn({ method: 'GET', description: 'Display details for the products in the visitor inquiry cart' })
  .validator(z.object({ slugs: z.array(z.string()).max(300) }))
  .handler(async ({ data }) =>
    data.slugs
      .map(s => prodBy(s))
      .filter(Boolean)
      .map(p => ({ ...toCard(p!), hasOptions: Boolean(p!.options), model: p!.model })),
  );
