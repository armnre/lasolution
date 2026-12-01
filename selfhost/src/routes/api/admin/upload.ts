import { createFileRoute } from '@tanstack/react-router';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { logActivity, requireAdmin } from '../../../lib/auth.server';

const MAX = 60 * 1024 * 1024;

function runCli(args: string[]) {
  return new Promise<{ ok: boolean; media?: unknown; error?: string }>(resolve => {
    const p = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', d => (out += d));
    p.stderr.on('data', d => (err += d));
    const t = setTimeout(() => p.kill('SIGKILL'), 300_000);
    p.on('close', () => {
      clearTimeout(t);
      try {
        resolve(JSON.parse(out));
      } catch {
        console.error('media-cli failed', err);
        resolve({ ok: false, error: 'پردازش فایل انجام نشد' });
      }
    });
  });
}

export const Route = createFileRoute('/api/admin/upload')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          await requireAdmin();
        } catch {
          return Response.json({ ok: false, error: 'ابتدا وارد پنل شوید' }, { status: 401 });
        }
        const len = Number(request.headers.get('content-length') || 0);
        if (len > MAX) return Response.json({ ok: false, error: 'حجم فایل بیش از ۶۰ مگابایت است' }, { status: 413 });
        const form = await request.formData();
        const file = form.get('file');
        const folder = String(form.get('folder') || 'products').replace(/[^a-z0-9-]/gi, '') || 'products';
        const alt = String(form.get('alt') || '').slice(0, 200);
        if (!(file instanceof File)) return Response.json({ ok: false, error: 'فایلی ارسال نشد' }, { status: 400 });
        if (file.size > MAX) return Response.json({ ok: false, error: 'حجم فایل بیش از ۶۰ مگابایت است' }, { status: 413 });
        const root = process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
        const incoming = join(root, 'incoming');
        await mkdir(incoming, { recursive: true });
        const tmp = join(incoming, randomBytes(12).toString('hex'));
        await writeFile(tmp, Buffer.from(await file.arrayBuffer()));
        const month = new Date().toISOString().slice(0, 7);
        const workerDir = process.env.WORKER_DIR || join(process.cwd(), 'worker');
        const res = await runCli([join(workerDir, 'media-cli.mjs'), tmp, join(root, folder, month), `/uploads/${folder}/${month}`, file.name, alt]);
        if (!res.ok) return Response.json({ ok: false, error: res.error || 'پردازش فایل انجام نشد' }, { status: 400 });
        await logActivity('media_uploaded', 'media', '', { name: file.name, size: file.size });
        return Response.json(res);
      },
    },
  },
});
