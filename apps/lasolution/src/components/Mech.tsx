import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { bindMotion, drawMech } from '../lib/mech';
import type { Mech } from '../lib/types';

/** Hover/touch host that plays the mechanism animation of the SVG inside it. */
export function MotionHost({
  svg,
  className,
  children,
  tabIndex,
  describedBy,
}: {
  svg: string;
  className?: string;
  children?: ReactNode;
  tabIndex?: number;
  describedBy?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => bindMotion(ref.current), [svg]);
  return (
    <div ref={ref} className={`motion ${className ?? ''}`} tabIndex={tabIndex} aria-describedby={describedBy}>
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: svg }} />
      {children}
    </div>
  );
}

/** Static mechanism drawing (thumbnails, cart rows). */
export function MechStatic({ mech, override }: { mech: Mech; override?: Record<string, unknown> }) {
  const html = useMemo(() => drawMech(mech, false, override ?? {}), [mech, override]);
  return <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Card image: draws the mechanism only once it scrolls near the viewport. */
export function useNearViewport<T extends Element>(eager: boolean) {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(eager);
  useEffect(() => {
    if (near || !ref.current) return;
    if (!('IntersectionObserver' in window)) return setNear(true);
    const io = new IntersectionObserver(
      es => {
        if (es.some(e => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);
  return { ref, near };
}
