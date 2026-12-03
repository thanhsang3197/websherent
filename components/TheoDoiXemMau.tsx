'use client';

import { useEffect } from 'react';
import { guiGA, itemGA } from '@/lib/gtag';

/**
 * Gửi `view_item` (sự kiện chuẩn GA4) khi khách mở trang chi tiết một mẫu.
 * GA dùng nó để dựng báo cáo "Mẫu được xem nhiều nhất", "Brand được quan tâm",
 * và phễu Xem mẫu → Thêm vào túi → Bấm Zalo.
 *
 * Không render gì. Đặt trong app/san-pham/[slug]/page.tsx.
 */
export function TheoDoiXemMau(props: {
  id: string;
  ten: string;
  brand: string | null;
  loai: string;
  gia: number;
  dangPass: boolean;
}) {
  const { id, ten, brand, loai, gia, dangPass } = props;
  useEffect(() => {
    guiGA('view_item', {
      currency: 'VND',
      value: gia,
      dang_pass: dangPass ? 'co' : 'khong',
      items: [
        itemGA({ item_id: id, item_name: ten, item_brand: brand, item_category: loai, price: gia }),
      ],
    });
  }, [id, ten, brand, loai, gia, dangPass]);
  return null;
}
