/**
 * Kiểu dữ liệu sản phẩm.
 *
 * QUAN TRỌNG: `Product` chỉ chứa các field PUBLIC (được phép hiển thị cho khách).
 * Các cột nội bộ trong Google Sheet — Giá nhập, Tổng doanh thu, Tỉ lệ hoàn vốn —
 * TUYỆT ĐỐI không được đưa vào đây (không lộ ra HTML / API response).
 */

export type ProductCategory =
  | 'ao-dai'
  | 'dam-vay'
  | 'phap-phuc'
  | 'gam'
  | 'phu-kien';

/**
 * Thông tin THANH LÝ (pass mẫu) của một sản phẩm.
 *
 * Một mẫu đang pass VẪN nằm trong danh sách cho thuê — tiệm vừa cho thuê vừa
 * rao bán, chỉ khi bán xong nhân viên mới gỡ hẳn mẫu bên app nội bộ. Nên đây là
 * thông tin CỘNG THÊM, không phải trạng thái thay thế.
 */
export interface ProductSale {
  /** Giá bán đứt (VND). 0 = chưa chốt giá -> hiển thị "Liên hệ". */
  price: number;
  /** Ghi chú tình trạng mẫu, vd "còn mới 95%", "có vết nhỏ ở gấu". null nếu không ghi. */
  note: string | null;
}

export interface Product {
  /** Mã SP, khoá chính. Vd "T001", "AD025". */
  id: string;
  /** URL slug thân thiện (không dấu), vd "amy-dress-s-t001". */
  slug: string;
  /** Tên sản phẩm hiển thị. */
  name: string;
  /** Brand đã chuẩn hoá (gộp các biến thể gõ sai). null nếu Sheet để trống. */
  brand: string | null;
  /**
   * Danh sách size đã chuẩn hoá & gộp: vd ["S"], ["S","M"], ["S","M","L"].
   * Một mẫu có nhiều size (nhiều dòng trong Sheet) được gộp thành 1 sản phẩm,
   * `sizes` là hợp của các size đó (đã sắp xếp XS→S→M→L→XL→Freesize).
   * Rỗng [] nếu Sheet không ghi size.
   */
  sizes: string[];
  /** Phân loại: đầm/váy (tiệc), áo dài, hoặc pháp phục. */
  category: ProductCategory;
  /** Phí thuê 3 NGÀY (VND, số nguyên). Vd 200000. 0 nếu không parse được. */
  rentPrice: number;
  /**
   * Phí thuê 1–2 NGÀY (VND). `null` = shop CHƯA NHẬP, KHÔNG phải "0 đ".
   *
   * ĐỘC LẬP với `rentPrice` — đừng tính mức nọ ra mức kia. Nhiều mẫu shop đặt
   * số riêng chứ không theo công thức "giá 3 ngày trừ một khoản cố định"
   * (api-cong-khai.md §2).
   *
   * Optional (`?`) vì hai nguồn dữ liệu cũ không có trường này: Google Sheets
   * không có cột tương ứng, và `lib/mock-data.ts` là file tự sinh từ CSV cũ.
   */
  rentPrice1Day?: number | null;
  /**
   * Giá tag trên nhãn (VND) — giá gốc của chiếc đầm, không phải giá thuê.
   * `null` = shop chưa nhập. Cùng lý do optional như `rentPrice1Day`.
   */
  tagPrice?: number | null;
  /** Phí cọc (VND, số nguyên). */
  depositPrice: number;
  /** Ảnh CHÍNH (thumbnail/OG) — đã chuẩn hoá. null nếu chưa có ảnh. */
  image: string | null;
  /**
   * TOÀN BỘ ảnh của mẫu (gallery), ảnh chính đứng đầu.
   * = ảnh cột "Ảnh sản phẩm" + các link ở cột "Ảnh phụ" (cách nhau bằng phẩy/xuống dòng),
   * đã gộp & khử trùng. [] nếu chưa có ảnh nào.
   */
  images: string[];
  /**
   * Có giá trị khi tiệm đang PASS (bán đứt) mẫu này; null/không có = chỉ cho thuê.
   *
   * Optional (`?`) vì `lib/mock-data.ts` là file tự sinh từ CSV cũ nên không có
   * trường này — thêm dấu `?` để mock vẫn hợp lệ mà không phải sinh lại.
   */
  sale?: ProductSale | null;
  /**
   * Link video Instagram (bài đăng / Reels) hoặc TikTok, đúng như nhân viên dán
   * bên app. Trang chi tiết đổi sang link nhúng ở server (lib/video.ts).
   * Optional vì Google Sheets và mock-data không có trường này.
   */
  video?: string | null;
  /** Clip mp4 (Vercel Blob) tự chạy trên thẻ mẫu. */
  clip?: string | null;
  /** Clip thứ 2, phát nối sau `clip` rồi quay lại clip 1. */
  clip2?: string | null;
  /**
   * Nhãn NEW: app tính sẵn (ngày nhập trong 14 ngày, hoặc nhân viên chọn
   * tay). Optional vì Google Sheets và mock-data không có.
   */
  isNew?: boolean;
  /**
   * Nhãn HOT: app tính sẵn (top 5 thuê nhiều nhất 60 ngày mỗi danh mục, cộng
   * mẫu chọn tay). Web chỉ nhận true/false — không có số lượt thuê.
   */
  hot?: boolean;
  /**
   * true = shop để mẫu này CHỈ hiện ở trang thanh lý: có ở /thanh-ly và có
   * trang chi tiết, nhưng KHÔNG nằm trong danh mục cho thuê, gợi ý mẫu tương
   * tự… Mọi chỗ của trang cho thuê dùng `getRentalProducts()`.
   * Optional vì Google Sheets và mock-data không có.
   */
  chiThanhLy?: boolean;
  /*
   * Không có trường `status`: cột "Trạng Thái" trong Sheet chỉ dùng để LỌC ở
   * lib/mapping.ts (mẫu "Đã thanh lý" bị bỏ hẳn), không hiển thị cho khách —
   * nên cũng không gửi kèm xuống trình duyệt.
   */
}

/**
 * Video của một mẫu, đã đổi từ link nhân viên dán bên app sang link NHÚNG
 * (lib/video.ts). Video chạy từ máy chủ Instagram/TikTok: không tốn quota ảnh
 * Vercel, không tốn băng thông Supabase. Đổi lại khung mang giao diện của họ.
 */
export interface ProductVideo {
  kind: 'instagram' | 'tiktok';
  embedUrl: string;
}

/**
 * Nhãn tiếng Việt cho từng category (dùng ở filter, breadcrumb, schema...).
 */
export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  'ao-dai': 'Áo dài',
  'dam-vay': 'Đầm & Váy',
  'phap-phuc': 'Pháp phục',
  gam: 'Gấm',
  'phu-kien': 'Phụ kiện',
};
