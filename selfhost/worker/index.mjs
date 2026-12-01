// LAsolution scraper worker. Runs as its own systemd service (lasolution-worker) so heavy work —
// fetching pages, a headless browser, image/video conversion — never slows the website.
// Jobs come from the scrape_jobs table (queued by the admin panel); results go to scrape_items.
import pg from 'pg';
import { join } from 'node:path';
import { extractListing, extractProduct, extractSitemap, looksLikeProduct } from './extract.mjs';
import { download, hasFfmpeg, processMedia } from './media.mjs';

const UPLOAD_DIR = process.env.UPLOAD_DIR || '/srv/sites/lasolution/shared/uploads';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let stopping = false;

// ---------------------------------------------------------------- headless browser (optional)
let browser = null;
async function getBrowser() {
  if (browser) return browser;
  const path = process.env.CHROMIUM_PATH;
  if (!path) return null;
  try {
    const { default: puppeteer } = await import('puppeteer-core');
    browser = await puppeteer.launch({
      executablePath: path,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-first-run', '--no-zygote', '--mute-audio'],
    });
    return browser;
  } catch (e) {
    console.error('browser launch failed:', e.message);
    return null;
  }
}
async function closeBrowser() {
  if (browser) await browser.close().catch(() => {});
  browser = null;
}

async function renderPage(url) {
  const b = await getBrowser();
  if (!b) return null;
  const page = await b.newPage();
  try {
    await page.setUserAgent(UA);
    await page.setExtraHTTPHeaders({ 'accept-language': 'fa-IR,fa;q=0.9,en;q=0.8' });
    await page.setRequestInterception(true);
    page.on('request', r => (['font', 'media'].includes(r.resourceType()) ? r.abort() : r.continue()));
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 45_000 });
    // trigger lazy galleries
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 700) {
        window.scrollTo(0, y);
        await new Promise(r => setTimeout(r, 120));
      }
    });
    await sleep(600);
    return await page.content();
  } finally {
    await page.close().catch(() => {});
  }
}

// ---------------------------------------------------------------- HTTP
async function fetchText(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 30_000);
  try {
    const res = await fetch(url, {
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', 'accept-language': 'fa-IR,fa;q=0.9,en;q=0.8' },
      redirect: 'follow',
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 12 * 1024 * 1024) throw new Error('page too large');
    const ct = res.headers.get('content-type') || '';
    const cs = (ct.match(/charset=([^;]+)/i)?.[1] || 'utf-8').trim().toLowerCase();
    let text;
    try {
      text = new TextDecoder(cs).decode(buf);
    } catch {
      text = buf.toString('utf8');
    }
    return { text, finalUrl: res.url || url, contentType: ct };
  } finally {
    clearTimeout(t);
  }
}

const isSpaShell = html => {
  const body = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return body.length < 1500 || /id="(root|app|__next|__nuxt)"\s*>\s*<\/div>/.test(html);
};

async function getPage(url, render, log) {
  if (render === 'always') {
    const html = await renderPage(url);
    if (html) return { html, finalUrl: url, rendered: true };
    log(`مرورگر در دسترس نیست؛ دریافت عادی ${url}`);
  }
  const r = await fetchText(url);
  if (render === 'auto' && /html/i.test(r.contentType) && isSpaShell(r.text)) {
    const html = await renderPage(url);
    if (html) return { html, finalUrl: r.finalUrl, rendered: true };
  }
  return { html: r.text, finalUrl: r.finalUrl, rendered: false, contentType: r.contentType };
}

// ---------------------------------------------------------------- job processing
async function appendLog(jobId, line) {
  const stamp = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Tehran' });
  await pool.query(`UPDATE scrape_jobs SET log = right(log || $2, 20000) WHERE id=$1`, [jobId, `[${stamp}] ${line}\n`]);
}

async function isCancelled(jobId) {
  const { rows } = await pool.query('SELECT status FROM scrape_jobs WHERE id=$1', [jobId]);
  return !rows[0] || rows[0].status === 'cancelled';
}

async function saveMedia(jobId, product, opts, pageUrl, log) {
  const media = [];
  if (!opts.downloadMedia) {
    return product.imageUrls.slice(0, opts.maxImages).map(src => ({ kind: /\.gif(\?|$)/i.test(src) ? 'animated' : /\.(mp4|webm)(\?|$)/i.test(src) ? 'video' : 'image', src, alt: product.title }));
  }
  const dir = join(UPLOAD_DIR, 'scraped', String(jobId));
  const seen = new Set();
  for (const src of product.imageUrls) {
    if (media.length >= opts.maxImages) break;
    try {
      const buf = await download(src, pageUrl);
      if (buf.length < 2500) continue; // icons, spacers
      const m = await processMedia(buf, dir, `/uploads/scraped/${jobId}`, { alt: product.title, name: src });
      if (!m || seen.has(m.src)) continue;
      if (m.kind === 'image' && m.w && m.h && (m.w < 200 || m.h < 200)) continue;
      seen.add(m.src);
      media.push(m);
    } catch (e) {
      await log(`تصویر ${src.slice(0, 120)} دریافت نشد: ${e.message}`);
    }
  }
  return media;
}

async function scrapeProduct(job, url, opts, log) {
  const exists = await pool.query('SELECT 1 FROM scrape_items WHERE job_id=$1 AND url=$2', [job.id, url]);
  if (exists.rows.length) return;
  try {
    let page = await getPage(url, opts.render, log);
    let { product, score } = extractProduct(page.html, page.finalUrl, opts.priceUnit);
    if (score < 45 && !page.rendered && opts.render === 'auto') {
      const html = await renderPage(url);
      if (html) {
        const again = extractProduct(html, url, opts.priceUnit);
        if (again.score > score) ({ product, score } = again);
      }
    }
    if (!product.title) throw new Error('عنوان محصول پیدا نشد');
    const media = await saveMedia(job.id, product, opts, page.finalUrl, log);
    const { imageUrls: _i, ...rest } = product;
    const data = { ...rest, media, score };
    const dup = await pool.query('SELECT slug FROM products WHERE source_url=$1 LIMIT 1', [url]);
    await pool.query(
      `INSERT INTO scrape_items (job_id, url, status, data, product_slug) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (job_id, url) DO NOTHING`,
      [job.id, url, dup.rows.length ? 'duplicate' : 'pending', JSON.stringify(data), dup.rows[0]?.slug ?? null],
    );
    await log(`✓ ${product.title.slice(0, 80)} — ${media.length} رسانه، امتیاز ${score}`);
  } catch (e) {
    await pool.query(`INSERT INTO scrape_items (job_id, url, status, error) VALUES ($1,$2,'failed',$3) ON CONFLICT (job_id, url) DO NOTHING`, [job.id, url, String(e.message).slice(0, 500)]);
    await log(`✗ ${url} — ${e.message}`);
  }
  await pool.query(`UPDATE scrape_jobs SET processed = processed + 1 WHERE id=$1`, [job.id]);
}

async function collectFromSitemap(url, opts, log) {
  const out = [];
  const queue = [url];
  const re = opts.linkPattern ? new RegExp(opts.linkPattern, 'i') : null;
  while (queue.length && out.length < opts.maxItems) {
    const u = queue.shift();
    const { text } = await fetchText(u);
    const { locs, subs } = extractSitemap(text);
    for (const s of subs) if (/product/i.test(s) || !re) queue.push(s);
    for (const l of locs) if (!re || re.test(decodeURI(l))) out.push(l);
    await log(`نقشه سایت ${u}: ${locs.length} آدرس`);
  }
  return out.slice(0, opts.maxItems);
}

async function collectFromListing(firstHtml, url, opts, log) {
  const links = new Set();
  let html = firstHtml;
  let pageUrl = url;
  for (let p = 0; p < opts.maxPages && links.size < opts.maxItems; p++) {
    const { links: found, next } = extractListing(html, pageUrl, opts.linkPattern);
    found.forEach(l => links.add(l));
    await log(`صفحه فهرست ${p + 1}: ${found.length} لینک محصول`);
    if (!next || links.size >= opts.maxItems) break;
    await sleep(opts.delayMs);
    pageUrl = next;
    html = (await getPage(next, opts.render, log)).html;
  }
  return [...links].slice(0, opts.maxItems);
}

async function runJob(job) {
  const opts = { maxItems: 50, maxPages: 5, render: 'auto', downloadMedia: true, maxImages: 10, priceUnit: 'auto', delayMs: 600, ...job.options };
  const log = line => appendLog(job.id, line);
  await log(`شروع: ${job.url} (حالت ${job.mode})${hasFfmpeg() ? '' : ' — ffmpeg نصب نیست؛ گیف‌ها به WebP متحرک تبدیل می‌شوند'}`);
  let mode = job.mode;
  let urls = [];
  if (mode === 'sitemap' || (mode === 'auto' && /\.xml(\?|$)/i.test(job.url))) {
    urls = await collectFromSitemap(job.url, opts, log);
  } else {
    const first = await getPage(job.url, opts.render, log);
    if (mode === 'auto') {
      const { score } = extractProduct(first.html, first.finalUrl, opts.priceUnit);
      const { links } = extractListing(first.html, first.finalUrl, opts.linkPattern);
      mode = score >= 55 && looksLikeProduct(first.html) && links.length < 40 ? 'single' : 'listing';
      await log(`تشخیص خودکار: ${mode === 'single' ? 'صفحه یک محصول' : 'صفحه فهرست محصولات'}`);
    }
    urls = mode === 'single' ? [first.finalUrl] : await collectFromListing(first.html, first.finalUrl, opts, log);
  }
  await pool.query('UPDATE scrape_jobs SET found=$2 WHERE id=$1', [job.id, urls.length]);
  if (!urls.length) throw new Error('هیچ لینک محصولی پیدا نشد. الگوی لینک را مشخص کنید یا حالت مرورگر را روشن کنید.');
  for (const u of urls) {
    if (stopping || (await isCancelled(job.id))) {
      await log('متوقف شد');
      return;
    }
    await scrapeProduct(job, u, opts, log);
    await sleep(opts.delayMs);
  }
  await log('پایان');
}

async function claim() {
  const { rows } = await pool.query(
    `UPDATE scrape_jobs SET status='running', started_at=now()
     WHERE id = (SELECT id FROM scrape_jobs WHERE status='queued' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1)
     RETURNING *`,
  );
  return rows[0];
}

async function loop() {
  await pool.query(`UPDATE scrape_jobs SET status='queued' WHERE status='running'`); // crash recovery
  const listener = await pool.connect();
  let wake = () => {};
  listener.on('notification', () => wake());
  await listener.query('LISTEN lasolution_scrape');
  console.log(`worker ready (ffmpeg: ${hasFfmpeg()}, browser: ${process.env.CHROMIUM_PATH ? 'yes' : 'no'})`);
  while (!stopping) {
    const job = await claim().catch(e => (console.error(e), null));
    if (!job) {
      await new Promise(r => {
        wake = r;
        setTimeout(r, 10_000);
      });
      continue;
    }
    try {
      await runJob(job);
      await pool.query(`UPDATE scrape_jobs SET status = CASE WHEN status='cancelled' THEN 'cancelled' ELSE 'done' END, finished_at=now() WHERE id=$1`, [job.id]);
    } catch (e) {
      console.error('job failed', job.id, e);
      await appendLog(job.id, `خطا: ${e.message}`).catch(() => {});
      await pool.query(`UPDATE scrape_jobs SET status='failed', error=$2, finished_at=now() WHERE id=$1`, [job.id, String(e.message).slice(0, 1000)]);
    } finally {
      await closeBrowser();
    }
  }
  listener.release();
}

for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => {
  stopping = true;
  setTimeout(() => process.exit(0), 8000).unref();
});

loop()
  .then(() => pool.end())
  .catch(e => {
    console.error(e);
    process.exit(1);
  });
