import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { InquiryForm, type InquiryCtx } from './InquiryForm';

const Ctx = createContext<(ctx: InquiryCtx) => void>(() => {});
export const useInquiryModal = () => useContext(Ctx);

export function InquiryModalProvider({ children }: { children: ReactNode }) {
  const [ctx, setCtx] = useState<InquiryCtx | null>(null);
  const [key, setKey] = useState(0);
  const last = useRef<HTMLElement | null>(null);
  const open = useCallback((c: InquiryCtx) => {
    last.current = document.activeElement as HTMLElement;
    setCtx(c);
    setKey(k => k + 1);
  }, []);
  const close = useCallback(() => {
    setCtx(null);
    last.current?.focus();
  }, []);
  useEffect(() => {
    if (!ctx) return;
    document.getElementById('inqName')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [ctx, close]);

  return (
    <Ctx.Provider value={open}>
      {children}
      {ctx && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle" onClick={e => e.target === e.currentTarget && close()}>
          <div className="box">
            <div className="mh">
              <div>
                <div className="eyebrow">استعلام قیمت</div>
                <h2 id="modalTitle">درخواست قیمت روز</h2>
              </div>
              <button className="x" type="button" onClick={close} aria-label="بستن">
                ✕
              </button>
            </div>
            <InquiryForm key={key} ctx={ctx} onDone={() => toast('درخواست ثبت شد')} />
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
