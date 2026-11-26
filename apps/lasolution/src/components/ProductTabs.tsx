import { useRef, useState } from 'react';
import type { Product } from '../lib/types';

const TABS = [
  ['desc', 'توضیحات'],
  ['spec', 'مشخصات فنی'],
  ['inst', 'انتخاب و نصب'],
  ['faq', 'پرسش‌های متداول'],
] as const;

export function ProductTabs({ p, maint }: { p: Product; maint: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('desc');
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const go = (i: number) => {
    const n = (i + TABS.length) % TABS.length;
    setTab(TABS[n][0]);
    refs.current[n]?.focus();
  };
  return (
    <div className="tabs">
      <div className="tablist" role="tablist" aria-label="اطلاعات محصول">
        {TABS.map(([k, l], i) => (
          <button
            key={k}
            ref={el => { refs.current[i] = el; }}
            role="tab"
            id={`t-${k}`}
            aria-controls={`p-${k}`}
            aria-selected={tab === k}
            tabIndex={tab === k ? 0 : -1}
            onClick={() => setTab(k)}
            onKeyDown={e => {
              if (e.key === 'ArrowLeft') { e.preventDefault(); go(i + 1); }
              if (e.key === 'ArrowRight') { e.preventDefault(); go(i - 1); }
            }}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === 'desc' && (
        <div className="tabpanel" role="tabpanel" id="p-desc" aria-labelledby="t-desc">
          <p>{p.intro}</p>
          <h3>کاربرد</h3>
          <p>{p.use}</p>
          <h3>ویژگی‌ها</h3>
          <ul>{p.features.map((f, i) => <li key={i}>{f}</li>)}</ul>
        </div>
      )}
      {tab === 'spec' && (
        <div className="tabpanel" role="tabpanel" id="p-spec" aria-labelledby="t-spec">
          <div className="tblwrap">
            <table className="spec num">
              <tbody>
                {p.specs.map((s, i) => (
                  <tr key={i}><th scope="row">{s[0]}</th><td>{s[1]}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {p.gaps && <p className="src" style={{ marginTop: 12 }}>مشخصاتی که در منبع رسمی نیامده ({p.gaps}) پس از دریافت دیتاشیت تأمین‌کننده اضافه می‌شود.</p>}
        </div>
      )}
      {tab === 'inst' && (
        <div className="tabpanel" role="tabpanel" id="p-inst" aria-labelledby="t-inst">
          <h3>راهنمای انتخاب</h3>
          <p>{p.guide}</p>
          <h3>نگهداری</h3>
          <p>{maint}</p>
        </div>
      )}
      {tab === 'faq' && (
        <div className="tabpanel faq" role="tabpanel" id="p-faq" aria-labelledby="t-faq">
          {p.faq.map((f, i) => (
            <details key={i}><summary>{f[0]}</summary><p>{f[1]}</p></details>
          ))}
        </div>
      )}
    </div>
  );
}
