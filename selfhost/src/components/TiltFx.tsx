import { useRouterState } from '@tanstack/react-router';
import { useEffect } from 'react';

const TILT = '.__none';
const REVEAL = '.sec-head,.pcard,.cat,.bcard,.scard,.why>div,.cta-band,.catalogs a';

/** Gives cards a pointer-driven 3D tilt with a spotlight, and fades sections in as they scroll into view. */
export function TiltFx() {
  const path = useRouterState({ select: s => s.location.pathname });

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    let io: IntersectionObserver | null = null;
    const tag = () => {
      document.querySelectorAll<HTMLElement>(TILT).forEach(el => el.classList.add('tilt'));
      const obs = io;
      if (reduce || !obs) return;
      document.querySelectorAll<HTMLElement>(REVEAL).forEach(el => {
        if (el.dataset.rv) return;
        el.dataset.rv = '1';
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.9) return; // already visible: don't hide it
        const sib = el.parentElement ? Array.from(el.parentElement.children).indexOf(el) % 4 : 0;
        el.style.transitionDelay = `${sib * 70}ms`;
        el.classList.add('rv');
        obs.observe(el);
      });
    };
    if (!reduce) {
      io = new IntersectionObserver(
        entries => entries.forEach(e => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io?.unobserve(e.target);
            setTimeout(() => ((e.target as HTMLElement).style.transitionDelay = ''), 1200);
          }
        }),
        { rootMargin: '0px 0px -8% 0px' },
      );
    }
    tag();
    const mo = new MutationObserver(() => tag());
    mo.observe(document.body, { childList: true, subtree: true });

    let active: HTMLElement | null = null;
    const reset = (el: HTMLElement) => {
      el.classList.remove('tilting');
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    };
    const move = (ev: PointerEvent) => {
      const el = (ev.target as Element | null)?.closest<HTMLElement>('.tilt') ?? null;
      if (active && active !== el) reset(active);
      active = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width;
      const y = (ev.clientY - r.top) / r.height;
      el.classList.add('tilting');
      el.style.setProperty('--mx', `${x * 100}%`);
      el.style.setProperty('--my', `${y * 100}%`);
      el.style.setProperty('--ry', `${(x - 0.5) * 10}deg`);
      el.style.setProperty('--rx', `${(0.5 - y) * 8}deg`);
    };
    const leave = () => active && reset(active);
    if (false && fine && !reduce) {
      document.addEventListener('pointermove', move, { passive: true });
      document.addEventListener('pointerleave', leave);
    }
    return () => {
      mo.disconnect();
      io?.disconnect();
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
    };
  }, [path]);

  return null;
}
