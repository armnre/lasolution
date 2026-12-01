import { z } from 'zod';
import { createServerFn } from '@tanstack/react-start';
import { assertAdminHost, changePassword, login, logout, logActivity, requireAdmin, sessionUser } from '../auth.server';

export const getAdminSession = createServerFn({ method: 'GET' }).handler(async () => {
  assertAdminHost();
  return { user: await sessionUser() };
});

export const adminLogin = createServerFn({ method: 'POST' })
  .validator(z.object({ username: z.string().min(1).max(80), password: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    await login(data.username, data.password);
    return { ok: true };
  });

export const adminLogout = createServerFn({ method: 'POST' }).handler(async () => {
  const user = await sessionUser();
  if (user) await logActivity('logout', 'auth', '', {});
  logout();
  return { ok: true };
});

export const adminChangePassword = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      current: z.string().min(1).max(200),
      next: z
        .string()
        .min(10, { error: 'رمز جدید باید حداقل ۱۰ کاراکتر باشد' })
        .max(200)
        .regex(/[A-Za-z]/, { error: 'رمز باید حرف انگلیسی داشته باشد' })
        .regex(/\d/, { error: 'رمز باید عدد داشته باشد' }),
    }),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    await changePassword(data.current, data.next);
    return { ok: true };
  });
