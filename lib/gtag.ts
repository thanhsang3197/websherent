/**
 * Google Analytics 4 (GA4) — lớp gửi sự kiện.
 *
 * Chạy SONG SONG với Vercel Web Analytics (lib/analytics.ts), không thay thế:
 *   - Vercel: số gọn trong dashboard Vercel + app nội bộ đọc về màn Phân tích.
 *   - GA4: miễn phí, KHÔNG giới hạn số sự kiện / thuộc tính, có nguồn khách
 *     (Google, Facebook, Zalo…), khu vực, thiết bị, độ tuổi, phễu, nối với
 *     Search Console và Google Ads.
 *
 * Bật bằng biến môi trường `NEXT_PUBLIC_GA_ID` (dạng G-XXXXXXXXXX). Không có
 * biến này thì mọi hàm ở đây im lặng không làm gì — dev/preview không bẩn số.
 *
 * ⚠️ KHÔNG gửi dữ liệu nhận dạng cá nhân (số điện thoại, tên, email) lên GA —
 * trái điều khoản Google và Nghị định 13/2023 về dữ liệu cá nhân.
 *
 * Tên sự kiện GA: chữ thường, số, gạch dưới, ≤ 40 ký tự. Dùng tên "recommended
 * events" của Google khi có (view_item, add_to_wishlist, select_promotion…) để
 * GA tự hiểu và vẽ sẵn báo cáo thương mại.
 */

export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? '';

type GiaTri = string | number | boolean | null | undefined | Record<string, unknown>[];

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

/** Gửi một sự kiện GA4. An toàn khi gọi ở server / khi GA chưa bật. */
export function guiGA(tenSuKien: string, thamSo: Record<string, GiaTri> = {}) {
  if (!GA_ID || typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  // Bỏ các khoá rỗng cho báo cáo sạch.
  const sach: Record<string, GiaTri> = {};
  for (const [k, v] of Object.entries(thamSo)) {
    if (v !== undefined && v !== null && v !== '') sach[k] = v;
  }
  window.gtag('event', tenSuKien, sach);
}

/** Một "item" theo chuẩn thương mại GA4. */
export interface ItemGA {
  item_id: string;
  item_name: string;
  item_brand?: string | null;
  item_category?: string | null;
  item_variant?: string | null;
  item_list_name?: string;
  price?: number;
  quantity?: number;
}

export function itemGA(i: ItemGA): Record<string, unknown> {
  const o: Record<string, unknown> = { quantity: 1, ...i };
  for (const k of Object.keys(o)) if (o[k] === null || o[k] === undefined) delete o[k];
  return o;
}
