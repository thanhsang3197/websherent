/**
 * Chuyển trang có hiệu ứng (18/12/2026). Dùng chung giữa app/template.tsx
 * (mờ dần nội dung trang mới) và components/LinkChuyenAnh.tsx (ảnh sản phẩm
 * "bay" từ thẻ trong lưới sang khung ảnh lớn ở trang chi tiết, bằng View
 * Transitions API — trình duyệt không hỗ trợ thì chuyển trang như thường).
 */

/** Đã qua lần vẽ đầu tiên chưa: lần vào trang đầu KHÔNG làm mờ (khỏi chậm ảnh chính). */
let daVaoTrang = false;
/** Đang chạy hiệu ứng ảnh bay: trang mới khỏi mờ dần chồng lên. */
let dangChuyenAnh = false;
/** Gọi khi trang mới đã vẽ xong, để View Transition chụp "ảnh sau". */
let xongTrangMoi: (() => void) | null = null;

export function trangMoiDaVe() {
  daVaoTrang = true;
  xongTrangMoi?.();
  xongTrangMoi = null;
}

/** Trang vừa gắn có nên mờ dần vào không. */
export function nenMoDan() {
  return daVaoTrang && !dangChuyenAnh;
}

type CoViewTransition = Document & {
  startViewTransition?: (cb: () => Promise<void>) => { finished: Promise<void> };
};

/**
 * Chạy `diToi()` (router.push) trong một View Transition, với `anh` mang tên
 * `anh-sp` để khớp khung ảnh lớn ở trang chi tiết. Trả false nếu trình duyệt
 * không hỗ trợ / khách bật giảm chuyển động — khi đó tự chuyển trang thường.
 */
export function chuyenCoAnhBay(anh: HTMLElement | null, diToi: () => void): boolean {
  const d = document as CoViewTransition;
  if (!anh || !d.startViewTransition) return false;
  // Đang ở trang chi tiết (đã có khung ảnh lớn mang tên) thì trùng tên: bỏ qua.
  if (document.querySelector('.vt-anh-sp')) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;

  anh.style.setProperty('view-transition-name', 'anh-sp');
  dangChuyenAnh = true;
  const vt = d.startViewTransition(() => {
    // Ảnh cũ đã chụp xong: bỏ tên khỏi thẻ để chỉ còn khung ảnh lớn mang tên.
    anh.style.removeProperty('view-transition-name');
    return new Promise<void>((xong) => {
      xongTrangMoi = xong;
      diToi();
      // Mạng chậm thì đừng đứng hình quá lâu.
      setTimeout(xong, 900);
    });
  });
  vt.finished.finally(() => {
    dangChuyenAnh = false;
    anh.style.removeProperty('view-transition-name');
  });
  return true;
}
