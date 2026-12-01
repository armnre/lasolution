import { q } from '../db.server';
import type { Product } from '../types';

const FA: Record<string, string> = {
  'ا': 'a', 'آ': 'a', 'أ': 'a', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ث': 's', 'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'ژ': 'zh',
  'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'z', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'gh', 'ک': 'k', 'ك': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n',
  'و': 'v', 'ه': 'h', 'ة': 'h', 'ی': 'i', 'ي': 'i', 'ئ': 'i', 'ء': '', '\u200c': '-',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

export function slugify(s: string) {
  return s
    .replace(/[\u0600-\u06ff\u200c]/g, c => FA[c] ?? '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\x00-\x7f]/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export async function uniqueSlug(base: string, exceptId?: string) {
  const root = slugify(base) || 'product';
  for (let i = 0; i < 200; i++) {
    const s = i ? `${root}-${i + 1}` : root;
    const rows = await q('SELECT 1 FROM products WHERE slug=$1 AND ($2::bigint IS NULL OR id<>$2::bigint)', [s, exceptId ?? null]);
    if (!rows.length) return s;
  }
  return `${root}-${Date.now().toString(36)}`;
}

/** Default mechanism drawing for a category: the most common one among its products. */
export async function mechFor(category: string, type?: string): Promise<Product['mech']> {
  if (type) {
    const same = await q<{ mech: Product['mech'] }>(`SELECT data->'mech' AS mech FROM products WHERE data->'mech'->>'type' = $1 LIMIT 1`, [type]);
    if (same[0]) return same[0].mech;
    return { type };
  }
  const rows = await q<{ mech: Product['mech'] }>(
    `SELECT data->'mech' AS mech FROM products WHERE category=$1 OR category IN (SELECT slug FROM categories WHERE parent=$1) GROUP BY 1 ORDER BY COUNT(*) DESC LIMIT 1`,
    [category],
  );
  return rows[0]?.mech ?? { type: 'none' };
}

