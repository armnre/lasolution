// Admin authentication for the self-hosted panel.
// - One admin account: ADMIN_USERNAME + scrypt hash (env ADMIN_PASSWORD_HASH, or a newer hash saved from the panel in settings.admin_password_hash)
// - Session = HMAC-signed cookie (httpOnly, Secure, SameSite=Strict), scoped to the admin host only
// - Login rate limit: 8 failed tries per IP per 15 minutes
// - In production every admin call must arrive on ADMIN_HOST (adminpanel.lasolution.ir)
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { deleteCookie, getCookie, getRequestHeader, setCookie } from '@tanstack/react-start/server';
import { ZiteError } from 'zitejs/start';
import { q } from './db.server';

const COOKIE = 'las_admin';
const MAX_AGE = 60 * 60 * 12; // 12 h

const prod = () => process.env.NODE_ENV === 'production';
const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET is missing or too short');
  return s;
};

export function clientIp() {
  // ArvanCloud sends the visitor address in ar-real-ip; nginx forwards it as x-real-ip.
  return (
    getRequestHeader('x-real-ip') ||
    getRequestHeader('ar-real-ip') ||
    (getRequestHeader('x-forwarded-for') || '').split(',')[0].trim() ||
    'unknown'
  );
}

export function assertAdminHost() {
  const want = (process.env.ADMIN_HOST || '').toLowerCase();
  if (!prod() || !want) return;
  const host = (getRequestHeader('x-forwarded-host') || getRequestHeader('host') || '').toLowerCase().split(':')[0];
  if (host !== want) throw new ZiteError('NOT_FOUND', 'Not found');
}

export function hashPassword(pw: string) {
  const salt = randomBytes(16).toString('base64url');
  return `scrypt$${salt}$${scryptSync(pw, salt, 64).toString('base64url')}`;
}

function checkHash(pw: string, stored: string) {
  const [alg, salt, hash] = stored.split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const want = Buffer.from(hash, 'base64url');
  const got = scryptSync(pw, salt, want.length);
  return want.length === got.length && timingSafeEqual(want, got);
}

async function currentHash() {
  const rows = await q<{ value: string }>(`SELECT value FROM settings WHERE key='admin_password_hash'`);
  return rows[0]?.value || process.env.ADMIN_PASSWORD_HASH || '';
}

async function passwordEpoch() {
  // Changing the password bumps this, which signs out every existing session.
  const rows = await q<{ value: number }>(`SELECT value FROM settings WHERE key='session_epoch'`);
  return Number(rows[0]?.value ?? 0);
}

const sign = (payload: string) => createHmac('sha256', secret()).update(payload).digest('base64url');

function cookieOpts(maxAge: number) {
  return { httpOnly: true, secure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE !== 'false' : prod(), sameSite: 'strict' as const, path: '/', maxAge };
}

export async function login(username: string, password: string) {
  assertAdminHost();
  const ip = clientIp();
  const [{ n }] = await q<{ n: number }>(
    `SELECT count(*)::int AS n FROM login_attempts WHERE ip=$1 AND at > now() - interval '15 minutes'`,
    [ip],
  );
  if (n >= 8) throw new ZiteError('RATE_LIMITED', 'تعداد تلاش‌های ناموفق زیاد است. ۱۵ دقیقه بعد دوباره امتحان کنید.');
  const userOk = username.trim().toLowerCase() === (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
  const hash = await currentHash();
  const passOk = hash ? checkHash(password, hash) : false;
  if (!userOk || !passOk) {
    await q('INSERT INTO login_attempts (ip) VALUES ($1)', [ip]);
    await logActivity('login_failed', 'auth', '', { username: username.slice(0, 60) }, 'anonymous');
    throw new ZiteError('UNAUTHORIZED', 'نام کاربری یا رمز عبور اشتباه است.');
  }
  await q(`DELETE FROM login_attempts WHERE ip=$1 OR at < now() - interval '1 day'`, [ip]);
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const payload = `${process.env.ADMIN_USERNAME || 'admin'}.${exp}.${await passwordEpoch()}`;
  setCookie(COOKIE, `${payload}.${sign(payload)}`, cookieOpts(MAX_AGE));
  await logActivity('login', 'auth', '', {});
}

export function logout() {
  deleteCookie(COOKIE, { path: '/' });
}

/** Returns the admin username when the request carries a valid session, else null. */
export async function sessionUser(): Promise<string | null> {
  const raw = getCookie(COOKIE);
  if (!raw) return null;
  const parts = raw.split('.');
  if (parts.length !== 4) return null;
  const [user, exp, epoch, sig] = parts;
  const payload = `${user}.${exp}.${epoch}`;
  const want = Buffer.from(sign(payload));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  if (Number(epoch) !== (await passwordEpoch())) return null;
  return user;
}

/** Call first in every admin server function. */
export async function requireAdmin() {
  assertAdminHost();
  const user = await sessionUser();
  if (!user) throw new ZiteError('UNAUTHORIZED', 'نشست شما منقضی شده است؛ دوباره وارد شوید.');
  return user;
}

export async function changePassword(current: string, next: string) {
  const hash = await currentHash();
  if (!checkHash(current, hash)) throw new ZiteError('BAD_REQUEST', 'رمز فعلی درست نیست.');
  const epoch = (await passwordEpoch()) + 1;
  await q(
    `INSERT INTO settings (key,value) VALUES ('admin_password_hash',$1),('session_epoch',$2)
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
    [JSON.stringify(hashPassword(next)), JSON.stringify(epoch)],
  );
  await logActivity('password_changed', 'auth', '', {});
  logout();
}

export async function logActivity(action: string, entity: string, entityId: string, detail: Record<string, unknown>, actor?: string) {
  try {
    await q('INSERT INTO activity_log (actor, ip, action, entity, entity_id, detail) VALUES ($1,$2,$3,$4,$5,$6)', [
      actor ?? (await sessionUser()) ?? 'system',
      clientIp(),
      action,
      entity,
      entityId,
      JSON.stringify(detail),
    ]);
  } catch (e) {
    console.error('activity log failed', e);
  }
}
