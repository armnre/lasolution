# LAsolution — نسخه مستقل (سرور اختصاصی)

سایت عمومی **lasolution.ir** و پنل مدیریت **adminpanel.lasolution.ir** روی یک سرویس Node.js با PostgreSQL،
به‌علاوه یک سرویس پس‌زمینه برای اسکرپ محصولات و پردازش عکس/گیف.

```
nginx (443) ──► lasolution.ir ─────────────┐
            ──► adminpanel.lasolution.ir ──┼──► site-lasolution (127.0.0.1:3301)  ──► PostgreSQL 14 / db: lasolution
            ──► /uploads/* (مستقیم از دیسک)  │
                                            └──► site-lasolution-worker (اسکرپر + تبدیل گیف به ویدیو)
```

## نصب / به‌روزرسانی روی سرور

```bash
# یک‌بار: گرفتن کد
cd /srv && sudo git clone https://github.com/armnre/lasolution.git lasolution-src
# یا برای به‌روزرسانی:  cd /srv/lasolution-src && sudo git pull

cd /srv/lasolution-src/selfhost
sudo ADMIN_PASSWORD='رمز پنل' bash deploy/install.sh     # نصب اول
sudo bash deploy/install.sh                               # به‌روزرسانی‌های بعدی (رمز لازم نیست)
sudo bash deploy/install.sh --rollback                    # برگشت به نسخه قبلی
```

اسکریپت فقط منابع خود LAsolution را می‌سازد/تغییر می‌دهد (کاربر `site-lasolution`، پوشه `/srv/sites/lasolution`،
دیتابیس `lasolution`، سرویس‌های `site-lasolution*`، فایل nginx `lasolution.conf`، پورت 3301) و قبل از reload کردن
nginx حتماً `nginx -t` را اجرا می‌کند؛ اگر خطا داشت، تنظیمات خودش را برمی‌گرداند و به سایت‌های دیگر دست نمی‌زند.
اگر نسخه جدید بالا نیاید، خودکار به نسخه قبل برمی‌گردد.

## ابرآروان

- در پنل DNS آروان سه رکورد A: `@`، `www` و `adminpanel` → `87.107.40.130` با پروکسی روشن.
- تنظیمات HTTPS: حالت اتصال به مبدأ **HTTPS** (Full). تا وقتی گواهی Let's Encrypt صادر نشده، سرور از گواهی خودامضا استفاده می‌کند.
- برای صدور Let's Encrypt، «ریدایرکت خودکار HTTPS» آروان اشکالی ندارد؛ مسیر `/.well-known/acme-challenge/` روی 80 و 443 پاسخ داده می‌شود.
- آی‌پی واقعی بازدیدکننده فقط وقتی از هدر `ar-real-ip` خوانده می‌شود که درخواست واقعاً از سرورهای آروان آمده باشد.

## نگهداری

| کار | دستور |
|---|---|
| وضعیت | `systemctl status site-lasolution site-lasolution-worker` |
| لاگ‌ها | `tail -f /var/log/sites/lasolution.app.log /var/log/sites/lasolution.worker.log` |
| سلامت | `curl -s http://127.0.0.1:3301/api/health` |
| بکاپ دستی | `sudo /usr/local/sbin/lasolution-backup` (خودکار هر شب ۳:۳۰، نگهداری ۱۴ روز در `/srv/sites/lasolution/shared/backups`) |
| بازیابی دیتابیس | `sudo -u postgres pg_restore -p 5432 --clean -d lasolution FILE.dump` |
| فراموشی رمز پنل | `cd /srv/sites/lasolution/current && sudo -u site-lasolution bash -c 'set -a; . /etc/sites/lasolution.env; node scripts/reset-admin-password.mjs "رمز جدید"'` |

## ساختار کد

- `src/routes/*` صفحات سایت عمومی، `src/routes/admin/*` پنل مدیریت، `src/routes/api/*` API.
- `src/lib/catalog.server.ts` کاتالوگ از دیتابیس (با کش ۶۰ ثانیه‌ای که با هر ذخیره در پنل فوراً تازه می‌شود).
- `src/lib/admin/*.functions.ts` همه عملیات پنل؛ هرکدام اول نشست ادمین و دامنه پنل را بررسی می‌کنند.
- `worker/` اسکرپر (JSON-LD، OpenGraph، WooCommerce، Shopify، microdata، جدول مشخصات، صفحه‌بندی، sitemap، رندر با Chrome) و پردازش رسانه (WebP، گیف → MP4/WebM + پوستر).
- `db/*.sql` مایگریشن‌ها (خودکار در نصب)، `data/catalog.json` کاتالوگ اولیه (فقط بار اول وارد می‌شود).
- `deploy/` اسکریپت نصب، nginx، systemd، بکاپ.

## توسعه محلی

```bash
npm ci && (cd worker && npm ci)
cp deploy/env.example .env   # DATABASE_URL و ... را تنظیم کنید
node --env-file=.env scripts/migrate.mjs && node --env-file=.env scripts/seed-catalog.mjs
npm run build && npm start           # سایت روی 3301
(cd worker && node --env-file=../.env index.mjs)
```
