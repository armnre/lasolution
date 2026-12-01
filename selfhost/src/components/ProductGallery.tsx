import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { drawMech, drawPlaceholder, drawTop } from '../lib/mech';
import type { Product } from '../lib/types';
import { fa, HINT } from '../lib/util';
import { MotionHost } from './Mech';
import { Lightbox, MediaView } from './MediaView';

export type Sel = { angle: number; type: string; color: string; vsel: Record<string, string> };

function viewsOf(p: Product) {
  return (p.media || [])
    .map((m, i) => ['m' + i, m.kind === 'image' ? 'عکس محصول' : 'انیمیشن محصول'])
    .concat((p.photos || [])
    .map((x, i) => ['ph' + i, 'تصویر کاتالوگ ' + x.code]))
    .concat([['mech', 'نقشه حرکت']])
    .concat(p.mech.type === 'hinge' ? [['top', 'نمای لولا']] : [])
    .concat(p.photos?.length || p.media?.length ? [] : [['photo', p.images?.length ? 'عکس‌های محصول' : 'جای تصویر رسمی']]);
}

function render(p: Product, k: string, sel: Sel, labels: boolean) {
  if (/^m\d+$/.test(k)) {
    const m = p.media![+k.slice(1)];
    const src = m.kind === 'image' ? m.src : m.poster || (m.kind === 'animated' ? m.src : '');
    return src ? `<img src="${src}" alt="" loading="lazy">` : drawPlaceholder();
  }
  if (/^ph\d+$/.test(k)) {
    const x = p.photos![+k.slice(2)];
    return labels ? `<img class="phimg" src="${x.src}" alt="${p.name.replace(/"/g, '')} — کد ${x.code}">` : `<img src="${x.src}" alt="" loading="lazy">`;
  }
  if (k === 'mech') return drawMech(p.mech, labels, p.options ? { angle: sel.angle, color: sel.color } : {});
  if (k === 'top') return drawTop(sel.color);
  return drawPlaceholder();
}

function tagOf(p: Product, k: string) {
  if (/^m\d+$/.test(k)) return p.media![+k.slice(1)].kind === 'image' ? 'عکس محصول' : 'انیمیشن محصول';
  if (/^ph\d+$/.test(k)) return 'تصویر کاتالوگ فانتونی · کد ' + p.photos![+k.slice(2)].code;
  if (k === 'mech') return 'نقشه سازوکار و حرکت (طراحی اختصاصی)';
  if (k === 'top') return 'نمای لولا (طراحی اختصاصی)';
  return p.images?.length ? 'عکس‌ها از فروشگاه' : 'تصویر رسمی — در انتظار';
}

export function ProductGallery({ p, sel }: { p: Product; sel: Sel }) {
  const views = viewsOf(p);
  const [view, setView] = useState(p.media?.length ? 'm0' : p.photos?.length ? 'ph0' : 'mech');
  const [lb, setLb] = useState<number | null>(null);
  const isMedia = /^m\d+$/.test(view);
  const svg = useMemo(() => (isMedia ? '' : render(p, view, sel, true)), [p, view, sel, isMedia]);
  return (
    <div className="gallery">
      {isMedia ? (
        <div className="stage media-stage">
          <MediaView m={p.media![+view.slice(1)]} alt={p.name} eager onOpen={() => setLb(+view.slice(1))} />
          <button type="button" className="stage-full" onClick={() => setLb(+view.slice(1))} aria-label="نمایش تمام‌صفحه">⤢</button>
        </div>
      ) : (
        <MotionHost svg={svg} className="stage" tabIndex={0} describedBy="stageHint">
          <span className="tag">{tagOf(p, view)}</span>
        </MotionHost>
      )}
      {lb !== null && p.media?.length ? <Lightbox items={p.media} index={lb} alt={p.name} onClose={() => setLb(null)} /> : null}
      <p className="src" id="stageHint" hidden={isMedia}>
        نشانگر را روی نقشه ببرید (در موبایل لمس کنید) تا {HINT[p.mech.type] ?? 'حرکت'} را ببینید.
      </p>
      <div className="thumbs" role="group" aria-label="تصاویر محصول">
        {views.map(([k, l]) => (
          <button key={k} type="button" aria-label={l} aria-pressed={k === view} onClick={() => setView(k)} className={/^m\d+$/.test(k) && p.media![+k.slice(1)].kind !== 'image' ? 'is-anim' : undefined} dangerouslySetInnerHTML={{ __html: render(p, k, sel, false) }} />
        ))}
      </div>
      {p.photos?.length ? (
        <p className="src">
          تصویر از کاتالوگ رسمی فانتونی:{' '}
          {p.photos.map((x, i) => (
            <span key={i}>
              {i > 0 && '، '}
              <Link to="/series/$ch" params={{ ch: x.ch }}>
                سری {x.ch}، صفحه {fa(x.page)} (کد {x.code})
              </Link>
            </span>
          ))}
        </p>
      ) : null}
      {!p.photos?.length && p.images?.length ? (
        <div className="photos">
          <b style={{ fontSize: 13.5 }}>عکس‌های محصول ({fa(p.images.length)})</b>
          <p className="src">عکس‌های رسمی این محصول در فروشگاه سازنده:</p>
          <div className="plinks">
            {p.images.map((u, i) => (
              <a key={u} href={u} target="_blank" rel="noopener">
                عکس {fa(i + 1)}
              </a>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
