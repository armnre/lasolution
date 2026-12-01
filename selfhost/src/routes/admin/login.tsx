import { createFileRoute, useRouter } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';
import { Eye, EyeOff, Loader2, LockKeyhole } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { adminLogin } from '../../lib/admin/auth.functions';

export const Route = createFileRoute('/admin/login')({
  validateSearch: z.object({ next: z.string().optional() }),
  head: () => ({ meta: [{ title: 'ورود به پنل مدیریت | LAsolution' }] }),
  component: Login,
});

function Login() {
  const { next } = Route.useSearch();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const login = useMutation({
    mutationFn: () => adminLogin({ data: { username, password } }),
    onSuccess: () => {
      const dest = next && next.startsWith('/admin') && !next.startsWith('/admin/login') ? next : '/admin';
      router.navigate({ href: dest, reloadDocument: true });
    },
  });
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-[hsl(30_10%_9%)] px-4" dir="rtl">
      <div className="pointer-events-none absolute -top-40 left-1/2 size-[640px] -translate-x-1/2 rounded-full bg-[hsl(41_74%_40%/0.18)] blur-3xl" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(hsl(40_30%_80%)_1px,transparent_1px),linear-gradient(90deg,hsl(40_30%_80%)_1px,transparent_1px)] [background-size:44px_44px]" />
      <form
        onSubmit={e => {
          e.preventDefault();
          if (username && password) login.mutate();
        }}
        className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-card p-7 shadow-2xl"
      >
        <div className="mb-6 flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-[hsl(43_70%_55%)] to-[hsl(38_75%_30%)] font-black text-[hsl(30_10%_10%)]">LA</div>
          <div>
            <h1 className="text-lg font-bold">ورود به پنل مدیریت</h1>
            <p className="text-xs text-muted-foreground">LAsolution — Luxury Architecture Solution</p>
          </div>
        </div>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="u">نام کاربری</Label>
            <Input id="u" dir="ltr" autoComplete="username" autoFocus value={username} onChange={e => setUsername(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p">رمز عبور</Label>
            <div className="relative">
              <Input id="p" dir="ltr" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="pl-10" />
              <button type="button" onClick={() => setShow(s => !s)} className="absolute left-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground" aria-label={show ? 'پنهان کردن رمز' : 'نمایش رمز'}>
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          {login.error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{login.error.message}</p>}
          <Button type="submit" className="w-full" size="lg" disabled={login.isPending || !username || !password}>
            {login.isPending ? <Loader2 className="size-4 animate-spin" /> : <LockKeyhole className="size-4" />}
            ورود
          </Button>
        </div>
        <p className="mt-5 text-center text-[11px] text-muted-foreground">ارتباط رمزنگاری‌شده · ۸ تلاش ناموفق = ۱۵ دقیقه مسدودی</p>
      </form>
    </div>
  );
}
