// Product extraction from arbitrary HTML pages. Layers, strongest first:
//  1. JSON-LD (schema.org Product / ProductGroup / Offer / ItemList / BreadcrumbList)
//  2. Platform adapters: WooCommerce, Shopify (.js endpoint), Magento, OpenCart, Digikala-like Persian shops
//  3. Microdata (itemprop) + OpenGraph / product:* meta
//  4. Generic heuristics: h1, spec tables, definition lists, bullet lists, gallery images
import * as cheerio from 'cheerio';

const FA = '۰۱۲۳۴۵۶۷۸۹';
const AR = '٠١٢٣٤٥٦٧٨٩';
export const toLatinDigits = s => String(s ?? '').replace(/[۰-۹]/g, d => FA.indexOf(d)).replace(/[٠-٩]/g, d => AR.indexOf(d));
const clean = s => toLatinDigits(String(s ?? '')).replace(/\u200c/g, '\u200c').replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
const oneLine = s => clean(s).replace(/\n+/g, ' ').trim();
const fixFa = s => String(s ?? '').replace(/ي/g, 'ی').replace(/ك/g, 'ک');

export function parsePrice(raw, unit = 'auto') {
  if (raw == null) return undefined;
  if (typeof raw === 'number') return raw > 0 ? raw : undefined;
  const s = toLatinDigits(String(raw));
  const m = s.replace(/[,٬،\s]/g, '').match(/\d+(\.\d+)?/);
  if (!m) return undefined;
  let n = Number(m[0]);
  if (!n || !isFinite(n)) return undefined;
  const isRial = unit === 'rial' || (unit === 'auto' && /ریال|IRR|rial/i.test(s));
  if (isRial) n = Math.round(n / 10);
  return n;
}

const asArr = v => (Array.isArray(v) ? v : v == null ? [] : [v]);
const abs = (u, base) => {
  try {
    if (!u) return null;
    const s = String(u).trim();
    if (s.startsWith('data:')) return null;
    return new URL(s, base).href;
  } catch {
    return null;
  }
};

function jsonLdNodes($) {
  const out = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const txt = $(el).contents().text();
    try {
      const j = JSON.parse(txt.replace(/[\u0000-\u001f]+/g, ' '));
      const walk = n => {
        if (!n || typeof n !== 'object') return;
        if (Array.isArray(n)) return n.forEach(walk);
        out.push(n);
        if (n['@graph']) walk(n['@graph']);
        if (n.hasVariant) walk(n.hasVariant);
        if (n.mainEntity) walk(n.mainEntity);
      };
      walk(j);
    } catch {
      /* invalid JSON-LD is common; ignore */
    }
  });
  return out;
}
const isType = (n, t) => asArr(n['@type']).some(x => String(x).toLowerCase() === t.toLowerCase());

function imageUrls(v, base) {
  return asArr(v)
    .flatMap(x => (typeof x === 'string' ? [x] : [x?.url, x?.contentUrl, x?.['@id']]))
    .map(u => abs(u, base))
    .filter(Boolean);
}

function fromJsonLd(nodes, base, unit) {
  const p = nodes.find(n => isType(n, 'Product')) || nodes.find(n => isType(n, 'ProductGroup'));
  const crumbs = nodes.find(n => isType(n, 'BreadcrumbList'));
  const out = {};
  if (crumbs) out.breadcrumbs = asArr(crumbs.itemListElement).map(i => oneLine(i.name || i.item?.name)).filter(Boolean);
  if (!p) return out;
  out.title = oneLine(p.name);
  out.description = clean(cheerio.load(`<div>${p.description ?? ''}</div>`).text());
  out.sku = oneLine(p.sku || p.mpn || p.productID || '') || undefined;
  out.brand = oneLine(typeof p.brand === 'string' ? p.brand : p.brand?.name || p.manufacturer?.name || '') || undefined;
  out.model = oneLine(p.model?.name || p.model || '') || undefined;
  out.images = imageUrls(p.image, base);
  const offers = asArr(p.offers).flatMap(o => (o?.offers ? asArr(o.offers) : [o]));
  const prices = offers
    .flatMap(o => [o?.price, o?.lowPrice, o?.highPrice, o?.priceSpecification?.price])
    .map(x => parsePrice(x, unit === 'auto' && /IRR/i.test(JSON.stringify(offers)) ? 'rial' : unit))
    .filter(Boolean);
  if (prices.length) {
    out.price = Math.min(...prices);
    if (Math.max(...prices) > out.price) out.priceMax = Math.max(...prices);
  }
  const avail = offers.map(o => String(o?.availability || '')).join(' ');
  if (avail) out.inStock = !/OutOfStock|SoldOut|Discontinued/i.test(avail);
  const props = asArr(p.additionalProperty).map(a => [oneLine(a.name), oneLine(a.value ?? a.unitText ?? '')]).filter(([k, v]) => k && v);
  if (props.length) out.specs = props;
  return out;
}

function fromMeta($, base, unit) {
  const m = n => $(`meta[property="${n}"]`).attr('content') || $(`meta[name="${n}"]`).attr('content');
  const out = {};
  out.title = oneLine(m('og:title') || m('twitter:title') || '') || undefined;
  out.description = clean(m('og:description') || m('description') || '') || undefined;
  const imgs = $('meta[property="og:image"], meta[property="og:image:secure_url"], meta[name="twitter:image"]')
    .map((_, e) => abs($(e).attr('content'), base))
    .get();
  out.images = imgs;
  const price = m('product:price:amount') || m('og:price:amount');
  if (price) out.price = parsePrice(price, /IRR/i.test(m('product:price:currency') || '') ? 'rial' : unit);
  const av = m('product:availability') || m('og:availability');
  if (av) out.inStock = !/out|oos|sold/i.test(av);
  out.brand = oneLine(m('product:brand') || '') || undefined;
  // microdata
  const ip = n => $(`[itemprop="${n}"]`).first();
  if (!out.title && ip('name').length) out.title = oneLine(ip('name').attr('content') || ip('name').text());
  const mp = ip('price');
  if (!out.price && mp.length) out.price = parsePrice(mp.attr('content') || mp.text(), unit);
  $('[itemprop="image"]').each((_, e) => {
    const u = abs($(e).attr('content') || $(e).attr('src') || $(e).attr('href'), base);
    if (u) out.images.push(u);
  });
  return out;
}

function pickFirst($, sels) {
  for (const s of sels) {
    const el = $(s).first();
    if (el.length) {
      const t = clean(el.text());
      if (t) return { el, t };
    }
  }
  return null;
}

function bestSrc($, el, base) {
  const $e = $(el);
  const cand = [
    $e.attr('data-large_image'),
    $e.attr('data-zoom-image'),
    $e.attr('data-zoom'),
    $e.attr('data-full'),
    $e.attr('data-original'),
    $e.attr('data-src'),
    $e.attr('data-lazy-src'),
    $e.attr('data-lazy'),
  ];
  const srcset = $e.attr('data-srcset') || $e.attr('srcset');
  if (srcset) {
    const best = srcset
      .split(',')
      .map(s => s.trim().split(/\s+/))
      .map(([u, w]) => [u, parseInt(w) || 0])
      .sort((a, b) => b[1] - a[1])[0];
    if (best) cand.push(best[0]);
  }
  cand.push($e.attr('src'));
  for (const c of cand) {
    const u = abs(c, base);
    if (u && !/placeholder|blank\.(gif|png)|spinner|loading|lazy\.|1x1|pixel/i.test(u)) return u;
  }
  return null;
}

function fromPlatform($, base, unit) {
  const out = { images: [], specs: [], features: [] };
  // ---- WooCommerce
  if ($('body.woocommerce, .woocommerce-product-gallery, form.cart').length) {
    out.title = oneLine($('.product_title').first().text()) || undefined;
    $('.woocommerce-product-gallery__image a, .woocommerce-product-gallery__image img').each((_, e) => {
      const u = e.tagName === 'a' ? abs($(e).attr('href'), base) : bestSrc($, e, base);
      if (u) out.images.push(u);
    });
    const priceEl = $('.summary .price ins .amount, .summary .price .amount, p.price .amount').first();
    if (priceEl.length) out.price = parsePrice(priceEl.text(), unit);
    $('table.woocommerce-product-attributes tr, table.shop_attributes tr').each((_, tr) => {
      const k = oneLine($(tr).find('th').text());
      const v = oneLine($(tr).find('td').text());
      if (k && v) out.specs.push([k, v]);
    });
    const desc = $('#tab-description, .woocommerce-product-details__short-description').first();
    if (desc.length) out.description = clean(desc.text());
    const vars = $('form.variations_form').attr('data-product_variations');
    if (vars) {
      try {
        const vs = JSON.parse(vars);
        const ps = vs.map(v => parsePrice(v.display_price, unit)).filter(Boolean);
        if (ps.length) {
          out.price = Math.min(...ps);
          if (Math.max(...ps) > out.price) out.priceMax = Math.max(...ps);
        }
        for (const v of vs) if (v.image?.full_src) out.images.push(abs(v.image.full_src, base));
      } catch {
        /* ignore */
      }
    }
    if ($('.stock.out-of-stock').length) out.inStock = false;
    out.sku = oneLine($('.sku').first().text()) || undefined;
    out.via = 'woocommerce';
  }
  // ---- Magento 2
  if ($('[data-gallery-role="gallery-placeholder"], .page-title-wrapper.product').length) {
    out.title ||= oneLine($('.page-title span').first().text()) || undefined;
    $('script[type="text/x-magento-init"]').each((_, s) => {
      const t = $(s).contents().text();
      for (const m of t.matchAll(/"full":"([^"]+)"/g)) out.images.push(abs(m[1].replace(/\\\//g, '/'), base));
    });
    $('#product-attribute-specs-table tr').each((_, tr) => {
      const k = oneLine($(tr).find('th').text());
      const v = oneLine($(tr).find('td').text());
      if (k && v) out.specs.push([k, v]);
    });
    out.via = 'magento';
  }
  // ---- OpenCart
  if ($('#product-product, .thumbnails a.thumbnail').length) {
    $('.thumbnails a').each((_, a) => {
      const u = abs($(a).attr('href'), base);
      if (u) out.images.push(u);
    });
    $('#tab-specification tr').each((_, tr) => {
      const tds = $(tr).find('td');
      if (tds.length === 2) out.specs.push([oneLine($(tds[0]).text()), oneLine($(tds[1]).text())]);
    });
    out.via = 'opencart';
  }
  return out;
}

function generic($, base, unit) {
  const out = { images: [], specs: [], features: [] };
  const h1 = pickFirst($, ['h1[itemprop=name]', '.product-title', '.product-name h1', '.product__title', 'h1']);
  if (h1) out.title = oneLine(h1.t);
  // Spec tables: 2-column rows or th/td rows, inside likely containers first
  const tables = $('table').filter((_, t) => {
    const rows = $(t).find('tr');
    return rows.length >= 2 && rows.length <= 80;
  });
  tables.each((_, t) => {
    $(t)
      .find('tr')
      .each((__, tr) => {
        const cells = $(tr).children('th,td');
        if (cells.length === 2) {
          const k = oneLine($(cells[0]).text());
          const v = oneLine($(cells[1]).text());
          if (k && v && k.length < 80 && v.length < 400) out.specs.push([k, v]);
        }
      });
  });
  $('dl').each((_, dl) => {
    const dts = $(dl).children('dt');
    dts.each((i, dt) => {
      const k = oneLine($(dt).text());
      const v = oneLine($(dt).next('dd').text());
      if (k && v && k.length < 80) out.specs.push([k, v]);
    });
  });
  // "key: value" list items in spec-like blocks
  $('[class*=spec] li, [class*=attribute] li, [id*=spec] li, [class*=feature] li').each((_, li) => {
    const t = oneLine($(li).text());
    const m = t.match(/^(.{2,60}?)\s*[:：]\s*(.{1,300})$/);
    if (m) out.specs.push([m[1], m[2]]);
    else if (t.length > 4 && t.length < 220) out.features.push(t);
  });
  // Description
  const desc = pickFirst($, ['[itemprop=description]', '#description', '.product-description', '.product__description', '.description', '#tab-description', 'article']);
  if (desc) out.description = clean(desc.el.text()).slice(0, 12000);
  // Price
  const pr = pickFirst($, ['[itemprop=price]', '.price ins', '.product-price', '.price--main', '.price', '[class*=price]']);
  if (pr) out.price = parsePrice(pr.el.attr('content') || pr.t, unit);
  // Images: gallery containers first, then all large-ish images in main
  const gal = $('[class*=gallery] img, [class*=slider] img, [class*=swiper] img, [class*=carousel] img, [class*=product-image] img, [class*=thumbnail] a, [data-fancybox] , a[rel=lightbox], a[data-lightbox]');
  gal.each((_, e) => {
    const u = e.tagName === 'a' ? abs($(e).attr('href'), base) : bestSrc($, e, base);
    if (u && /\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(u)) out.images.push(u);
  });
  if (out.images.length < 2) {
    $('main img, #content img, .content img, body img').each((_, e) => {
      const w = parseInt($(e).attr('width') || '0');
      const u = bestSrc($, e, base);
      if (u && (w === 0 || w >= 250) && !/logo|icon|sprite|avatar|banner|badge|flag|payment|enamad|samandehi/i.test(u)) out.images.push(u);
    });
  }
  // Videos / animated media
  $('video source, video[src]').each((_, e) => {
    const u = abs($(e).attr('src'), base);
    if (u) out.images.push(u);
  });
  return out;
}

const dedupe = arr => [...new Set(arr.filter(Boolean))];
const dedupePairs = pairs => {
  const seen = new Set();
  return pairs.filter(([k, v]) => {
    const key = `${k}|${v}`.toLowerCase();
    if (seen.has(key) || !k || !v) return false;
    seen.add(key);
    return true;
  });
};

/** Extracts one product from a page. Returns { product, score } where score (0..100) estimates completeness. */
export function extractProduct(html, url, unit = 'auto') {
  const $ = cheerio.load(html);
  $('script:not([type="application/ld+json"]):not([type="text/x-magento-init"]), style, noscript, svg, iframe').remove();
  const ld = fromJsonLd(jsonLdNodes($), url, unit);
  const meta = fromMeta($, url, unit);
  const plat = fromPlatform($, url, unit);
  const gen = generic($, url, unit);
  const first = (...vals) => vals.find(v => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length));
  const via = [ld.title && 'json-ld', plat.via, meta.title && 'meta', 'heuristic'].filter(Boolean);
  const p = {
    title: fixFa(first(ld.title, plat.title, gen.title, meta.title) || ''),
    model: first(ld.model),
    brand: first(ld.brand, meta.brand),
    sku: first(ld.sku, plat.sku),
    price: first(ld.price, plat.price, meta.price, gen.price),
    priceMax: first(ld.priceMax, plat.priceMax),
    inStock: first(ld.inStock, plat.inStock, meta.inStock),
    description: fixFa(first(plat.description, ld.description, gen.description, meta.description) || ''),
    specs: dedupePairs([...(ld.specs || []), ...(plat.specs || []), ...gen.specs]).slice(0, 80).map(([k, v]) => [fixFa(k), fixFa(v)]),
    features: dedupe(gen.features).slice(0, 30).map(fixFa),
    breadcrumbs: ld.breadcrumbs,
    imageUrls: dedupe([...(ld.images || []), ...(plat.images || []), ...(meta.images || []), ...gen.images]),
    host: new URL(url).hostname,
    via,
  };
  // Strip site name suffixes from titles: "Product | Shop"
  p.title = p.title.replace(/\s*[|\-–—]\s*[^|\-–—]{2,40}$/, m => (p.title.length - m.length > 8 ? '' : m)).trim();
  if (p.description) p.short = oneLine(p.description).slice(0, 220);
  let score = 0;
  if (p.title) score += 30;
  if (p.imageUrls.length) score += 25;
  if (p.price) score += 15;
  if (p.description && p.description.length > 80) score += 15;
  if (p.specs.length >= 3) score += 15;
  return { product: p, score };
}

/** Collects candidate product links from a listing/category page. */
export function extractListing(html, url, linkPattern) {
  const $ = cheerio.load(html);
  const base = new URL(url);
  const links = new Set();
  // JSON-LD ItemList
  for (const n of jsonLdNodes($)) {
    if (isType(n, 'ItemList')) for (const it of asArr(n.itemListElement)) {
      const u = abs(it.url || it.item?.url || it.item?.['@id'] || (typeof it.item === 'string' ? it.item : null), url);
      if (u) links.add(u);
    }
    if (isType(n, 'Product') && n.url) {
      const u = abs(n.url, url);
      if (u) links.add(u);
    }
  }
  const re = linkPattern ? new RegExp(linkPattern, 'i') : /\/(product|products|p|item|shop|kala|mahsol|محصول)[\/-]|\/dkp-|[?&](product_id|pid)=/i;
  const cardSel = '.product a, .products a, [class*=product-card] a, [class*=product-item] a, [class*=productItem] a, li.product a, .product-grid a, .item-product a';
  $(cardSel).each((_, a) => {
    const u = abs($(a).attr('href'), url);
    if (u) links.add(u.split('#')[0]);
  });
  $('a[href]').each((_, a) => {
    const u = abs($(a).attr('href'), url);
    if (u && re.test(decodeURI(new URL(u).pathname + new URL(u).search))) links.add(u.split('#')[0]);
  });
  const keep = u => {
    try {
      const h = new URL(u).hostname.replace(/^www\./, '');
      return h === base.hostname.replace(/^www\./, '') && !/\/(cart|checkout|account|login|wishlist|compare|tag|category|cat)\b|add-to-cart=|\.(jpg|png|pdf|webp)$/i.test(u) && u !== url;
    } catch {
      return false;
    }
  };
  let sameSite = [...links].filter(keep);
  // Card detection for unknown themes: a small block with an image, a price and a link is a product card.
  if (sameSite.length < 3 && !linkPattern) {
    const priceRe = /(\d[\d,٬.]*\s*(تومان|ریال|T|﷼|£|\$|€))|((£|\$|€)\s*\d)|قیمت|price/i;
    $('article, li, div[class]').each((_, el) => {
      const $el = $(el);
      if ($el.find('article, li').length > 0) return; // innermost cards only
      if (!$el.find('img').length) return;
      const text = toLatinDigits($el.text()).replace(/\s+/g, ' ');
      if (text.length > 600 || !priceRe.test(text)) return;
      const hrefs = [...new Set($el.find('a[href]').map((__, a) => abs($(a).attr('href'), url)).get().filter(Boolean))];
      if (hrefs.length && hrefs.length <= 4) sameSite.push(hrefs[0].split('#')[0]);
    });
  }
  sameSite = sameSite.filter(keep);

  // Next page link
  let next =
    abs($('link[rel=next]').attr('href'), url) ||
    abs($('a[rel=next], a.next, .pagination .next a, a.next.page-numbers, li.next a, a[aria-label*="Next"], a[aria-label*="بعد"]').first().attr('href'), url);
  if (next === url) next = null;
  return { links: [...new Set(sameSite)], next };
}

export function extractSitemap(xml) {
  const $ = cheerio.load(xml, { xmlMode: true });
  const locs = $('url > loc').map((_, e) => $(e).text().trim()).get();
  const subs = $('sitemap > loc').map((_, e) => $(e).text().trim()).get();
  return { locs, subs };
}

export function looksLikeProduct(html) {
  return /"@type"\s*:\s*"Product"|og:type"\s+content="product|itemprop="price"|add-to-cart|woocommerce-product-gallery|product-single|data-product_id/i.test(html);
}
