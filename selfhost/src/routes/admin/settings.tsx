import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { errMsg } from '../../admin/site';
import { Cpu, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { adminChangePassword } from '../../lib/admin/auth.functions';
import { getSystemInfo } from '../../lib/admin/system.functions';
import { Card, PageHeader } from '../../admin/ui';
import { fa } from '../../admin/fmt';

export const Route = createFileRoute('/admin/settings')({ component: Settings });

function Settings() {
  return (
    <div>
      <PageHeader title="تنظیمات و امنیت" desc="رمز ورود پنل و وضعیت سرور" />
      <div className="grid gap-6 lg:grid-cols-2">
        <PasswordCard />
        <SystemCard />
      </div>
    </div>
  );
}

function PasswordCard() {
  const [f, setF] = useState({ current: '', next: '', repeat: '' });
  const strong = f.next.length >= 10 && /[A-Za-z]/.test(f.next) && /\d/.test(f.next);
  const change = useMutation({
    mutationFn: () => adminChangePassword({ data: { current: f.current, next: f.next } }),
    onSuccess: () => {
      toast.success('رمز تغییر کرد. دوباره وارد شوید.');
      setTimeout(() => window.location.assign('/admin/login'), 1200);
    },
    onError: e => toast.error(errMsg(e)),
  });
  return (
    <Card title={<span className="inline-flex items-center gap-2"><KeyRound className="size-4" /> تغییر رمز پنل</span>}>
      <form className="space-y-3 p-5" onSubmit={e => { e.preventDefault(); change.mutate(); }}>
        <div className="space-y-1.5"><Label>رمز فعلی</Label><Input type="password" dir="ltr" autoComplete="current-password" value={f.current} onChange={e => setF({ ...f, current: e.target.value })} /></div>
        <div className="space-y-1.5"><Label>رمز جدید</Label><Input type="password" dir="ltr" autoComplete="new-password" value={f.next} onChange={e => setF({ ...f, next: e.target.value })} />
          <p className={`text-xs ${f.next && !strong ? 'text-destructive' : 'text-muted-foreground'}`}>حداقل ۱۰ کاراکتر، شامل حرف انگلیسی و عدد</p></div>
        <div className="space-y-1.5"><Label>تکرار رمز جدید</Label><Input type="password" dir="ltr" autoComplete="new-password" value={f.repeat} onChange={e => setF({ ...f, repeat: e.target.value })} />
          {f.repeat && f.repeat !== f.next && <p className="text-xs text-destructive">تکرار رمز یکسان نیست</p>}</div>
        <Button type="submit" disabled={!f.current || !strong || f.next !== f.repeat || change.isPending}>
          {change.isPending && <Loader2 className="size-4 animate-spin" />} تغییر رمز
        </Button>
        <p className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0" /> با تغییر رمز، همه نشست‌های باز (در همه دستگاه‌ها) بسته می‌شوند. رمز به‌صورت هش scrypt ذخیره می‌شود و هیچ‌جا به‌صورت متن ساده نگه داشته نمی‌شود.</p>
      </form>
    </Card>
  );
}

function SystemCard() {
  const { data } = useQuery({ queryKey: ['system'], queryFn: () => getSystemInfo() });
  const rows: [string, string][] = data
    ? [
        ['Node.js', data.node],
        ['پایگاه داده', data.postgres],
        ['مایگریشن‌ها', data.migrations.join('، ')],
        ['زمان روشن بودن سرویس', `${fa(data.uptimeMin)} دقیقه`],
        ['حافظه سرویس', `${fa(data.memoryMb)} مگابایت`],
        ['دامنه پنل', data.adminHost || '—'],
        ['آدرس سایت', data.siteUrl || '—'],
        ['مرورگر اسکرپر', data.browser ? 'فعال' : 'غیرفعال (فقط سایت‌های غیر SPA)'],
      ]
    : [];
  return (
    <Card title={<span className="inline-flex items-center gap-2"><Cpu className="size-4" /> وضعیت سیستم</span>}>
      <table className="w-full text-sm">
        <tbody className="divide-y">
          {rows.map(([k, v]) => (
            <tr key={k}><td className="px-5 py-2.5 text-muted-foreground">{k}</td><td className="px-5 py-2.5" dir="auto">{v}</td></tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
