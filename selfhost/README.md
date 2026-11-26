# LAsolution — نسخه مستقل برای سرور اوبونتو (PostgreSQL)

این پوشه همان سایت LAsolution و پنل مدیریت را بدون وابستگی به Zite اجرا می‌کند:
Node.js 20 + TanStack Start (SSR) + PostgreSQL.

| بخش | آدرس |
|---|---|
| سایت عمومی (کاتالوگ، سبد استعلام، فرم‌ها) | `/` |
| پنل مدیریت (ورود با رمز، درخواست‌ها، آمار، خروجی اکسل) | `/admin` |
| سلامت سرویس | `/api/health` |

## جداسازی از سرویس‌های دیگر سرور
فقط این منابع ساخته/تغییر می‌کنند — هیچ سرویس، دیتابیس یا کانفیگ دیگری لمس نمی‌شود:
- کاربر سیستمی `site-lasolution` و پوشه `/srv/sites/lasolution`
- فایل تنظیمات `/etc/lasolution/lasolution.env` (فقط root و همین سرویس می‌خوانند)
- دیتابیس و نقش `lasolution` روی همان PostgreSQL 14 موجود (پورت 5432) — بدون دسترسی به `paramistech`/`pinum`/KharidAmn
- سرویس `lasolution.service` روی `127.0.0.1:3301` (پورت آزاد؛ 3101/3102/3201 دست نمی‌خورند)
- فایل nginx جداگانه `sites-available/lasolution.conf` + `snippets/lasolution-proxy.conf`
- کران بکاپ روزانه `/etc/cron.d/lasolution-backup` (فقط دیتابیس lasolution، نگهداری ۱۴ روز)

## نصب (یک بار) — روی سرور
```bash
# 1) کل خروجی پروژه (Export از Zite) را روی سرور کپی و باز کنید، سپس:
cd <project>/selfhost
bash scripts/package.sh            # نصب پکیج‌ها + build → lasolution-YYYYMMDD.tar.gz
mkdir -p ~/lasolution-release && tar xzf lasolution-*.tar.gz -C ~/lasolution-release
cd ~/lasolution-release
sudo bash deploy/install.sh lasolution.ir     # دامنه واقعی را بنویسید؛ رمز پنل مدیریت پرسیده می‌شود
# 2) بعد از تنظیم DNS دامنه روی 87.107.40.130:
sudo certbot --nginx -d lasolution.ir -d www.lasolution.ir
```

## به‌روزرسانی
همان دو دستور `package.sh` و `install.sh` را دوباره اجرا کنید. نسخه جدید در `releases/` ساخته می‌شود،
مایگریشن‌ها اعمال و سرویس ری‌استارت می‌شود؛ ۵ نسخه آخر نگه داشته می‌شود.
برگشت به نسخه قبل:
```bash
sudo ln -sfn /srv/sites/lasolution/releases/<نسخه قبلی> /srv/sites/lasolution/current && sudo systemctl restart lasolution
```

## کارهای روزمره
```bash
sudo systemctl status lasolution          # وضعیت
sudo journalctl -u lasolution -f          # لاگ زنده
sudo /usr/local/bin/lasolution-backup     # بکاپ دستی
# تغییر رمز پنل مدیریت:
node scripts/hash-password.mjs 'رمز-جدید'   # خروجی را در ADMIN_PASSWORD_HASH فایل env بگذارید
sudo systemctl restart lasolution
# بازیابی بکاپ:
sudo -u postgres pg_restore --clean -d lasolution /srv/sites/lasolution/backups/lasolution-2026-11-26.dump
```

## ساختار
- `scripts/sync.sh` — کد سایت را از `apps/lasolution` و پنل را از `apps/lasolution-admin` برمی‌دارد و وابستگی‌های Zite را با نسخه مستقل جایگزین می‌کند. هر تغییری که در Zite بدهید با build بعدی به این نسخه هم می‌آید.
- `shims/` — جایگزین‌های `zitejs/start` (روتر، خطاها) و `zitejs/db` (اتصال PostgreSQL با `pg`).
- `overlay/` — فایل‌های مخصوص نسخه مستقل: ورود امن مدیران (scrypt + کوکی امضاشده HMAC + محدودیت ۸ تلاش در ۱۵ دقیقه برای هر IP)، توابع پنل روی PostgreSQL، خروجی CSV، health check.
- `db/*.sql` — مایگریشن‌ها (`npm run migrate`).
- `deploy/` — systemd، nginx، نصب، بکاپ.

## اجرای محلی برای توسعه
```bash
cp .env.example .env   # مقادیر را پر کنید (DATABASE_URL به یک Postgres محلی)
npm install --legacy-peer-deps && npm run migrate && npm run build && npm start   # http://localhost:3301
```
