const FA = '۰۱۲۳۴۵۶۷۸۹';
export const fa = (s: string | number) => String(s).replace(/\d/g, d => FA[Number(d)]);
export const toEn = (s: string) =>
  String(s)
    .replace(/[۰-۹]/g, d => String(FA.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
export const money = (n: number) => fa(Math.round(n).toLocaleString('en-US')).replace(/,/g, '٬') + ' تومان';
export const PHONE = '09193003103';
export const PHONE_FA = fa(PHONE);
export const WA = 'https://wa.me/989193003103';
export const waLink = (msg: string) => WA + '?text=' + encodeURIComponent(msg);
export const HINT: Record<string, string> = { hinge: "باز شدن درب و عمل لولا", drawer: "بیرون آمدن کشو و عمل آرام‌بند", lift: "بالا رفتن درب و عمل مکانیزم", org: "بیرون آمدن کشو و چیدمان داخل آن", tower: "باز شدن درب و کشوهای داخلی", revego: "باز شدن درب‌ها و جمع شدن آن‌ها در جیب کناری", panel: "لایه‌های ورق", desk: "تغییر ارتفاع", socket: "باز شدن و استفاده", slide: "حرکت درب‌ها", handle: "باز کردن با دستگیره", door: "باز و بسته شدن درب و قفل", bath: "نحوه استفاده", shelf: "روشن شدن یا سوار شدن شلف", safe: "باز شدن قفل و بیرون آمدن کشو", rack: "چیدن ظرف‌ها و جمع شدن آب", iron: "بیرون آمدن و باز شدن میز اتو", chair: "باز شدن صندلی", rail: "بیرون آمدن رگال از سقف کمد", sensor: "روشن شدن چراغ با باز شدن درب", dimmer: "روشن، خاموش و تنظیم نور با لمس", acoustic: "رسیدن صدا به پنل و جذب آن", pod: "ورود به اتاقک و بسته شدن درب", partition: "باز و بسته شدن درب و مهار صدا" };
