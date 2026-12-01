/** Public site address as seen from the admin subdomain (adminpanel.lasolution.ir -> lasolution.ir). */
export function siteUrl() {
  if (typeof window === 'undefined') return '';
  const { protocol, host } = window.location;
  return `${protocol}//${host.replace(/^adminpanel\./i, '')}`;
}

/** Uploads one file through the admin upload endpoint and returns the processed media. */
export async function uploadMedia(file: File, folder = 'products', alt = '') {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('folder', folder);
  fd.append('alt', alt);
  const res = await fetch('/api/admin/upload', { method: 'POST', body: fd, credentials: 'same-origin' });
  const json = (await res.json().catch(() => ({ ok: false, error: 'پاسخ نامعتبر از سرور' }))) as {
    ok: boolean;
    error?: string;
    media?: { kind: 'image' | 'animated' | 'video'; src: string; webm?: string; poster?: string; anim?: string; w?: number; h?: number; alt?: string };
  };
  if (!json.ok || !json.media) throw new Error(json.error || 'آپلود انجام نشد');
  return json.media;
}

/** Server errors arrive as plain messages, or (for input validation) as a JSON list of issues: show the first readable one. */
export function errMsg(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  try {
    const parsed = JSON.parse(m) as { message?: string; path?: (string | number)[] }[];
    if (Array.isArray(parsed) && parsed[0]?.message) return parsed[0].message;
  } catch {
    /* plain message */
  }
  return m || 'خطای ناشناخته';
}
