import { useRef, useState } from 'react';
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, rectSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { toast } from 'sonner';
import { Film, GripVertical, ImagePlay, Loader2, Star, Trash2, UploadCloud } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import type { Media } from '../../lib/types';
import { uploadMedia } from '../site';
import { fa } from '../fmt';

const KIND = { image: 'عکس', animated: 'گیف متحرک', video: 'ویدیو / گیف بهینه' } as const;

export function MediaManager({ value, onChange, alt }: { value: Media[]; onChange: (m: Media[]) => void; alt: string }) {
  const [busy, setBusy] = useState(0);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const upload = async (files: FileList | File[]) => {
    const list = Array.from(files);
    setBusy(b => b + list.length);
    let added: Media[] = [];
    await Promise.all(
      list.map(async f => {
        try {
          const m = await uploadMedia(f, 'products', alt);
          added = [...added, m];
        } catch (e) {
          toast.error(`${f.name}: ${(e as Error).message}`);
        } finally {
          setBusy(b => b - 1);
        }
      }),
    );
    if (added.length) {
      onChange([...value, ...added]);
      toast.success(`${fa(added.length)} فایل اضافه شد`);
    }
  };

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = value.findIndex(m => m.src === e.active.id);
    const to = value.findIndex(m => m.src === e.over!.id);
    onChange(arrayMove(value, from, to));
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={e => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={e => {
          e.preventDefault();
          setOver(false);
          if (e.dataTransfer.files.length) upload(e.dataTransfer.files);
        }}
        onClick={() => input.current?.click()}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition ${over ? 'border-primary bg-primary/5' : 'hover:border-primary/50 hover:bg-muted/40'}`}
      >
        {busy ? <Loader2 className="size-8 animate-spin text-primary" /> : <UploadCloud className="size-8 text-muted-foreground" />}
        <div className="font-medium">{busy ? `در حال پردازش ${fa(busy)} فایل…` : 'فایل‌ها را اینجا رها کنید یا کلیک کنید'}</div>
        <p className="max-w-md text-xs text-muted-foreground">
          عکس (JPG/PNG/WebP/AVIF)، گیف متحرک یا ویدیو (MP4/WebM) — حداکثر ۶۰ مگابایت. گیف‌ها خودکار به ویدیوی MP4/WebM فوق‌سبک با فریم پوستر تبدیل می‌شوند و عکس‌ها به WebP بهینه.
        </p>
        <input ref={input} type="file" multiple accept="image/*,video/mp4,video/webm,video/quicktime" className="hidden" onChange={e => e.target.files && upload(e.target.files)} />
      </div>

      {value.length > 0 && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={value.map(m => m.src)} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {value.map((m, i) => (
                <Tile
                  key={m.src}
                  m={m}
                  first={i === 0}
                  onAlt={a => onChange(value.map(x => (x.src === m.src ? { ...x, alt: a } : x)))}
                  onCover={() => onChange([m, ...value.filter(x => x.src !== m.src)])}
                  onDelete={() => onChange(value.filter(x => x.src !== m.src))}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
      <p className="text-xs text-muted-foreground">با کشیدن کارت‌ها ترتیب نمایش را عوض کنید. اولین مورد تصویر شاخص کارت محصول است؛ اگر گیف/ویدیو داشته باشد، با رفتن نشانگر روی کارت پخش می‌شود.</p>
    </div>
  );
}

function Tile({ m, first, onAlt, onCover, onDelete }: { m: Media; first: boolean; onAlt: (a: string) => void; onCover: () => void; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: m.src });
  const Icon = m.kind === 'video' ? Film : m.kind === 'animated' ? ImagePlay : null;
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`overflow-hidden rounded-xl border bg-card shadow-sm ${isDragging ? 'z-10 ring-2 ring-primary' : ''} ${first ? 'ring-1 ring-primary/50' : ''}`}
    >
      <div className="relative aspect-square bg-[repeating-conic-gradient(hsl(var(--muted))_0_25%,transparent_0_50%)] bg-[length:16px_16px]">
        {m.kind === 'video' ? (
          <video src={m.src} poster={m.poster} muted loop playsInline autoPlay className="size-full object-contain" />
        ) : (
          <img src={m.src} alt={m.alt ?? ''} className="size-full object-contain" loading="lazy" />
        )}
        <button {...attributes} {...listeners} className="absolute right-1.5 top-1.5 cursor-grab rounded-md bg-black/55 p-1 text-white active:cursor-grabbing" aria-label="جابجایی">
          <GripVertical className="size-4" />
        </button>
        {first && <span className="absolute left-1.5 top-1.5 rounded-md bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground">شاخص</span>}
        {Icon && (
          <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
            <Icon className="size-3" /> {KIND[m.kind]}
          </span>
        )}
      </div>
      <div className="space-y-1.5 p-2">
        <Input value={m.alt ?? ''} onChange={e => onAlt(e.target.value)} placeholder="متن جایگزین (سئو)" className="h-8 text-xs" />
        <div className="flex justify-between">
          <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={first} onClick={onCover}><Star className="size-3.5" /> شاخص</Button>
          <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs text-destructive" onClick={onDelete}><Trash2 className="size-3.5" /> حذف</Button>
        </div>
      </div>
    </div>
  );
}
