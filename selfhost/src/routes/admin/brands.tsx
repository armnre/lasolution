import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Pencil, Plus, Tags, Trash2, UploadCloud } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Label } from '@project/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { deleteBrand, listBrands, saveBrand } from '../../lib/admin/taxonomy.functions';
import { Empty, PageHeader } from '../../admin/ui';
import { fa } from '../../admin/fmt';
import { uploadMedia, errMsg } from '../../admin/site';

const brandsQ = queryOptions({ queryKey: ['brands', 'admin'], queryFn: () => listBrands() });

export const Route = createFileRoute('/admin/brands')({
  loader: ({ context }) => context.queryClient.ensureQueryData(brandsQ),
  component: Brands,
});

type B = Awaited<ReturnType<typeof listBrands>>[number];
type Form = Omit<B, 'n'> & { originalSlug?: string };

function Brands() {
  const { data = [] } = useQuery(brandsQ);
  const [edit, setEdit] = useState<Form | null>(null);
  const [del, setDel] = useState<B | null>(null);
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: (slug: string) => deleteBrand({ data: { slug } }),
    onSuccess: () => { toast.success('حذف شد'); setDel(null); qc.invalidateQueries({ queryKey: ['brands'] }); },
    onError: e => toast.error(errMsg(e)),
  });
  return (
    <div>
      <PageHeader
        title="برندها"
        desc="صفحه معرفی هر برند در سایت"
        actions={<Button onClick={() => setEdit({ slug: '', name: '', fa: '', country: '', founded: null, tagline: '', text: '', mt: '', logo: '', sort: data.length })}><Plus className="size-4" /> برند جدید</Button>}
      />
      {!data.length && <Empty icon={Tags} title="هنوز برندی نیست" />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.map(b => (
          <div key={b.slug} className="flex flex-col rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg border bg-muted/40 font-bold">
                {b.logo ? <img src={b.logo} alt="" className="size-full object-contain p-1" /> : b.name.slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-bold">{b.fa} <span className="text-sm font-normal text-muted-foreground" dir="ltr">{b.name}</span></div>
                <div className="text-xs text-muted-foreground">{[b.country, b.founded && fa(b.founded)].filter(Boolean).join(' · ')}</div>
              </div>
              <span className="num rounded-full bg-muted px-2 py-0.5 text-xs">{fa(b.n)} محصول</span>
            </div>
            <p className="mt-3 line-clamp-2 flex-1 text-sm text-muted-foreground">{b.tagline}</p>
            <div className="mt-3 flex justify-end gap-1">
              <Button variant="ghost" size="sm" onClick={() => setEdit({ ...b, originalSlug: b.slug })}><Pencil className="size-4" /> ویرایش</Button>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDel(b)}><Trash2 className="size-4" /></Button>
            </div>
          </div>
        ))}
      </div>
      {edit && <BrandDialog form={edit} onClose={() => setEdit(null)} />}
      <AlertDialog open={!!del} onOpenChange={o => !o && setDel(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader className="text-right"><AlertDialogTitle>حذف برند «{del?.fa}»؟</AlertDialogTitle><AlertDialogDescription>فقط برند بدون محصول قابل حذف است.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="gap-2"><AlertDialogCancel>انصراف</AlertDialogCancel><AlertDialogAction onClick={() => del && remove.mutate(del.slug)}>حذف</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BrandDialog({ form, onClose }: { form: Form; onClose: () => void }) {
  const [f, setF] = useState(form);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: () => saveBrand({ data: { ...f, sort: f.sort ?? 0 } }),
    onSuccess: () => { toast.success('ذخیره شد'); onClose(); qc.invalidateQueries({ queryKey: ['brands'] }); qc.invalidateQueries({ queryKey: ['products'] }); },
    onError: e => toast.error(errMsg(e)),
  });
  const logo = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const m = await uploadMedia(file, 'brands', f.name);
      setF(p => ({ ...p, logo: m.src }));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="text-right"><DialogTitle>{form.originalSlug ? 'ویرایش برند' : 'برند جدید'}</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5"><Label>نام لاتین</Label><Input dir="ltr" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>نام فارسی</Label><Input value={f.fa} onChange={e => setF({ ...f, fa: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>نامک</Label><Input dir="ltr" value={f.slug} placeholder="auto" onChange={e => setF({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} /></div>
          <div className="space-y-1.5"><Label>کشور</Label><Input value={f.country} onChange={e => setF({ ...f, country: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>سال تأسیس</Label><Input type="number" dir="ltr" value={f.founded ?? ''} onChange={e => setF({ ...f, founded: Number(e.target.value) || null })} /></div>
          <div className="space-y-1.5"><Label>ترتیب</Label><Input type="number" dir="ltr" value={f.sort} onChange={e => setF({ ...f, sort: Number(e.target.value) || 0 })} /></div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>لوگو</Label>
            <div className="flex items-center gap-3">
              <div className="grid size-14 place-items-center overflow-hidden rounded-lg border bg-muted/30">{f.logo ? <img src={f.logo} alt="" className="size-full object-contain p-1" /> : '—'}</div>
              <Button asChild variant="outline" size="sm" disabled={busy}>
                <label className="cursor-pointer"><UploadCloud className="size-4" /> {busy ? 'در حال آپلود…' : 'آپلود لوگو'}<input type="file" accept="image/*" className="hidden" onChange={e => logo(e.target.files?.[0])} /></label>
              </Button>
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2"><Label>شعار کوتاه</Label><Input value={f.tagline} onChange={e => setF({ ...f, tagline: e.target.value })} /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label>معرفی کامل</Label><Textarea rows={7} value={f.text} onChange={e => setF({ ...f, text: e.target.value })} /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label>عنوان صفحه (سئو)</Label><Input value={f.mt} onChange={e => setF({ ...f, mt: e.target.value })} /></div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>انصراف</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || f.name.trim().length < 2 || !f.fa.trim()}>ذخیره</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
