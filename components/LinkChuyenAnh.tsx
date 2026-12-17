'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent, ReactNode } from 'react';
import { chuyenCoAnhBay } from '@/lib/chuyen-trang';

/**
 * Link từ thẻ sản phẩm sang trang chi tiết: ảnh trong thẻ (phần tử con có
 * lớp `the-sp-anh`) "bay" lên thành khung ảnh lớn. Bấm kèm Ctrl/⌘/Shift hay
 * chuột giữa thì để trình duyệt mở tab mới như thường.
 */
export function LinkChuyenAnh({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const router = useRouter();

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const anh = e.currentTarget.querySelector<HTMLElement>('.the-sp-anh');
    if (chuyenCoAnhBay(anh, () => router.push(href))) e.preventDefault();
  };

  return (
    <Link href={href} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}
