import { z } from 'zod';
import { publicFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';

const TYPES = { price: 'استعلام قیمت', consult: 'مشاوره', visit: 'بازدید' } as const;
const SOURCES = { contact: 'صفحه تماس', product: 'صفحه محصول', cart: 'سبد استعلام' } as const;

export const submitInquiry = publicFn({ method: 'POST', description: 'Saves a visitor price/consulting/visit inquiry for the sales team' })
  .validator(
    z.object({
      name: z.string().trim().min(2).max(120),
      phone: z.string().regex(/^09\d{9}$/),
      type: z.enum(['price', 'consult', 'visit']),
      source: z.enum(['contact', 'product', 'cart']),
      product: z.string().max(300).optional(),
      items: z.array(z.string().max(400)).max(300).optional(),
      pricedTotal: z.number().min(0).optional(),
      message: z.string().max(4000).optional(),
      website: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    // Honeypot: bots fill the hidden field; answer as if it worked.
    if (data.website) return { ok: true };
    try {
      await zite.inquiries.create({
        record: {
          customerName: data.name,
          mobile: data.phone,
          requestType: TYPES[data.type],
          source: SOURCES[data.source],
          product: data.product || undefined,
          items: data.items?.length ? data.items.join('\n') : undefined,
          itemCount: data.items?.length || undefined,
          pricedTotal: data.pricedTotal || undefined,
          message: data.message || undefined,
          status: 'جدید',
        },
      });
    } catch (err) {
      console.error('inquiry save failed', err);
      throw new ZiteError('BAD_REQUEST', 'ثبت درخواست انجام نشد؛ لطفاً دوباره تلاش کنید یا تماس بگیرید.');
    }
    return { ok: true };
  });
