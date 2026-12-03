import { track } from '@vercel/analytics';
import { guiGA, itemGA } from '@/lib/gtag';

/*
 * Mọi hàm dưới đây gửi CÙNG LÚC về Vercel (track) và Google Analytics 4
 * (guiGA). GA4 không giới hạn thuộc tính nên có thể gửi nhiều hơn Vercel.
 * Tên sự kiện GA viết không dấu (luật của GA) — bảng đối chiếu ở
 * docs/google-analytics.md.
 */

/**
 * Sự kiện tuỳ chỉnh gửi về Vercel Web Analytics.
 *
 * Mục đích: trả lời ba câu hỏi mà số lượt xem trang không trả lời được —
 * khách có bấm Zalo không, bấm từ mẫu nào, và khách tìm gì mà tiệm chưa có.
 *
 * ─── HAI RÀNG BUỘC CỦA GÓI PRO ───────────────────────────────────────────
 * 1. MỖI SỰ KIỆN TỐI ĐA 2 THUỘC TÍNH. Gói Pro thường là 2 (Web Analytics Plus
 *    mới lên 8). Thêm thuộc tính thứ ba KHÔNG báo lỗi — nó bị bỏ im lặng, nên
 *    đừng thêm mà không kiểm tra lại trên dashboard.
 * 2. TÍNH TIỀN THEO SỐ SỰ KIỆN ($0,03 / 1.000). Vì vậy chỉ bắn ở những nhịp
 *    THẬT SỰ có ý nghĩa: không bắn theo từng phím gõ, không bắn khi khách chỉ
 *    bỏ bộ lọc.
 *
 * Tên sự kiện để TIẾNG VIỆT vì chúng hiện thẳng trên dashboard cho chủ shop
 * đọc; khoá thuộc tính để ASCII cho gọn khi lọc.
 *
 * Ở môi trường dev, `track` chỉ in ra console chứ không gửi đi đâu — cứ bấm
 * thoải mái khi đang code.
 */

/** Nơi khách bấm — để biết nút nào trên trang nào đang thật sự được dùng. */
export type ViTri =
  | 'chi-tiet'
  | 'thanh-ly'
  | 'header'
  | 'footer'
  | 'nut-noi'
  | 'gioi-thieu'
  | 'hoi-dap'
  | 'cam-nang'
  | 'feedback'
  | 'uu-dai'
  | 'hang-thanh-vien'
  | 'trang-chu'
  | 'thanh-duoi'
  | 'tui-do'
  | 'gio-mua';

/** Dùng khi cú bấm không gắn với mẫu nào (header, footer, nút nổi...). */
const KHONG_CO_MA = '—';

/**
 * Khách bấm nút nhắn Zalo. Đây là "đích" của cả website — mọi thứ khác chỉ là
 * đường dẫn tới đây.
 */
export function trackZaloClick(viTri: ViTri, maSp?: string | null) {
  track('Bấm Zalo', { vi_tri: viTri, ma_sp: maSp || KHONG_CO_MA });
  guiGA('lien_he_zalo', { vi_tri: viTri, ma_sp: maSp, kenh: 'zalo' });
}

/** Khách bấm nút nhắn Messenger (Facebook) — kênh thứ hai cạnh Zalo. */
export function trackMessengerClick(viTri: ViTri, maSp?: string | null) {
  track('Bấm Messenger', { vi_tri: viTri, ma_sp: maSp || KHONG_CO_MA });
  guiGA('lien_he_messenger', { vi_tri: viTri, ma_sp: maSp, kenh: 'messenger' });
}

/** Khách bấm nút gọi. Tách riêng khỏi Zalo: hai kiểu khách rất khác nhau. */
export function trackCallClick(viTri: ViTri) {
  track('Bấm gọi', { vi_tri: viTri });
  guiGA('lien_he_goi', { vi_tri: viTri, kenh: 'dien_thoai' });
}

/**
 * Khách gõ tìm nhưng KHÔNG ra mẫu nào.
 *
 * Đây là sự kiện đáng giá nhất trong ba cái: nó là danh sách những thứ khách
 * đang hỏi mà tiệm chưa có — dùng thẳng cho khâu nhập hàng.
 *
 * Chỉ gọi sau khi khách ngừng gõ (xem ProductExplorer), không gọi theo phím.
 */
export function trackEmptySearch(tuKhoa: string, loai: string) {
  track('Tìm không ra mẫu', { tu_khoa: tuKhoa.slice(0, 120), loai });
  // `search` là sự kiện chuẩn của GA (báo cáo "Từ khoá tìm trên site").
  guiGA('search', { search_term: tuKhoa.slice(0, 100), loai, co_ket_qua: 'khong' });
  guiGA('tim_khong_ra', { search_term: tuKhoa.slice(0, 100), loai });
}

/**
 * Khách CHỌN một giá trị lọc (không tính lúc bỏ chọn). Cho biết khách quan tâm
 * size nào, tầm giá nào — để biết nên nhập thêm gì và trưng mẫu nào lên trước.
 */
export function trackFilterUse(truong: string, giaTri: string) {
  track('Dùng bộ lọc', { truong, gia_tri: giaTri });
  guiGA('dung_bo_loc', { truong, gia_tri: giaTri });
}

/* ─── Bổ sung 09/10/2026 — bốn câu hỏi app nội bộ đọc về màn Phân tích ─────
 * Tên sự kiện ở dưới phải khớp NGUYÊN VĂN bên app (route
 * `app/api/thong-ke-web/phan-tich`, lọc bằng `eventName eq '…'`). Đổi chữ nào
 * ở đây thì sửa bên đó, nếu không số bên app về 0 mà không báo gì.
 */

/** Ưu đãi bấm từ thanh trên cùng hay từ khối dưới ảnh đầu trang chủ. */
export type ViTriUuDai = 'thanh' | 'khoi';

/**
 * Khách bấm vào một chương trình ưu đãi. Gửi TIÊU ĐỀ chứ không gửi id: id là
 * uuid, đọc trên dashboard không ra chương trình nào.
 */
export function trackUuDaiClick(viTri: ViTriUuDai, tieuDe: string) {
  track('Bấm ưu đãi', { vi_tri: viTri, ten: tieuDe.slice(0, 80) });
  guiGA('select_promotion', { promotion_name: tieuDe.slice(0, 100), creative_slot: viTri });
}

/**
 * Khách mở video của một mẫu. Chỉ gọi ở lần mở ĐẦU TIÊN trên trang — bấm qua
 * lại giữa ảnh và video không tính thêm (mỗi sự kiện đều tốn tiền).
 */
export function trackVideoOpen(maSp: string, nenTang: string) {
  track('Xem video', { ma_sp: maSp, nen_tang: nenTang });
  guiGA('xem_video', { ma_sp: maSp, nen_tang: nenTang });
}

/** Album bấm từ khối trang chủ hay từ trang /album. */
export type ViTriAlbum = 'trang-chu' | 'trang-album';

export function trackAlbumOpen(tenAlbum: string, viTri: ViTriAlbum) {
  track('Mở album', { album: tenAlbum.slice(0, 80), vi_tri: viTri });
  guiGA('mo_album', { album: tenAlbum.slice(0, 100), vi_tri: viTri });
}

/** Kênh mạng xã hội — tiệm có HAI Instagram nên phải tách tên. */
export type KenhMxh = 'Instagram váy' | 'Instagram áo dài' | 'Facebook' | 'TikTok';

export function trackSocialClick(kenh: KenhMxh, viTri: ViTri) {
  track('Bấm mạng xã hội', { kenh, vi_tri: viTri });
  guiGA('bam_mang_xa_hoi', { kenh, vi_tri: viTri });
}

/**
 * Khách CHÉP số điện thoại của tiệm (bôi đen rồi copy). Trên iPhone nhiều
 * khách chép số để dán vào Zalo thay vì bấm nút — cú đó không đi qua link nào
 * nên trước đây không đếm được. Xem `components/TheoDoiChepSo.tsx`.
 *
 * `trang` là đoạn đầu đường dẫn ('/' = trang chủ), không gửi cả đường dẫn để
 * dashboard không vỡ thành hàng trăm dòng theo từng mẫu.
 */
export function trackPhoneCopy(trang: string) {
  track('Chép SĐT', { trang });
  guiGA('chep_sdt', { trang });
}

/**
 * Khách bấm vào một mẫu ở trang THANH LÝ (mở trang chi tiết). Lượt xem trang
 * chi tiết không cho biết khách tới từ đâu, nên phải ghi riêng cú bấm này.
 * Thêm 15/10/2026 — tên phải khớp `SU_KIEN_WEB.thanhLy` bên app.
 */
export function trackSaleOpen(maSp: string, ten: string) {
  track('Bấm mẫu thanh lý', { ma_sp: maSp, ten: ten.slice(0, 80) });
  guiGA('select_item', {
    item_list_name: 'Thanh lý',
    items: [itemGA({ item_id: maSp, item_name: ten.slice(0, 100), item_list_name: 'Thanh lý' })],
  });
}

/**
 * Khách tra hạng THẬT bằng số điện thoại ở /hang-thanh-vien và nhận được kết
 * quả. `ket_qua` là tên hạng hiện cho khách (Chưa lên hạng · Bạc · Vàng · Kim Cương).
 *
 * ⚠️ KHÔNG BAO GIỜ gửi số điện thoại lên Vercel Analytics — chỉ tên hạng.
 * Thêm 22/10/2026 — tên phải khớp `SU_KIEN_WEB.traHang` bên app.
 */
export function trackTraHang(ketQua: string) {
  track('Tra hạng', { ket_qua: ketQua });
  guiGA('tra_hang', { ket_qua: ketQua });
}

/**
 * Sự kiện của một link nằm trong SERVER component — dạng dữ liệu thuần để
 * truyền qua ranh giới server → client (không truyền hàm được).
 * Xem `components/LinkCoSuKien.tsx`.
 */
export type SuKienLink =
  | { loai: 'uu-dai'; viTri: ViTriUuDai; tieuDe: string }
  | { loai: 'album'; viTri: ViTriAlbum; ten: string }
  | { loai: 'mxh'; viTri: ViTri; kenh: KenhMxh };

export function guiSuKienLink(s: SuKienLink) {
  if (s.loai === 'uu-dai') trackUuDaiClick(s.viTri, s.tieuDe);
  else if (s.loai === 'album') trackAlbumOpen(s.ten, s.viTri);
  else trackSocialClick(s.kenh, s.viTri);
}
