'use client';

import { useEffect, useState } from 'react';
import { nenMoDan, trangMoiDaVe } from '@/lib/chuyen-trang';

/**
 * Bọc nội dung mỗi trang (Next gắn lại template mỗi lần đổi trang). Đổi trang
 * thì nội dung mới mờ dần lên + nhích nhẹ (lớp `trang-vao`, globals.css) thay
 * vì đổi cái rụp. Lần vào trang đầu tiên không làm mờ, để ảnh chính hiện ngay.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  // Đọc một lần lúc gắn; server và lần vẽ đầu ở trình duyệt đều ra false.
  const [moDan] = useState(nenMoDan);

  useEffect(() => {
    trangMoiDaVe();
  }, []);

  return <div className={moDan ? 'trang-vao' : undefined}>{children}</div>;
}
