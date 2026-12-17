/**
 * Xoay vòng thứ tự danh mục theo NGÀY (chủ shop 16/12/2026).
 *
 * Vấn đề: API trả "mới nhập trước", nên mỗi lần shop nhập thêm mẫu thì mọi mẫu
 * nhập lâu rồi tụt thêm một bậc và chìm dần xuống đáy trang.
 *
 * Cách xếp: đầu danh sách là các mẫu MỚI nhất, XEN KẼ 3 mẫu mới – 1 mẫu cũ; các
 * mẫu cũ được xáo theo ngày, nên mỗi ngày một thứ tự và mẫu cũ lần lượt được lên
 * trên. Cùng một ngày thì mọi khách thấy cùng một thứ tự (xáo theo hạt giống
 * là chuỗi ngày, không ngẫu nhiên mỗi lần tải).
 *
 * Hàm THUẦN: nhận danh sách đã sắp "mới nhất trước" (và đã lọc), không đụng
 * mẫu nào ngoài việc đổi chỗ. Mẫu chưa có ảnh luôn ở cuối, giữ thứ tự cũ.
 */

/** Số mẫu mới tối đa được xen kẽ ở đầu danh sách (chia hết cho `MOI_MOI_LUOT`). */
export const SO_MAU_MOI_TOI_DA = 21;

/** Cứ bấy nhiêu mẫu mới thì chen 1 mẫu cũ. */
const MOI_MOI_LUOT = 3;

/** Ngày hôm nay theo giờ Việt Nam, dạng `YYYY-MM-DD` — hạt giống xáo. */
export function ngayVietNam(now: Date = new Date()): string {
  // sv-SE cho đúng định dạng YYYY-MM-DD.
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now);
}

/** Băm chuỗi thành số 32 bit (xmur3). */
function bam(chuoi: string): number {
  let h = 1779033703 ^ chuoi.length;
  for (let i = 0; i < chuoi.length; i++) {
    h = Math.imul(h ^ chuoi.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

/** Bộ sinh số giả ngẫu nhiên có hạt giống (mulberry32). */
function sinhSo(hat: number): () => number {
  let a = hat;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Xáo Fisher–Yates theo hạt giống; không đụng mảng gốc. */
function xaoTheoHat<T>(ds: readonly T[], hat: string): T[] {
  const ra = [...ds];
  const ngau = sinhSo(bam(hat));
  for (let i = ra.length - 1; i > 0; i--) {
    const j = Math.floor(ngau() * (i + 1));
    [ra[i], ra[j]] = [ra[j], ra[i]];
  }
  return ra;
}

/**
 * @param ds      danh sách đã sắp "mới nhất trước", đã lọc theo tab / bộ lọc
 * @param ngay    ngày hôm nay (`ngayVietNam()`), hạt giống xáo
 * @param coAnh   mẫu có ảnh thì true — mẫu không ảnh xuống cuối
 */
export function xoayVongTheoNgay<T>(
  ds: readonly T[],
  ngay: string,
  coAnh: (p: T) => boolean,
  hatThem = '',
): T[] {
  const coHinh = ds.filter(coAnh);
  const khongHinh = ds.filter((p) => !coAnh(p));

  const soMoi = Math.min(SO_MAU_MOI_TOI_DA, Math.ceil(coHinh.length / 3));
  const moi = coHinh.slice(0, soMoi);
  const cu = xaoTheoHat(coHinh.slice(soMoi), `${ngay}|${hatThem}`);

  // Xen kẽ: 3 mới, 1 cũ, 3 mới, 1 cũ… Hết mẫu mới thì phần cũ chạy tiếp một mạch.
  const ra: T[] = [];
  let i = 0;
  let j = 0;
  while (i < moi.length || j < cu.length) {
    for (let k = 0; k < MOI_MOI_LUOT && i < moi.length; k++) ra.push(moi[i++]);
    if (j < cu.length) ra.push(cu[j++]);
  }
  return [...ra, ...khongHinh];
}
