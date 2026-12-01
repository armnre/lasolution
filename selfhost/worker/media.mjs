// Media pipeline shared by the scraper and the admin upload endpoint.
//  - still images  -> WebP (max 1600 px, quality 82)
//  - GIF / animated WebP -> MP4 (H.264, plays everywhere, ~10x smaller than GIF) + WebM (VP9) when ffmpeg exists,
//                           plus an animated-WebP fallback and a poster frame; without ffmpeg -> animated WebP + poster
//  - MP4 / WebM / MOV -> kept (re-muxed to MP4 with faststart when ffmpeg exists) + poster frame
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

sharp.cache(false);
sharp.concurrency(2);

let ffmpegChecked = null;
export function hasFfmpeg() {
  if (ffmpegChecked !== null) return ffmpegChecked;
  const bin = process.env.FFMPEG_PATH || 'ffmpeg';
  try {
    ffmpegChecked = spawnSync(bin, ['-version'], { timeout: 5000 }).status === 0;
  } catch {
    ffmpegChecked = false;
  }
  return ffmpegChecked;
}

function ff(args, timeout = 120_000) {
  const r = spawnSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { timeout });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${String(r.stderr || '').slice(0, 300)}`);
}

const VIDEO_EXT = /\.(mp4|webm|mov|m4v)$/i;

function sniff(buf) {
  const h = buf.subarray(0, 16);
  if (h.subarray(0, 3).toString() === 'GIF') return 'gif';
  if (h.subarray(0, 4).toString() === 'RIFF' && h.subarray(8, 12).toString() === 'WEBP') return 'webp';
  if (h[0] === 0xff && h[1] === 0xd8) return 'jpg';
  if (h.subarray(1, 4).toString() === 'PNG') return 'png';
  if (h.subarray(4, 8).toString() === 'ftyp') return /avif|avis/.test(h.subarray(8, 12).toString()) ? 'avif' : 'mp4';
  if (h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3) return 'webm';
  if (/^\s*<(\?xml|svg)/i.test(buf.subarray(0, 100).toString())) return 'svg';
  return null;
}

/**
 * Processes one media file.
 * @param {Buffer} buf file contents
 * @param {string} outDir absolute directory to write into (created if missing)
 * @param {string} publicPrefix URL prefix that maps to outDir (e.g. "/uploads/products")
 * @param {{alt?: string, name?: string}} opts
 * @returns {Promise<{kind:'image'|'animated'|'video', src:string, webm?:string, poster?:string, w?:number, h?:number, alt?:string} | null>}
 */
export async function processMedia(buf, outDir, publicPrefix, opts = {}) {
  const type = sniff(buf) || (VIDEO_EXT.test(opts.name || '') ? 'mp4' : null);
  if (!type) throw new Error('نوع فایل پشتیبانی نمی‌شود');
  await mkdir(outDir, { recursive: true });
  const id = createHash('sha1').update(buf).digest('hex').slice(0, 16);
  const url = f => `${publicPrefix}/${f}`;
  const alt = opts.alt;

  if (type === 'svg') {
    // SVGs can carry scripts; rasterise them instead of serving as-is.
    const img = sharp(buf, { density: 200 }).resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true });
    const out = await img.webp({ quality: 88 }).toBuffer({ resolveWithObject: true });
    await writeFile(join(outDir, `${id}.webp`), out.data);
    return { kind: 'image', src: url(`${id}.webp`), w: out.info.width, h: out.info.height, alt };
  }

  if (type === 'mp4' || type === 'webm') {
    const tmp = join(outDir, `${id}.src.${type}`);
    await writeFile(tmp, buf);
    if (!hasFfmpeg()) {
      await rename(tmp, join(outDir, `${id}.${type}`));
      return { kind: 'video', src: url(`${id}.${type}`), alt };
    }
    try {
      ff(['-i', tmp, '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-vf', "scale='min(1280,iw)':-2", '-movflags', '+faststart', join(outDir, `${id}.mp4`)]);
      ff(['-ss', '0.5', '-i', tmp, '-frames:v', '1', '-vf', "scale='min(1280,iw)':-2", join(outDir, `${id}.poster.png`)]);
      const poster = await sharp(join(outDir, `${id}.poster.png`)).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
      await writeFile(join(outDir, `${id}.poster.webp`), poster.data);
      await rm(join(outDir, `${id}.poster.png`), { force: true });
      return { kind: 'video', src: url(`${id}.mp4`), poster: url(`${id}.poster.webp`), w: poster.info.width, h: poster.info.height, alt };
    } finally {
      await rm(tmp, { force: true });
    }
  }

  const meta = await sharp(buf, { animated: true }).metadata();
  const animated = (meta.pages ?? 1) > 1;

  if (!animated) {
    const out = await sharp(buf)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82, effort: 5 })
      .toBuffer({ resolveWithObject: true });
    await writeFile(join(outDir, `${id}.webp`), out.data);
    return { kind: 'image', src: url(`${id}.webp`), w: out.info.width, h: out.info.height, alt };
  }

  // Animated GIF / WebP
  const posterBuf = await sharp(buf, { pages: 1 }).resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  await writeFile(join(outDir, `${id}.poster.webp`), posterBuf.data);
  const animWebp = await sharp(buf, { animated: true, limitInputPixels: 268402689 })
    .resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 75, effort: 4, loop: 0 })
    .toBuffer();
  await writeFile(join(outDir, `${id}.anim.webp`), animWebp);
  const base = { poster: url(`${id}.poster.webp`), w: posterBuf.info.width, h: posterBuf.info.height, alt };
  if (!hasFfmpeg()) return { kind: 'animated', src: url(`${id}.anim.webp`), ...base };

  const tmp = join(outDir, `${id}.src.${type}`);
  // ffmpeg cannot decode animated WebP; feed it the GIF, or re-encode the WebP to GIF first.
  await writeFile(tmp, type === 'gif' ? buf : await sharp(buf, { animated: true }).gif().toBuffer());
  try {
    const vf = "fps=30,scale='trunc(min(1280,iw)/2)*2':-2:flags=lanczos";
    ff(['-i', tmp, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-pix_fmt', 'yuv420p', '-vf', vf, '-movflags', '+faststart', join(outDir, `${id}.mp4`)]);
    let webm;
    try {
      ff(['-i', tmp, '-an', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '36', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4', '-vf', vf, join(outDir, `${id}.webm`)], 180_000);
      const [a, b] = await Promise.all([stat(join(outDir, `${id}.mp4`)), stat(join(outDir, `${id}.webm`))]);
      if (b.size < a.size) webm = url(`${id}.webm`);
      else await rm(join(outDir, `${id}.webm`), { force: true });
    } catch {
      /* VP9 optional */
    }
    return { kind: 'video', src: url(`${id}.mp4`), webm, ...base, anim: url(`${id}.anim.webp`) };
  } catch (e) {
    console.error('gif->mp4 failed, using animated webp', e.message);
    return { kind: 'animated', src: url(`${id}.anim.webp`), ...base };
  } finally {
    await rm(tmp, { force: true });
  }
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

/** Downloads a remote media URL with size/time limits. */
export async function download(url, referer, maxBytes = 40 * 1024 * 1024) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 45_000);
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA, referer: referer || url, accept: 'image/avif,image/webp,image/*,video/*,*/*;q=0.8' }, signal: ctrl.signal, redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const len = Number(res.headers.get('content-length') || 0);
    if (len > maxBytes) throw new Error('file too large');
    const chunks = [];
    let size = 0;
    for await (const c of res.body) {
      size += c.length;
      if (size > maxBytes) throw new Error('file too large');
      chunks.push(c);
    }
    return Buffer.concat(chunks);
  } finally {
    clearTimeout(t);
  }
}

export { readFile };
