import { useCallback, useEffect, useRef, useState } from 'react';
import type { Media } from '../lib/types';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * One gallery item: images render sharp with zoom-on-hover; GIF-derived videos autoplay silently in a loop
 * (MP4/WebM, ~10x lighter than GIF), pause when scrolled away or tab hidden, and respect reduced-motion.
 */
export function MediaView({ m, alt, onOpen, eager }: { m: Media; alt: string; onOpen?: () => void; eager?: boolean }) {
  const v = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);
  const [origin, setOrigin] = useState<string | null>(null);

  useEffect(() => {
    const el = v.current;
    if (!el) return;
    if (reduced()) {
      el.pause();
      setPaused(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !paused) el.play().catch(() => {});
      else el.pause();
    }, { threshold: 0.35 });
    io.observe(el);
    const vis = () => (document.hidden ? el.pause() : !paused && el.play().catch(() => {}));
    document.addEventListener('visibilitychange', vis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  }, [paused, m.src]);

  if (m.kind === 'video') {
    return (
      <div className="mview">
        <video ref={v} key={m.src} poster={m.poster} muted loop playsInline preload={eager ? 'auto' : 'metadata'} aria-label={alt} onClick={onOpen}>
          {m.webm && <source src={m.webm} type="video/webm" />}
          <source src={m.src} type="video/mp4" />
        </video>
        <button
          type="button"
          className="mview-btn"
          aria-label={paused ? 'پخش' : 'توقف'}
          onClick={() => {
            const el = v.current;
            if (!el) return;
            if (el.paused) {
              el.play().catch(() => {});
              setPaused(false);
            } else {
              el.pause();
              setPaused(true);
            }
          }}
        >
          {paused ? '▶' : '❚❚'}
        </button>
        <span className="mview-tag">انیمیشن محصول</span>
      </div>
    );
  }
  const src = m.kind === 'animated' && reduced() && m.poster ? m.poster : m.src;
  return (
    <div
      className={`mview zoomable${origin ? ' zoomed' : ''}`}
      onPointerMove={e => {
        if (e.pointerType !== 'mouse') return;
        const r = e.currentTarget.getBoundingClientRect();
        setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
      }}
      onPointerLeave={() => setOrigin(null)}
      onClick={onOpen}
    >
      <img src={src} alt={m.alt || alt} loading={eager ? 'eager' : 'lazy'} decoding="async" style={origin ? { transformOrigin: origin } : undefined} width={m.w} height={m.h} />
      {m.kind === 'animated' && <span className="mview-tag">گیف متحرک</span>}
    </div>
  );
}

/** Full-screen viewer: arrows / swipe / Esc, image pinch-like zoom by click, video plays with sound controls. */
export function Lightbox({ items, index, alt, onClose }: { items: Media[]; index: number; alt: string; onClose: () => void }) {
  const [i, setI] = useState(index);
  const [zoom, setZoom] = useState(false);
  const start = useRef<number | null>(null);
  const go = useCallback((d: number) => { setZoom(false); setI(x => (x + d + items.length) % items.length); }, [items.length]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') go(1);
      if (e.key === 'ArrowRight') go(-1);
    };
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', k);
      document.body.style.overflow = prev;
    };
  }, [go, onClose]);
  const m = items[i];
  return (
    <div
      className="lbox"
      role="dialog"
      aria-modal="true"
      aria-label="نمایش تمام‌صفحه"
      onClick={e => e.target === e.currentTarget && onClose()}
      onPointerDown={e => (start.current = e.clientX)}
      onPointerUp={e => {
        if (start.current == null || zoom) return;
        const dx = e.clientX - start.current;
        if (Math.abs(dx) > 60) go(dx > 0 ? 1 : -1);
        start.current = null;
      }}
    >
      <button type="button" className="lbox-x" onClick={onClose} aria-label="بستن">✕</button>
      {items.length > 1 && (
        <>
          <button type="button" className="lbox-nav prev" onClick={() => go(-1)} aria-label="قبلی">›</button>
          <button type="button" className="lbox-nav next" onClick={() => go(1)} aria-label="بعدی">‹</button>
        </>
      )}
      <div className="lbox-stage">
        {m.kind === 'video' ? (
          <video key={m.src} poster={m.poster} autoPlay loop muted playsInline controls>
            {m.webm && <source src={m.webm} type="video/webm" />}
            <source src={m.src} type="video/mp4" />
          </video>
        ) : (
          <img key={m.src} src={m.src} alt={m.alt || alt} className={zoom ? 'z' : ''} onClick={() => setZoom(z => !z)} />
        )}
      </div>
      <div className="lbox-count">{String(i + 1).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d])} / {String(items.length).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d])}</div>
    </div>
  );
}

/** Card hover preview: shows the poster, plays the product animation while hovered (desktop) or on screen (touch). */
export function CardAnim({ anim, alt }: { anim: { kind: 'animated' | 'video' | 'image'; src: string; webm?: string; poster?: string }; alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || reduced()) return;
    const card = el.closest('a, .pcard') as HTMLElement | null;
    const touch = window.matchMedia('(hover: none)').matches;
    if (touch) {
      const io = new IntersectionObserver(([e]) => setOn(e.intersectionRatio > 0.6), { threshold: [0, 0.6, 1] });
      io.observe(el);
      return () => io.disconnect();
    }
    const enter = () => setOn(true);
    const leave = () => setOn(false);
    card?.addEventListener('pointerenter', enter);
    card?.addEventListener('pointerleave', leave);
    return () => {
      card?.removeEventListener('pointerenter', enter);
      card?.removeEventListener('pointerleave', leave);
    };
  }, []);
  useEffect(() => {
    const v = vid.current;
    if (!v) return;
    if (on) v.play().catch(() => {});
    else v.pause();
  }, [on]);
  return (
    <div ref={box} className={`canim${on ? ' on' : ''}`}>
      {anim.poster && <img className="canim-poster" src={anim.poster} alt={alt} loading="lazy" decoding="async" />}
      {anim.kind === 'video' ? (
        <video ref={vid} muted loop playsInline preload="none" poster={anim.poster} aria-hidden>
          {anim.webm && <source src={anim.webm} type="video/webm" />}
          <source src={anim.src} type="video/mp4" />
        </video>
      ) : (
        on && <img className="canim-play" src={anim.src} alt="" aria-hidden />
      )}
      <span className="canim-badge" aria-hidden>
        <i /> انیمیشن
      </span>
    </div>
  );
}
