import raw from '../data/catalog.json';
import type { Brand, Card, Category, NavCat, Product, Series } from './types';

const DATA = raw as unknown as { categories: Category[]; products: Product[]; brands: Brand[]; series: Series[] };
export { DATA };

export const catBy = (slug: string) => DATA.categories.find(c => c.slug === slug);
export const prodBy = (slug: string) => DATA.products.find(p => p.slug === slug);
export const brandBy = (slug: string) => DATA.brands.find(b => b.slug === slug);
export const brandOf = (p: Product) => DATA.brands.find(b => b.name === p.brand)!;
export const seriesBy = (ch: string) => DATA.series.find(s => s.ch === ch);
export const childCats = (slug: string) => DATA.categories.filter(c => c.parent === slug);
export const topCats = () => DATA.categories.filter(c => !c.parent);

export function ancestors(slug: string) {
  const out: Category[] = [];
  let c = catBy(slug);
  while (c) {
    out.unshift(c);
    c = c.parent ? catBy(c.parent) : undefined;
  }
  return out;
}

const pinCache = new Map<string, Product[]>();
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
  return {
    slug: p.slug,
    name: p.name,
    short: p.short,
    brandFa: brandOf(p)?.fa || p.brand,
    catName: catBy(p.category)?.name ?? '',
    price: p.price,
    priceMax: p.priceMax,
    outOfStock: p.outOfStock,
    photo: p.photos?.[0]?.src,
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
