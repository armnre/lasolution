import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { errMsg } from '../../admin/site';
import { FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Label } from '@project/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { deleteCategory, listCategories, saveCategory } from '../../lib/admin/taxonomy.functions';
import { ListEditor } from '../../admin/product/Editors';
import { Empty, PageHeader } from '../../admin/ui';
import { fa } from '../../admin/fmt';

const catsQ = queryOptions({ queryKey: ['categories', 'admin'], queryFn: () => listCategories() });

export const Route = createFileRoute('/admin/categories')({
  loader: ({ context }) => context.queryClient.ensureQueryData(catsQ),
  component: Categories,
});

type Cat = Awaited<ReturnType<typeof listCategories>>[number];
type Form = { originalSlug?: string; slug: string; name: string; descr: string; parent: string; families: string[]; sort: number };

function Categories() {
  const { data = [] } = useQuery(catsQ);
  const [edit, setEdit] = useState<Form | null>(null);
  const [del, setDel] = useState<Cat | null>(null);
  const top = data.filter(c => !c.parent);
  const kids = (slug: string) => data.filter(c => c.parent === slug);
  const orphans = data.filter(c => c.parent && !data.some(x => x.slug === c.parent));
  const open = (c?: Cat, parent = '') =>
    setEdit(c ? { originalSlug: c.slug, slug: c.slug, name: c.name, descr: c.descr, parent: c.parent, families: c.families ?? [], sort: c.sort } : { slug: '', name: '', descr: '', parent, families: [], sort: data.length });
  return (
    <div>
      <PageHeader title="دسته‌بندی‌ها" desc="ساختار منوی سایت و صفحات دسته" actions={<Button onClick={() => open()}><Plus className="size-4" /> دسته جدید</Button>} />
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        {!data.length && <Empty icon={FolderTree} title="هنوز دسته‌ای نیست" />}
        <ul className="divide-y">
          {[...top, ...orphans].map(c => (
            <li key={c.slug}>
              <CatRow c={c} onEdit={() => open(c)} onDelete={() => setDel(c)} onAdd={() => open(undefined, c.slug)} />
              {kids(c.slug).length > 0 && (
                <ul className="divide-y border-t bg-muted/20">
                  {kids(c.slug).map(k => (
                    <li key={k.slug} className="pr-8">
                      <CatRow c={k} onEdit={() => open(k)} onDelete={() => setDel(k)} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>
      {edit && <CatDialog form={edit} cats={data} onClose={() => setEdit(null)} />}
      {del && <DeleteDialog c={del} cats={data} onClose={() => setDel(null)} />}
    </div>
  );
}

function CatRow({ c, onEdit, onDelete, onAdd }: { c: Cat; onEdit: () => void; onDelete: () => void; onAdd?: () => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <b>{c.name}</b>
          <span className="text-xs text-muted-foreground" dir="ltr">{c.slug}</span>
        </div>
        <p className="line-clamp-1 text-xs text-muted-foreground">{c.descr}</p>
      </div>
      <span className="num shrink-0 text-xs text-muted-foreground">{fa(c.pub)} / {fa(c.n)} محصول</span>
      {onAdd && <Button variant="ghost" size="sm" onClick={onAdd}><Plus className="size-4" /> زیردسته</Button>}
      <Button variant="ghost" size="icon" onClick={onEdit} aria-label="ویرایش"><Pencil className="size-4" /></Button>
      <Button variant="ghost" size="icon" className="text-destructive" onClick={onDelete} aria-label="حذف"><Trash2 className="size-4" /></Button>
    </div>
  );
}

function CatDialog({ form, cats, onClose }: { form: Form; cats: Cat[]; onClose: () => void }) {
  const [f, setF] = useState(form);
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: () => saveCategory({ data: f }),
    onSuccess: () => {
      toast.success('ذخیره شد');
      onClose();
      qc.invalidateQueries({ queryKey: ['categories'] });
      qc.invalidateQueries({ queryKey: ['products'] });
    },
    onError: e => toast.error(errMsg(e)),
  });
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="text-right"><DialogTitle>{form.originalSlug ? 'ویرایش دسته' : 'دسته جدید'}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5"><Label>نام</Label><Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>نامک</Label><Input dir="ltr" value={f.slug} placeholder="auto" onChange={e => setF({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} /></div>
            <div className="space-y-1.5"><Label>ترتیب</Label><Input type="number" dir="ltr" value={f.sort} onChange={e => setF({ ...f, sort: Number(e.target.value) || 0 })} /></div>
          </div>
          <div className="space-y-1.5">
            <Label>دسته والد</Label>
            <Select value={f.parent || 'none'} onValueChange={v => setF({ ...f, parent: v === 'none' ? '' : v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— دسته اصلی —</SelectItem>
                {cats.filter(c => !c.parent && c.slug !== form.originalSlug).map(c => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>توضیح</Label><Textarea rows={3} value={f.descr} onChange={e => setF({ ...f, descr: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>خانواده‌های محصول (برای منو)</Label><ListEditor value={f.families} onChange={families => setF({ ...f, families })} add="افزودن" /></div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>انصراف</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || f.name.trim().length < 2}>ذخیره</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({ c, cats, onClose }: { c: Cat; cats: Cat[]; onClose: () => void }) {
  const [moveTo, setMoveTo] = useState<string>();
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: () => deleteCategory({ data: { slug: c.slug, moveTo } }),
    onSuccess: () => {
      toast.success('حذف شد');
      onClose();
      qc.invalidateQueries({ queryKey: ['categories'] });
      qc.invalidateQueries({ queryKey: ['products'] });
    },
    onError: e => toast.error(errMsg(e)),
  });
  const needsMove = c.n > 0 || cats.some(x => x.parent === c.slug);
  return (
    <AlertDialog open onOpenChange={o => !o && onClose()}>
      <AlertDialogContent dir="rtl">
        <AlertDialogHeader className="text-right">
          <AlertDialogTitle>حذف دسته «{c.name}»؟</AlertDialogTitle>
          <AlertDialogDescription>{needsMove ? `این دسته ${fa(c.n)} محصول یا زیردسته دارد. مقصد آن‌ها را انتخاب کنید.` : 'این دسته خالی است.'}</AlertDialogDescription>
        </AlertDialogHeader>
        {needsMove && (
          <Select value={moveTo} onValueChange={setMoveTo}>
            <SelectTrigger><SelectValue placeholder="انتقال محصولات به…" /></SelectTrigger>
            <SelectContent>{cats.filter(x => x.slug !== c.slug).map(x => <SelectItem key={x.slug} value={x.slug}>{x.parent ? '— ' : ''}{x.name}</SelectItem>)}</SelectContent>
          </Select>
        )}
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel>انصراف</AlertDialogCancel>
          <AlertDialogAction disabled={needsMove && !moveTo} onClick={e => { e.preventDefault(); del.mutate(); }}>حذف</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
