'use client';

import { useEffect } from 'react';

/**
 * Cho các phần có `data-reveal` hiện dần khi cuộn tới (lướt lên ~24px + mờ
 * dần). Gắn MỘT lần ở app/layout.tsx (18/12/2026), chạy cho mọi trang.
 *
 * - Những phần cùng lọt vào màn hình một lượt thì hiện lần lượt theo vị trí
 *   (trên trước dưới sau, trái trước phải sau), mỗi phần trễ hơn ~70ms.
 * - Phần đã nằm trong màn hình lúc vừa được vẽ (vào trang, đổi trang, lọc
 *   sản phẩm) thì hiện ngay, không ẩn rồi mới hiện.
 * - Theo dõi cả phần được thêm sau (lưới sản phẩm "xem thêm", đổi bộ lọc,
 *   đổi trang) nhờ MutationObserver.
 * - Chỉ ẩn SAU KHI JS chạy (lớp `reveal-san` trên <html>), nên lỗi script thì
 *   nội dung vẫn hiện đủ. Giảm chuyển động thì chỉ mờ dần (globals.css).
 */
export function RevealRoot() {
  useEffect(() => {
    if (!('IntersectionObserver' in window) || !('MutationObserver' in window)) return;

    const io = new IntersectionObserver(
      (entries) => {
        const vao = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
        vao.forEach((e, i) => {
          const el = e.target as HTMLElement;
          el.style.setProperty('--tre', `${Math.min(i, 6) * 70}ms`);
          el.classList.add('da-hien');
          io.unobserve(el);
        });
      },
      { rootMargin: '0px 0px -6% 0px' },
    );

    const trongManHinh = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return r.top < window.innerHeight * 0.94 && r.bottom > 0;
    };

    // Dấu "đã nhận" riêng cho lượt chạy này (dev chạy effect 2 lần).
    const daNhan = new WeakSet<HTMLElement>();
    const nhan = (el: HTMLElement) => {
      if (daNhan.has(el)) return;
      daNhan.add(el);
      if (trongManHinh(el)) el.classList.add('da-hien');
      else io.observe(el);
    };

    const quet = (goc: ParentNode) => {
      if (goc instanceof HTMLElement && goc.hasAttribute('data-reveal')) nhan(goc);
      goc.querySelectorAll<HTMLElement>('[data-reveal]').forEach(nhan);
    };

    quet(document);
    document.documentElement.classList.add('reveal-san');

    // Callback của MutationObserver chạy TRƯỚC khi trình duyệt vẽ, nên phần
    // mới trong màn hình được gắn `da-hien` ngay từ khung hình đầu: không nháy.
    const mo = new MutationObserver((ds) => {
      for (const d of ds) d.addedNodes.forEach((n) => n instanceof HTMLElement && quet(n));
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      mo.disconnect();
      io.disconnect();
      document.documentElement.classList.remove('reveal-san');
    };
  }, []);

  return null;
}
