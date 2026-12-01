// PostgreSQL-backed catalogue. The public site reads a published-only snapshot held in memory;
// admin writes call bumpCatalog() so the next request reloads it. A 60 s TTL also picks up changes
// made by other processes (e.g. a manual SQL edit).
import { q } from './db.server';
import type { Brand, Card, Category, NavCat, Product, Series } from './types';

type Data = { categories: Category[]; products: Product[]; brands: Brand[]; series: Series[] };

let DATA: Data = { categories: [], products: [], brands: [], series: [] };
let loadedAt = 0;
let loading: Promise<void> | null = null;
let version = 0;
let loadedVersion = -1;
const pinCache = new Map<string, Product[]>();

export function bumpCatalog() {
  version++;
}

async function load() {
  const v = version;
  const [cats, brands, series, prods] = await Promise.all([
    q<{ slug: string; name: string; descr: string; families: string[]; parent: string }>(
      'SELECT slug,name,descr,families,parent FROM categories ORDER BY sort, name',
    ),
    q<{ data: Brand; slug: string; name: string }>('SELECT slug,name,data FROM brands ORDER BY sort, name'),
    q<{ data: Series }>('SELECT data FROM series ORDER BY sort, ch'),
    q<{ data: Product; slug: string; category: string; brand: string }>(
      `SELECT slug,category,brand,data FROM products WHERE status='published' ORDER BY sort, id`,
    ),
  ]);
  DATA = {
    categories: cats.map(c => ({ slug: c.slug, name: c.name, desc: c.descr, families: c.families ?? [], parent: c.parent ?? '' })),
    brands: brands.map(b => ({ ...b.data, slug: b.slug, name: b.name })),
    series: series.map(s => s.data),
    products: prods.map(p => ({ ...p.data, slug: p.slug, category: p.category, brand: p.brand })),
  };
  pinCache.clear();
  loadedAt = Date.now();
  loadedVersion = v;
}

/** Call at the top of every handler that reads the catalogue. */
export async function ensureCatalog() {
  if (loadedVersion === version && Date.now() - loadedAt < 60_000) return;
  loading ??= load().finally(() => (loading = null));
  await loading;
}

export { DATA };
export const data = () => DATA;

export const catBy = (slug: string) => DATA.categories.find(c => c.slug === slug);
export const prodBy = (slug: string) => DATA.products.find(p => p.slug === slug);
export const brandBy = (slug: string) => DATA.brands.find(b => b.slug === slug);
export const brandOf = (p: Product) =>
  DATA.brands.find(b => b.name === p.brand) ?? ({ slug: '', name: p.brand, fa: p.brand, tagline: '', text: '', sources: [], mt: '' } as Brand);
export const seriesBy = (ch: string) => DATA.series.find(s => s.ch === ch);
export const childCats = (slug: string) => DATA.categories.filter(c => c.parent === slug);
export const topCats = () => DATA.categories.filter(c => !c.parent);

export function ancestors(slug: string) {
  const out: Category[] = [];
  const seen = new Set<string>();
  let c = catBy(slug);
  while (c && !seen.has(c.slug)) {
    seen.add(c.slug);
    out.unshift(c);
    c = c.parent ? catBy(c.parent) : undefined;
  }
  return out;
}

export function prodsIn(slug: string) {
  let hit = pinCache.get(slug);
  if (!hit) {
    hit = DATA.products.filter(p => ancestors(p.category).some(c => c.slug === slug));
    pinCache.set(slug, hit);
  }
  return hit;
}
export const prodsOfBrand = (b: Brand) => DATA.products.filter(p => p.brand === b.name);

export function toCard(p: Product): Card {
  const anim = p.media?.find(m => m.kind === 'video' || m.kind === 'animated');
  const firstImg = p.media?.find(m => m.kind === 'image');
  return {
    slug: p.slug,
    name: p.name,
    short: p.short,
    brandFa: brandOf(p)?.fa || p.brand,
    catName: catBy(p.category)?.name ?? '',
    price: p.price,
    priceMax: p.priceMax,
    outOfStock: p.outOfStock,
    photo: p.photos?.[0]?.src ?? firstImg?.src ?? anim?.poster,
    anim: anim ? { kind: anim.kind, src: anim.src, webm: anim.webm, poster: anim.poster } : undefined,
    mech: p.mech,
  };
}

export function navCats(): NavCat[] {
  return topCats().map(c => {
    const kids = childCats(c.slug);
    return {
      slug: c.slug,
      name: c.name,
      desc: c.desc,
      count: prodsIn(c.slug).length,
      sub: kids.length ? kids.map(k => k.name) : c.families,
      subRtl: kids.length > 0,
    };
  });
}

export function brandSummary(b: Brand) {
  const list = prodsOfBrand(b);
  return {
    slug: b.slug,
    name: b.name,
    fa: b.fa,
    country: b.country,
    founded: b.founded,
    tagline: b.tagline,
    count: list.length,
    cats: [...new Set(list.map(p => catBy(p.category)?.name ?? ''))],
  };
}

const norm = (s: string) =>
  s
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .toLowerCase();

export function searchHay(p: Product) {
  return norm(`${p.name} ${p.model} ${p.short} ${p.brand} ${brandOf(p)?.fa ?? ''} ${p.code ?? ''}`);
}
export { norm };
