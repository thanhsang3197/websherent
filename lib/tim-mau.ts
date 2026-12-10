/**
 * Khớp từ khoá tìm kiếm với một mẫu (ô tìm ở trang chủ / danh mục).
 *
 * Tách khỏi ProductExplorer (chủ shop 11/12/2026) để thêm hai đường khớp mà
 * không làm rối component:
 *   - từ đồng nghĩa của LOẠI ĐỒ: "đồ lam", "bà ba", "pp" -> Pháp phục;
 *     "gấm" (cả "đầm gấm") -> Gấm. Tên mẫu không chứa mấy chữ này.
 *   - thương hiệu gõ liền / gõ gần đúng: "dressinsilk" -> "Dressesinsilk".
 * CỐ Ý KHÔNG tìm theo mã mẫu (chủ shop chốt).
 */
import type { ProductCategory } from '@/types/product';

/** Bỏ dấu để tìm kiếm không phân biệt dấu ("ao dai" khớp "Áo dài"). */
export function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/**
 * Phụ kiện đặt tên theo MÃ ("T1", "D30", "Q05"…) chứ không theo tên món, nên
 * khách gõ "túi" không khớp chữ nào. Bảng này nối từ khoá khách hay gõ (đã bỏ
 * dấu) với chữ cái đầu mã — chủ shop chốt 15/10/2026:
 *   T = túi · D = dây chuyền / vòng cổ · C = cài tóc · Q = quạt
 *   K = kính / kẹp (một mã dùng chung nhiều món)
 * Kẹp, choàng, trâm, guốc vốn có chữ trong tên nên vẫn tìm thấy theo tên như cũ.
 * Choàng KHÔNG nối với mã K: K01–K05 là kính, gõ "choàng" chỉ khớp theo tên
 * (chủ shop 16/10/2026).
 *
 * `cum`: cụm nhiều chữ, khớp khi nằm trong từ khoá. `tu`: một chữ, khớp khi
 * khách gõ đúng chữ đó hoặc gõ dở từ 3 ký tự ("qua" -> "quat").
 */
const MA_PHU_KIEN: { ma: string; cum: string[]; tu: string[] }[] = [
  { ma: 'T', cum: ['tui xach'], tu: ['tui', 'bop', 'vi', 'clutch'] },
  { ma: 'D', cum: ['day chuyen', 'vong co'], tu: ['chuyen'] },
  { ma: 'C', cum: ['cai toc'], tu: ['cai'] },
  { ma: 'Q', cum: [], tu: ['quat'] },
  { ma: 'K', cum: [], tu: ['kinh', 'kep'] },
];

/**
 * Chữ (đã norm) để từ khoá khớp CẢ DANH MỤC: gõ "áo dài" ra mọi mẫu áo dài,
 * không chỉ vài mẫu có chữ "áo dài" trong tên (chủ shop yêu cầu 15/10/2026).
 * Chỉ dùng khi từ khoá từ 3 ký tự, để gõ "a", "da" không kéo cả danh mục ra.
 */
const CHU_DANH_MUC: Record<ProductCategory, string> = {
  'ao-dai': 'ao dai',
  'dam-vay': 'dam vay',
  'phap-phuc': 'phap phuc',
  gam: 'gam',
  'phu-kien': 'phu kien',
};

/**
 * Cách khách gọi một loại đồ mà tên mẫu không có (đã norm, khớp NGUYÊN TỪ).
 * Gặp cụm này thì mẫu thuộc loại đó khớp, phần còn lại của từ khoá phải khớp
 * tên / thương hiệu ("đồ lam xanh" -> pháp phục có chữ "xanh").
 * Lấy từ danh sách "Khách tìm mà không ra mẫu" ở app (11/12/2026).
 */
const DONG_NGHIA_LOAI: { loai: ProductCategory; cum: string[] }[] = [
  {
    loai: 'phap-phuc',
    cum: ['phap phuc', 'do lam', 'ao lam', 'ao trang', 'ba ba', 'do di chua', 'di chua', 'pp'],
  },
  { loai: 'gam', cum: ['gam'] },
];

/** Chữ chung chung đi kèm tên loại ("ĐẦM gấm", "BỘ bà ba") — bỏ qua khi khớp phần còn lại. */
const CHU_DEM = new Set(['dam', 'vay', 'do', 'ao', 'bo', 'mau', 'set']);

/** Số phép sửa ký tự ít nhất để biến a thành b (chỉ dùng cho chuỗi ngắn). */
function khoangCach(a: string, b: string): number {
  const dong = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let trenTrai = dong[0];
    dong[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tam = dong[j];
      dong[j] = Math.min(dong[j] + 1, dong[j - 1] + 1, trenTrai + (a[i - 1] === b[j - 1] ? 0 : 1));
      trenTrai = tam;
    }
  }
  return dong[b.length];
}

const lien = (s: string) => norm(s).replace(/[^a-z0-9]/g, '');

/**
 * Thương hiệu gõ liền hoặc sai 1–2 ký tự: "chauhy" -> "Châu Hy",
 * "dressinsilk" -> "Dressesinsilk". Từ khoá phải từ 5 ký tự để không khớp bừa.
 */
export function khopThuongHieu(query: string, brand: string | null | undefined): boolean {
  if (!brand) return false;
  const q = lien(query);
  const b = lien(brand);
  if (q.length < 5 || !b) return false;
  if (b.includes(q)) return true;
  return Math.abs(b.length - q.length) <= 2 && khoangCach(q, b) <= 2;
}

/** Cụm đồng nghĩa (nguyên từ) có trong từ khoá thì trả về phần từ khoá còn lại. */
function conLaiSauDongNghia(query: string, loai: ProductCategory): string | null {
  const q = ` ${query} `;
  for (const g of DONG_NGHIA_LOAI) {
    if (g.loai !== loai) continue;
    for (const c of g.cum) {
      if (!q.includes(` ${c} `)) continue;
      return q
        .replace(` ${c} `, ' ')
        .split(/\s+/)
        .filter((w) => w && !CHU_DEM.has(w))
        .join(' ');
    }
  }
  return null;
}

export interface MauTim {
  name: string;
  brand?: string | null;
  category: ProductCategory;
  sale?: unknown;
}

/**
 * Dựng hàm khớp cho MỘT từ khoá (đã norm, đã trim). Dựng một lần rồi dùng cho
 * cả danh sách, vì regex mã phụ kiện chỉ phụ thuộc từ khoá.
 */
export function taoBoKhop(query: string, thanhLy: boolean): (p: MauTim) => boolean {
  const chu = query.split(/\s+/).filter(Boolean);
  // "T" -> khớp tên "T1", "T 45"; không khớp tên có chữ như "Trâm 01".
  const maRe = MA_PHU_KIEN.filter(
    (g) =>
      g.cum.some((c) => query.includes(c)) ||
      chu.some((w) => g.tu.some((t) => t === w || (w.length >= 3 && t.startsWith(w)))),
  ).map((g) => new RegExp(`^${g.ma}\\s*\\d`, 'i'));

  return (p) => {
    const danhMuc = query.length >= 3 ? ` ${CHU_DANH_MUC[p.category]}` : '';
    const hay = norm(`${p.name} ${p.brand ?? ''}`) + danhMuc;
    if (hay.includes(query)) return true;
    if (p.category === 'phu-kien' && maRe.some((re) => re.test(p.name.trim()))) return true;
    if (thanhLy && p.sale != null) return true;
    if (khopThuongHieu(query, p.brand)) return true;
    const conLai = conLaiSauDongNghia(query, p.category);
    return conLai !== null && (conLai === '' || hay.includes(conLai));
  };
}
