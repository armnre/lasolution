import { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';

const move = <T,>(arr: T[], i: number, d: number) => {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const out = arr.slice();
  [out[i], out[j]] = [out[j], out[i]];
  return out;
};

export function ListEditor({ value, onChange, placeholder, add = 'افزودن مورد' }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; add?: string }) {
  const [draft, setDraft] = useState('');
  const push = () => {
    const t = draft.trim();
    if (!t) return;
    onChange([...value, t]);
    setDraft('');
  };
  return (
    <div className="space-y-2">
      {value.map((v, i) => (
        <div key={i} className="group flex items-start gap-2">
          <GripVertical className="mt-2.5 size-4 shrink-0 text-muted-foreground/50" />
          <Textarea rows={1} value={v} onChange={e => onChange(value.map((x, j) => (j === i ? e.target.value : x)))} className="min-h-9 resize-y py-2" />
          <RowTools onUp={() => onChange(move(value, i, -1))} onDown={() => onChange(move(value, i, 1))} onDel={() => onChange(value.filter((_, j) => j !== i))} />
        </div>
      ))}
      <div className="flex gap-2">
        <Input value={draft} onChange={e => setDraft(e.target.value)} placeholder={placeholder} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), push())} />
        <Button type="button" variant="outline" onClick={push}><Plus className="size-4" /> {add}</Button>
      </div>
    </div>
  );
}

export function PairEditor({
  value,
  onChange,
  k = 'عنوان',
  v = 'مقدار',
  long,
}: {
  value: [string, string][];
  onChange: (v: [string, string][]) => void;
  k?: string;
  v?: string;
  long?: boolean;
}) {
  const set = (i: number, side: 0 | 1, t: string) => onChange(value.map((p, j) => (j === i ? ((side ? [p[0], t] : [t, p[1]]) as [string, string]) : p)));
  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <div className={`hidden gap-2 px-6 text-xs text-muted-foreground sm:grid ${long ? 'grid-cols-1' : 'grid-cols-[1fr_1.4fr]'}`}>
          {!long && <><span>{k}</span><span>{v}</span></>}
        </div>
      )}
      {value.map((p, i) => (
        <div key={i} className="flex items-start gap-2 rounded-lg border bg-muted/20 p-2">
          <span className="num mt-2 w-5 shrink-0 text-center text-xs text-muted-foreground">{i + 1}</span>
          <div className={`grid flex-1 gap-2 ${long ? '' : 'sm:grid-cols-[1fr_1.4fr]'}`}>
            <Input value={p[0]} placeholder={k} onChange={e => set(i, 0, e.target.value)} className="bg-card" />
            {long ? (
              <Textarea value={p[1]} placeholder={v} rows={3} onChange={e => set(i, 1, e.target.value)} className="bg-card" />
            ) : (
              <Input value={p[1]} placeholder={v} onChange={e => set(i, 1, e.target.value)} className="bg-card" />
            )}
          </div>
          <RowTools onUp={() => onChange(move(value, i, -1))} onDown={() => onChange(move(value, i, 1))} onDel={() => onChange(value.filter((_, j) => j !== i))} />
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...value, ['', '']])}>
        <Plus className="size-4" /> افزودن ردیف
      </Button>
    </div>
  );
}

function RowTools({ onUp, onDown, onDel }: { onUp: () => void; onDown: () => void; onDel: () => void }) {
  return (
    <div className="flex shrink-0 items-center">
      <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onUp} aria-label="بالا"><ArrowUp className="size-3.5" /></Button>
      <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onDown} aria-label="پایین"><ArrowDown className="size-3.5" /></Button>
      <Button type="button" variant="ghost" size="icon" className="size-8 text-destructive" onClick={onDel} aria-label="حذف"><Trash2 className="size-3.5" /></Button>
    </div>
  );
}
