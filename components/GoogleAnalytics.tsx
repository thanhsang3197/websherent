import Script from 'next/script';
import { GA_ID } from '@/lib/gtag';

/**
 * Nạp Google Analytics 4. Đặt MỘT lần ở app/layout.tsx.
 *
 * - Chỉ nạp khi có `NEXT_PUBLIC_GA_ID` VÀ đang chạy bản production trên Vercel
 *   (VERCEL_ENV = production) — bản preview/dev không ghi số vào GA.
 * - `afterInteractive`: tải sau khi trang hiện, không làm chậm lần vẽ đầu.
 * - Lượt xem trang khi chuyển trang trong Next (không tải lại trang) do GA4 tự
 *   bắt qua "Enhanced measurement → Page changes based on browser history
 *   events" — bật mặc định khi tạo luồng dữ liệu web, nên KHÔNG tự gửi
 *   page_view ở đây (gửi nữa sẽ đếm đôi).
 */
export function GoogleAnalytics() {
  const laProduction =
    process.env.VERCEL_ENV === 'production' || process.env.NEXT_PUBLIC_GA_DEBUG === '1';
  if (!GA_ID || !laProduction) return null;

  const debug = process.env.NEXT_PUBLIC_GA_DEBUG === '1';

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${GA_ID}', {
            ${debug ? "debug_mode: true," : ''}
            cookie_flags: 'SameSite=None;Secure'
          });
        `}
      </Script>
    </>
  );
}
