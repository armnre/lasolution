import { createFileRoute } from '@tanstack/react-router';
import { ContactBox, Crumbs, HomeCrumb } from '../components/Shared';
import { InquiryForm } from '../components/InquiryForm';

export const Route = createFileRoute('/contact')({
  head: () => ({ meta: [{ title: 'تماس و استعلام | LAsolution' }] }),
  component: Contact,
});

function Contact() {
  return (
    <div className="wrap">
      <Crumbs items={[HomeCrumb, { label: 'تماس و استعلام' }]} />
      <div className="contact-grid" style={{ paddingBottom: 32 }}>
        <div className="card">
          <div className="eyebrow">تماس و استعلام</div>
          <h1 style={{ fontSize: 26, fontWeight: 800, margin: '4px 0 18px' }}>درخواست خود را ثبت کنید</h1>
          <InquiryForm ctx={{ source: 'contact' }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <h2 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>اطلاعات تماس</h2>
            <ContactBox msg="سلام، از سایت LAsolution پیام می‌دهم." inCard />
          </div>
          <div className="card">
            <h2 style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>پاسخ‌گویی</h2>
            <p className="muted" style={{ fontSize: 14 }}>کارشناسان پس از بررسی، برای اعلام قیمت روز و موجودی با شماره ثبت‌شده تماس می‌گیرند.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
