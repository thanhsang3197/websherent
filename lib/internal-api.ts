import 'server-only';
import type { Product, ProductSale } from '@/types/product';
import type { HeroSlide } from '@/types/hero';
import type { Album } from '@/types/album';
import type { UuDai } from '@/types/uu-dai';
import type { ChuongTrinhHang } from '@/types/hang-khach';
import { siteConfig } from '@/lib/site-config';
import { normalizeImageUrl } from '@/lib/format';
import { buildProductSlug } from '@/lib/slug';
import { deriveCategory } from '@/lib/brands';

/**
 * ADAPTER KẾT NỐI VỚI WEBAPP NỘI BỘ (REST API).
 *
 * Lấy danh sách sản phẩm đang cho thuê từ hệ thống quản lý của tiệm.
 * Hợp đồng đầy đủ: `docs/api-cong-khai.md` trong repo Sherent-app.
 *
 * ---------------------------------------------------------------------------
 * ⚠️ API KHÔNG TRẢ LỊCH TRỐNG — VÀ ĐÓ LÀ CỐ Ý
 * ---------------------------------------------------------------------------
 * Chủ shop chốt 11/08/2026: không cho website biết món nào đang bận, vì đó là
 * thông tin kinh doanh (người ngoài đếm được tiệm đang chạy bao nhiêu đơn) và
 * suy ngược ra được lịch của từng khách.
 *
 * Nên file này KHÔNG còn hàm `fetchOrdersFromInternalApi`, và website cũng bỏ
 * hẳn phần "kiểm tra lịch trống". Khách hỏi thì nhắn Zalo, nhân viên tra trong
 * app rồi trả lời.
 *
 * Đừng dựng lại tính năng đó bằng cách đoán từ dữ liệu ở đây: API cũng đã thôi
 * đọc bảng đơn hàng, nên không có đường nào lấy được nữa.
 */

/**
 * Nhãn cache dùng chung cho MỌI lượt gọi catalogue.
 *
 * `app/api/lam-moi` gọi `revalidateTag(TAG_SAN_PHAM)` để xoá sạch cache ngay
 * khi app nội bộ báo có sản phẩm đổi. Dùng MỘT nhãn chung nên không phải liệt
 * kê từng trang — mà số trang lại đổi theo số món trong tiệm.
 */
export const TAG_SAN_PHAM = 'san-pham';

/** Số món mỗi lượt gọi. API chặn trần ở 100. */
const MOI_TRANG = 100;

/** Chặn vòng lặp vô hạn nếu API trả `con_nua` sai. Tiệm có ~314 món. */
const TOI_DA_SO_TRANG = 20;

export function isInternalApiConfigured(): boolean {
  return Boolean(process.env.INTERNAL_API_URL);
}

/** Một dòng sản phẩm đúng như API trả về. */
interface SanPhamApi {
  ma: string;
  ten: string;
  loai: string;
  thuong_hieu: string | null;
  co: string | null;
  /** Giá thuê 3 NGÀY. Luôn có số, không bao giờ null (api-cong-khai.md §2). */
  gia_thue: number;
  /**
   * Giá thuê 1–2 NGÀY. `null` = shop CHƯA NHẬP, không phải "0 đ".
   * Optional (`?`) vì API cũ chưa có trường này.
   */
  gia_thue_1_ngay?: number | null;
  /** Giá tag trên nhãn. `null` = chưa nhập. Cùng lý do optional như trên. */
  gia_tag?: number | null;
  tien_coc: number;
  anh: string | null;
  anh_phu: string[];
  /**
   * Link video Instagram/TikTok của mẫu. null/trống = không có video.
   * Optional vì API cũ chưa có (docs/ket-noi-webapp.md §6).
   */
  video?: string | null;

  /** Clip mp4 tự chạy trên thẻ. Optional vì API trước migration chưa có. */
  clip?: string | null;
  /** Clip thứ 2, phát nối sau `clip`. Optional vì API trước 18/12/2026 chưa có. */
  clip_2?: string | null;

  // --- Thanh lý (pass mẫu) --- 3 trường dưới đây LÀ TUỲ CHỌN.
  // API cũ chưa có chúng; khi đó `sale` = null và trang /thanh-ly trống, chứ
  // website KHÔNG hỏng. Spec để bên app trả về: docs/ket-noi-webapp.md §5.
  /** Tiệm đang rao bán đứt mẫu này không. */
  dang_pass?: boolean | null;
  /** Giá bán đứt (VND). 0/null = chưa chốt giá -> web hiện "Liên hệ". */
  gia_pass?: number | null;
  /** Ghi chú tình trạng mẫu, vd "còn mới 95%". */
  ghi_chu_pass?: string | null;

  /**
   * Vị trí mẫu trên khung hero; null = không trưng bày.
   *
   * CHỈ ĐỌC ĐỂ BIẾT, KHÔNG DÙNG LÀM CHỈ SỐ MẢNG: đây không phải dãy 1,2,3 liên
   * tục — shop bỏ một mẫu ở giữa là để lại lỗ trống (api-cong-khai.md §2.1).
   * API đã trả đúng thứ tự shop sắp rồi, cứ giữ nguyên thứ tự mảng.
   */
  trung_bay_thu_tu?: number | null;

  /**
   * Vị trí trong khối "Sản phẩm mới về"; null = không nằm trong khối.
   * Cùng quy tắc với `trung_bay_thu_tu`: chỉ để biết, không dùng làm chỉ số.
   */
  moi_ve_thu_tu?: number | null;

  /**
   * Nhãn HOT: app tự tính (top 5 lượt thuê 60 ngày mỗi danh mục) + chọn tay.
   * Chỉ true/false. Optional vì API trước migration 20261015090000 chưa có.
   */
  hot?: boolean | null;

  /**
   * Nhãn NEW: app tính (ngày nhập trong 14 ngày) + chọn tay. null/không có =
   * API trước migration 20261015090000 -> lùi về `moi_ve_thu_tu`.
   */
  moi?: boolean | null;

  /**
   * true = mẫu CHỈ hiện ở trang thanh lý, bỏ khỏi trang cho thuê (app
   * 25/10/2026). Mẫu "không hiện web" thì API không trả hẳn. Optional vì app
   * trước migration 20261025090000 chưa có.
   */
  chi_thanh_ly?: boolean | null;
}

interface TraVeApi {
  tong: number;
  trang: number;
  moi_trang: number;
  con_nua: boolean;
  san_pham: SanPhamApi[];
}

function mapCategory(
  loai: string,
  id: string,
  name: string,
  image: string | null,
): Product['category'] {
  const v = (loai || '').toUpperCase();
  if (v.includes('AO_DAI') || v.includes('AO-DAI')) return 'ao-dai';
  if (v.includes('PHAP_PHUC') || v.includes('PHAP-PHUC')) return 'phap-phuc';
  if (v.includes('GAM')) return 'gam';
  if (v.includes('PHU_KIEN') || v.includes('PHU-KIEN')) return 'phu-kien';

  // App nội bộ CHƯA có loại "Gấm"/"Phụ kiện" trong cột `loai`, nên các mẫu này
  // hiện về đây dưới dạng đầm/váy. Nhận thêm theo MÃ SP "G..."/"PK..." — đúng
  // quy ước AD/PP đang dùng bên Google Sheets. Chỉ nhặt ra hai trường hợp đó,
  // các phân loại khác giữ nguyên để không xáo trộn dữ liệu sẵn có.
  const derived = deriveCategory(id, name, image);
  if (derived === 'gam' || derived === 'phu-kien') return derived;
  return 'dam-vay';
}

/**
 * Đọc thông tin thanh lý từ một dòng API. null = mẫu này chỉ cho thuê.
 *
 * Chấp nhận CẢ HAI cách khai bên app, để không phụ thuộc thứ tự triển khai:
 *  - Có cột `dang_pass`  -> lấy đúng cột đó (nhân viên tick/bỏ tick).
 *  - Chưa có cột đó      -> coi như "cứ điền giá pass > 0 là đang pass".
 *
 * Ngược lại, `dang_pass: false` LUÔN thắng: bỏ tick là mẫu biến khỏi trang
 * thanh lý ngay, kể cả khi ô giá cũ vẫn còn số — nhân viên hay quên xoá giá.
 */
function mapSale(item: SanPhamApi): ProductSale | null {
  const price = Number(item.gia_pass ?? 0);
  const safePrice = Number.isFinite(price) && price > 0 ? price : 0;

  const dangPass =
    item.dang_pass === true ||
    (item.dang_pass == null && safePrice > 0);
  if (!dangPass) return null;

  const note = (item.ghi_chu_pass ?? '').trim();
  return { price: safePrice, note: note || null };
}

/**
 * Đọc một ô tiền CÓ THỂ TRỐNG: trả số, hoặc `null` khi shop chưa nhập.
 *
 * Gộp mọi cách "chưa có" về đúng một giá trị (`null`) để nơi hiển thị chỉ phải
 * kiểm tra một điều kiện. `0` cũng thành `null`: api-cong-khai.md §2 nói rõ số
 * 0 ở đây nghĩa là chưa nhập, và in "0 đ" ra cho khách là nói một mức giá
 * không có thật.
 */
function soTienHoacNull(raw: number | null | undefined): number | null {
  const n = Number(raw ?? 0);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function mapSanPham(item: SanPhamApi): Product {
  const id = String(item.ma ?? '').trim();
  const name = String(item.ten ?? '').trim();

  // API trả `co` là MỘT chuỗi ("Freesize", "M"), nhưng vài món ghi nhiều size
  // ngăn bằng dấu phẩy hoặc gạch chéo.
  const sizes = (item.co ?? '')
    .split(/[,;/]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const mainImage = normalizeImageUrl(item.anh ?? '') || '';
  const images = (item.anh_phu ?? [])
    .map((u) => normalizeImageUrl(u) || u)
    .filter(Boolean);
  if (mainImage && !images.includes(mainImage)) images.unshift(mainImage);

  return {
    id,
    slug: buildProductSlug(name, id),
    name,
    brand: item.thuong_hieu ?? null,
    sizes,
    category: mapCategory(item.loai, id, name, mainImage || null),
    rentPrice: Number(item.gia_thue ?? 0),
    rentPrice1Day: soTienHoacNull(item.gia_thue_1_ngay),
    tagPrice: soTienHoacNull(item.gia_tag),
    depositPrice: Number(item.tien_coc ?? 0),
    image: mainImage,
    images: images.length > 0 ? images : mainImage ? [mainImage] : [],
    sale: mapSale(item),
    video: (item.video ?? '').trim() || null,
    clip: (item.clip ?? '').trim() || null,
    clip2: (item.clip_2 ?? '').trim() || null,
    // NEW do app quyết (ngày nhập 14 ngày / chọn tay). API cũ chưa có `moi`
    // thì tạm lấy khu "Mới về" — `typeof` vì thứ tự 0 vẫn là nằm trong khối.
    isNew:
      typeof item.moi === 'boolean'
        ? item.moi
        : typeof item.moi_ve_thu_tu === 'number',
    hot: item.hot === true,
    chiThanhLy: item.chi_thanh_ly === true,
  };
}

/**
 * Lấy TOÀN BỘ sản phẩm từ WebApp nội bộ.
 *
 * API phân trang và chặn trần 100 món mỗi lượt, nên phải duyệt hết các trang.
 * Bản trước gọi đúng một lần và chỉ nhận được trang đầu — website sẽ hiện
 * thiếu hơn hai phần ba catalogue mà trông vẫn như đang chạy đúng.
 */
export async function fetchProductsFromInternalApi(
  { boQuaCache = false }: { boQuaCache?: boolean } = {},
): Promise<Product[]> {
  const apiUrl = process.env.INTERNAL_API_URL;
  if (!apiUrl) throw new Error('Thiếu INTERNAL_API_URL');

  const base = `${apiUrl.replace(/\/$/, '')}/san-pham`;
  const revalidate = Number(process.env.API_REVALIDATE_SECONDS ?? '604800');

  const tatCa: Product[] = [];

  for (let trang = 1; trang <= TOI_DA_SO_TRANG; trang++) {
    const q = new URLSearchParams({
      trang: String(trang),
      moi_trang: String(MOI_TRANG),
    });

    const res = await fetch(`${base}?${q}`, {
      headers: { Accept: 'application/json' },
      // `revalidate` là lưới an toàn cho trường hợp app không báo được (deploy
      // hỏng, sai khoá, mạng chập chờn). Đường chính là `tags` — app nội bộ
      // gọi /api/lam-moi và cache bay ngay, không phải chờ hết hạn.
      //
      // `boQuaCache`: /api/lam-moi cần bản MỚI NHẤT ngay trong lượt gọi để so
      // với bản cũ (báo IndexNow trang nào đổi) — revalidateTag chỉ có hiệu lực
      // từ request SAU, nên trong cùng request phải đọc thẳng không qua cache.
      ...(boQuaCache
        ? { cache: 'no-store' as const }
        : { next: { revalidate, tags: [TAG_SAN_PHAM] } }),
    });

    if (!res.ok) {
      // Ném lỗi thay vì trả về những gì đã lấy được: `lib/products.ts` bắt lỗi
      // rồi quay về mock-data. Trả về nửa vời thì website hiện một catalogue
      // thiếu món mà không ai biết là đang thiếu.
      throw new Error(`Internal API trả về mã lỗi ${res.status} (trang ${trang})`);
    }

    const data = (await res.json()) as TraVeApi;
    const rows = Array.isArray(data.san_pham) ? data.san_pham : [];
    tatCa.push(...rows.map(mapSanPham));

    if (!data.con_nua || rows.length === 0) break;
  }

  return tatCa;
}

/**
 * Lấy một danh sách do shop CHỌN THỦ CÔNG bên app (màn hình Trưng bày):
 * khung hero (`trung_bay`) và khối "Sản phẩm mới về" (`moi_ve`).
 *
 * Khác `fetchProductsFromInternalApi` ở ba điểm, theo api-cong-khai.md §2.1/§2.2:
 *
 *  1. KHÔNG phân trang — mấy danh sách này chỉ vài mẫu, gọi một lượt là đủ.
 *  2. KHÔNG sắp xếp lại, KHÔNG gộp size. API đã trả đúng thứ tự shop đặt; chạy
 *     qua `prepare()` như catalogue là phá đúng cái thứ tự shop vừa sắp.
 *  3. Danh sách RỖNG là chuyện bình thường (shop bỏ hết mẫu), không phải lỗi —
 *     nơi gọi phải có phương án dự phòng.
 *
 * Mẫu trong hai danh sách này chắc chắn có ảnh: app không cho chọn mẫu thiếu
 * ảnh, cũng không cho xoá ảnh của mẫu đang được chọn.
 */
async function fetchDanhSachShopChon(
  thamSo: 'trung_bay' | 'moi_ve',
  truongThuTu: 'trung_bay_thu_tu' | 'moi_ve_thu_tu',
  soMau: number,
): Promise<Product[]> {
  const apiUrl = process.env.INTERNAL_API_URL;
  if (!apiUrl) throw new Error('Thiếu INTERNAL_API_URL');

  const base = `${apiUrl.replace(/\/$/, '')}/san-pham`;
  const revalidate = Number(process.env.API_REVALIDATE_SECONDS ?? '604800');

  const q = new URLSearchParams({
    [thamSo]: '1',
    // API chặn trần 100; kẹp lại phòng khi số mẫu bị điền giá trị vô lý.
    moi_trang: String(Math.min(Math.max(Math.trunc(soMau) || 1, 1), 100)),
  });

  const res = await fetch(`${base}?${q}`, {
    headers: { Accept: 'application/json' },
    // Cùng nhãn với catalogue: app nội bộ đổi mẫu là gọi /api/lam-moi, cache
    // của mấy khối này bay theo luôn chứ không phải chờ hết hạn.
    next: { revalidate, tags: [TAG_SAN_PHAM] },
  });

  if (!res.ok) {
    throw new Error(`Internal API trả về mã lỗi ${res.status} (${thamSo})`);
  }

  const data = (await res.json()) as TraVeApi;
  const rows = Array.isArray(data.san_pham) ? data.san_pham : [];

  // CHỐT CHẶN QUAN TRỌNG — chỉ nhận dòng có trường thứ tự là SỐ.
  //
  // api-cong-khai.md §4: trừ `loai`, tham số lạ bị BỎ QUA và API vẫn trả 200
  // kèm danh sách bình thường. Nên khi app chưa triển khai tham số (đúng tình
  // trạng của `moi_ve` lúc viết đoạn này, 16/08/2026), lời gọi trên trả về mấy
  // món ĐẦU CATALOGUE — nhận nguyên si thì khối "mới về" lặng lẽ thành 4 mẫu áo
  // dài đầu bảng chữ cái, trông vẫn "chạy" nên không ai biết là đang sai.
  //
  // Lọc theo trường thứ tự phân biệt được hai trường hợp: shop thật sự chọn mẫu
  // thì trường này là số, còn API bỏ qua tham số thì nó null/không có -> danh
  // sách rỗng -> nơi gọi dùng phương án dự phòng.
  //
  // Khi app ship tính năng, đoạn này tự chạy đúng, không phải sửa gì.
  const daChon = rows.filter((r) => typeof r[truongThuTu] === 'number');

  // KHÔNG sắp lại theo trường thứ tự: API đã trả đúng thứ tự shop đặt, và số
  // này có lỗ trống nên dùng làm khoá sắp xếp là sai (§2.1).
  return daChon.map(mapSanPham);
}

/** Mẫu shop chọn TRƯNG BÀY ở khung hero (api-cong-khai.md §2.1). */
export function fetchHeroProductsFromInternalApi(
  soMau: number,
): Promise<Product[]> {
  return fetchDanhSachShopChon('trung_bay', 'trung_bay_thu_tu', soMau);
}

/** Mẫu shop chọn cho khối "Sản phẩm mới về" (api-cong-khai.md §2.2). */
export function fetchNewArrivalsFromInternalApi(
  soMau: number,
): Promise<Product[]> {
  return fetchDanhSachShopChon('moi_ve', 'moi_ve_thu_tu', soMau);
}

// ---------------------------------------------------------------------------
// KHUNG ẢNH ĐẦU TRANG (hero) — endpoint riêng, có cả ảnh tự do
// ---------------------------------------------------------------------------

/** Một slide đúng như `GET /api/cong-khai/hero` trả về (api-cong-khai.md §2.3). */
interface HeroSlideApi {
  /** 'san_pham' = mẫu trong catalogue; 'anh' = ảnh tự do (banner, ảnh studio). */
  kieu: 'san_pham' | 'anh';
  /** Mã SP. LUÔN null với slide kiểu 'anh' — đừng dựng đường dẫn từ đây. */
  ma: string | null;
  /** Tên mẫu, hoặc với ảnh tự do là chữ shop muốn hiện đè lên ảnh. Có thể null. */
  ten: string | null;
  anh: string | null;
  gia_thue: number | null;
  tien_coc: number | null;
  /** Chỉ slide 'anh' mới có: bấm vào thì mở trang nào. null = không bấm được. */
  lien_ket: string | null;
  thu_tu: number;
}

interface TraVeHeroApi {
  tong: number;
  slide: HeroSlideApi[];
}

/**
 * Lấy danh sách slide cho khung hero từ endpoint MỚI `/hero`.
 *
 * Khác `fetchHeroProductsFromInternalApi` (đường cũ `?trung_bay=1`) ở chỗ nó
 * trả về CẢ ảnh tự do — thứ shop treo được từ 04/09/2026 mà đường cũ cố ý
 * không đưa ra (nhét dòng thiếu `ma` vào mảng sản phẩm là sinh link hỏng).
 *
 * KHÔNG sắp lại: hai loại slide dùng chung một dãy `thu_tu` nên API đã trả
 * đúng thứ tự shop kéo–thả trong app.
 *
 * Danh sách RỖNG là chuyện bình thường (shop bỏ hết) — nơi gọi phải có phương
 * án dự phòng, xem `getHeroSlides` ở lib/products.ts.
 */
export async function fetchHeroSlidesFromInternalApi(): Promise<HeroSlide[]> {
  const apiUrl = process.env.INTERNAL_API_URL;
  if (!apiUrl) throw new Error('Thiếu INTERNAL_API_URL');

  const revalidate = Number(process.env.API_REVALIDATE_SECONDS ?? '604800');

  const res = await fetch(`${apiUrl.replace(/\/$/, '')}/hero`, {
    headers: { Accept: 'application/json' },
    // Cùng nhãn với catalogue: shop đổi hero là app gọi /api/lam-moi, cache
    // của khối này bay theo luôn chứ không phải chờ hết hạn.
    next: { revalidate, tags: [TAG_SAN_PHAM] },
  });

  if (!res.ok) {
    throw new Error(`Internal API trả về mã lỗi ${res.status} (hero)`);
  }

  const data = (await res.json()) as TraVeHeroApi;
  const rows = Array.isArray(data.slide) ? data.slide : [];

  return rows.flatMap<HeroSlide>((r) => {
    const url = normalizeImageUrl(r.anh ?? '');
    // §2.3 nói `anh` không bao giờ null ở endpoint này, nhưng bỏ qua dòng
    // thiếu ảnh vẫn rẻ hơn nhiều so với một khung hero trắng ngay đầu trang.
    if (!url) return [];

    const ten = (r.ten ?? '').trim();

    if (r.kieu === 'anh') {
      return [{
        kieu: 'anh' as const,
        url,
        alt: ten || `Ảnh giới thiệu ${siteConfig.name}`,
        // Chữ đè lên ảnh: chỉ ảnh tự do mới có. Rỗng -> ảnh trơn, không vẽ
        // khối chữ rỗng.
        caption: ten || null,
        href: (r.lien_ket ?? '').trim() || null,
      }];
    }

    return [{
      kieu: 'san_pham' as const,
      url,
      alt: ten ? `Mẫu ${ten} · ${siteConfig.name}` : siteConfig.name,
      // Slide sản phẩm không có chữ đè và (hiện tại) không bấm được — giữ
      // đúng cách khung hero đang chạy, đổi ở đây là đổi cả hành vi cũ.
      caption: null,
      href: null,
    }];
  });
}

// ---------------------------------------------------------------------------
// ALBUM — "Váy dự lễ tốt nghiệp", "Váy ngắn"… (api-cong-khai.md §2.4)
// ---------------------------------------------------------------------------

/** Một album đúng như `GET /api/cong-khai/album` trả về. */
interface AlbumApi {
  slug: string;
  ten: string;
  mo_ta: string | null;
  anh_bia: string | null;
  /** Số SẢN PHẨM chưa gộp size — KHÔNG in thẳng ra cho khách (§2.4). */
  so_mau: number;
  thu_tu: number;
}

interface TraVeAlbumDsApi {
  tong: number;
  album: AlbumApi[];
}

interface TraVeAlbumSpApi extends TraVeApi {
  album: Omit<AlbumApi, 'so_mau' | 'thu_tu'>;
}

/**
 * Khuôn slug album — khớp `laSlugHopLe` bên app. Slug sai khuôn thì coi như
 * không có album, KHÔNG gọi API: đường dẫn này ai cũng gõ bừa được.
 */
export function laSlugAlbumHopLe(slug: string): boolean {
  return slug.length <= 80 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
}

function mapAlbum(a: Pick<AlbumApi, 'slug' | 'ten' | 'mo_ta' | 'anh_bia'>): Album {
  return {
    slug: a.slug,
    ten: (a.ten ?? '').trim(),
    moTa: (a.mo_ta ?? '').trim() || null,
    anhBia: normalizeImageUrl(a.anh_bia ?? ''),
  };
}

/**
 * Danh sách album đang hiện trên web, ĐÚNG thứ tự shop sắp (không sắp lại).
 *
 * API chỉ trả album đang BẬT và có ít nhất một mẫu, nên mọi album ở đây đều
 * dẫn tới một trang có đồ.
 */
export async function fetchAlbumsFromInternalApi(): Promise<Album[]> {
  const apiUrl = process.env.INTERNAL_API_URL;
  if (!apiUrl) throw new Error('Thiếu INTERNAL_API_URL');

  const revalidate = Number(process.env.API_REVALIDATE_SECONDS ?? '604800');

  const res = await fetch(`${apiUrl.replace(/\/$/, '')}/album`, {
    headers: { Accept: 'application/json' },
    // Cùng nhãn với catalogue (§2.4 mục 4): app ping /api/lam-moi mỗi khi shop
    // gắn nhãn, đổi điều kiện, ghim hay bật/tắt album.
    next: { revalidate, tags: [TAG_SAN_PHAM] },
  });

  if (!res.ok) {
    throw new Error(`Internal API trả về mã lỗi ${res.status} (album)`);
  }

  const data = (await res.json()) as TraVeAlbumDsApi;
  const rows = Array.isArray(data.album) ? data.album : [];
  return rows
    .filter((a) => typeof a.slug === 'string' && laSlugAlbumHopLe(a.slug))
    .map(mapAlbum);
}

/**
 * Một album và TOÀN BỘ sản phẩm của nó, CHƯA gộp size, đúng thứ tự API.
 *
 * `null` = album không có (404: không tồn tại, đang ẩn, hoặc đang rỗng — với
 * khách cả bốn là một). Lỗi khác thì NÉM để nơi gọi phân biệt được "không có
 * album này" với "app đang hỏng".
 *
 * Gộp size là việc của nơi gọi, và phải làm SAU KHI tải hết mọi trang (§2.4):
 * gộp từng trang thì `Fiona S` trang 1 và `Fiona L` trang 2 thành hai thẻ.
 */
export async function fetchAlbumFromInternalApi(
  slug: string,
): Promise<{ album: Album; products: Product[] } | null> {
  const apiUrl = process.env.INTERNAL_API_URL;
  if (!apiUrl) throw new Error('Thiếu INTERNAL_API_URL');
  if (!laSlugAlbumHopLe(slug)) return null;

  const base = `${apiUrl.replace(/\/$/, '')}/album/${slug}`;
  const revalidate = Number(process.env.API_REVALIDATE_SECONDS ?? '604800');

  let album: Album | null = null;
  const tatCa: Product[] = [];

  for (let trang = 1; trang <= TOI_DA_SO_TRANG; trang++) {
    const q = new URLSearchParams({
      trang: String(trang),
      moi_trang: String(MOI_TRANG),
    });

    const res = await fetch(`${base}?${q}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate, tags: [TAG_SAN_PHAM] },
    });

    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`Internal API trả về mã lỗi ${res.status} (album ${slug}, trang ${trang})`);
    }

    const data = (await res.json()) as TraVeAlbumSpApi;
    album ??= data.album ? mapAlbum(data.album) : null;
    const rows = Array.isArray(data.san_pham) ? data.san_pham : [];
    tatCa.push(...rows.map(mapSanPham));

    if (!data.con_nua || rows.length === 0) break;
  }

  if (!album || tatCa.length === 0) return null;
  return { album, products: tatCa };
}

// ---------------------------------------------------------------------------
// FEEDBACK CỦA KHÁCH (api-cong-khai.md §2.5)
// ---------------------------------------------------------------------------

/** Một feedback đúng như `GET /api/cong-khai/feedback` trả về. */
export interface FeedbackApi {
  id: string;
  anh: string[];
  anh_tin_nhan: string[];
  loi_khach: string | null;
  ten_hien_thi: string | null;
  dip: string | null;
  dip_ten: string | null;
  /** "YYYY-MM" hoặc null. */
  thang: string | null;
  /** Mã SP CHƯA GỘP SIZE — chỉ có khi mẫu đang kinh doanh. */
  ma: string | null;
  ten_mau: string | null;
  instagram: string | null;
  noi_bat_thu_tu: number | null;
  nang_tho: boolean;
}

interface TraVeFeedbackApi {
  tong: number;
  feedback: FeedbackApi[];
}

/**
 * Toàn bộ feedback đang hiện, mới nhất trước — CHƯA đối chiếu mẫu với catalogue
 * (việc đó cần danh sách đã gộp size, làm ở `getFeedback` trong lib/products.ts).
 *
 * 404 = bản app đang chạy chưa có route này (web và app deploy độc lập) -> coi
 * như chưa có feedback, không phải lỗi.
 */
export async function fetchFeedbackFromInternalApi(): Promise<FeedbackApi[]> {
  const apiUrl = process.env.INTERNAL_API_URL;
  if (!apiUrl) throw new Error('Thiếu INTERNAL_API_URL');

  const revalidate = Number(process.env.API_REVALIDATE_SECONDS ?? '604800');

  const res = await fetch(`${apiUrl.replace(/\/$/, '')}/feedback`, {
    headers: { Accept: 'application/json' },
    // Cùng nhãn với catalogue: app gọi /api/lam-moi mỗi khi sửa feedback.
    next: { revalidate, tags: [TAG_SAN_PHAM] },
  });

  if (res.status === 404) return [];
  if (!res.ok) {
    throw new Error(`Internal API trả về mã lỗi ${res.status} (feedback)`);
  }

  const data = (await res.json()) as TraVeFeedbackApi;
  const rows = Array.isArray(data.feedback) ? data.feedback : [];

  return rows
    .map((r) => ({
      ...r,
      anh: (r.anh ?? []).map((u) => normalizeImageUrl(u)).filter((u): u is string => Boolean(u)),
      anh_tin_nhan: (r.anh_tin_nhan ?? [])
        .map((u) => normalizeImageUrl(u))
        .filter((u): u is string => Boolean(u)),
    }))
    // §2.5 bảo đảm luôn có ảnh, nhưng một thẻ không ảnh là một ô trắng giữa
    // lưới — bỏ qua còn hơn.
    .filter((r) => r.anh.length > 0);
}

// ---------------------------------------------------------------------------
// ƯU ĐÃI — gửi ảnh nhận quà, voucher, sự kiện nhỏ (api-cong-khai.md §2.6)
// ---------------------------------------------------------------------------

/** Một ưu đãi đúng như `GET /api/cong-khai/uu-dai` trả về. */
interface UuDaiApi {
  id: string;
  loai: string;
  loai_ten: string | null;
  tieu_de: string;
  mo_ta_ngan: string | null;
  anh: string | null;
  the_le: string | null;
  bat_dau: string | null;
  ket_thuc: string | null;
  hien_thanh_tren: boolean;
  /** Thêm 06/10/2026 — bản app cũ chưa có thì coi như bật. */
  hien_khoi?: boolean;
}

interface TraVeUuDaiApi {
  tong: number;
  uu_dai: UuDaiApi[];
}

/**
 * Nhịp làm mới riêng của ưu đãi: 1 GIỜ, không theo `API_REVALIDATE_SECONDS`.
 *
 * API tự ẩn chương trình hết hạn và tự hiện chương trình tới ngày bắt đầu,
 * nhưng chỉ ở thời điểm web gọi nó. Để cache 7 ngày như catalogue thì một ưu
 * đãi hết hạn vẫn nằm trên web gần cả tuần, còn ưu đãi hẹn ngày thì lên trễ.
 * Cache theo tag vẫn có: shop sửa ưu đãi là app gọi /api/lam-moi, bay ngay.
 */
const UU_DAI_REVALIDATE_SECONDS = 3600;

/**
 * Ưu đãi đang chạy, ĐÚNG thứ tự API (sắp hết hạn lên trước).
 *
 * 404 = bản app đang chạy chưa có route này (web và app deploy độc lập) -> coi
 * như chưa có ưu đãi, không phải lỗi.
 */
export async function fetchUuDaiFromInternalApi(): Promise<UuDai[]> {
  const apiUrl = process.env.INTERNAL_API_URL;
  if (!apiUrl) throw new Error('Thiếu INTERNAL_API_URL');

  const res = await fetch(`${apiUrl.replace(/\/$/, '')}/uu-dai`, {
    headers: { Accept: 'application/json' },
    next: { revalidate: UU_DAI_REVALIDATE_SECONDS, tags: [TAG_SAN_PHAM] },
  });

  if (res.status === 404) return [];
  if (!res.ok) {
    throw new Error(`Internal API trả về mã lỗi ${res.status} (uu-dai)`);
  }

  const data = (await res.json()) as TraVeUuDaiApi;
  const rows = Array.isArray(data.uu_dai) ? data.uu_dai : [];

  return rows
    // Thẻ không có tiêu đề là một ô trắng — bỏ qua còn hơn.
    .filter((r) => typeof r.id === 'string' && (r.tieu_de ?? '').trim() !== '')
    .map((r) => ({
      id: r.id,
      loai: r.loai,
      loaiTen: (r.loai_ten ?? '').trim() || 'Ưu đãi',
      tieuDe: r.tieu_de.trim(),
      moTaNgan: (r.mo_ta_ngan ?? '').trim() || null,
      anh: normalizeImageUrl(r.anh ?? '') || null,
      theLe: (r.the_le ?? '').trim() || null,
      batDau: r.bat_dau,
      ketThuc: r.ket_thuc,
      hienThanhTren: r.hien_thanh_tren !== false,
      hienKhoi: r.hien_khoi !== false,
    }));
}

// ---------------------------------------------------------------------------
// HẠNG THÀNH VIÊN — ngưỡng điểm/lượt và quyền lợi (api-cong-khai.md §2.7)
// ---------------------------------------------------------------------------

/** Một hạng đúng như `GET /api/cong-khai/hang-khach` trả về. */
interface HangKhachApi {
  ma: string;
  ten: string;
  thu_tu: number;
  diem_toi_thieu: number;
  luot_toi_thieu: number | null;
  giam_phan_tram: number;
  free_phu_kien: boolean;
  quyen_loi_khac: string[] | null;
  /** Câu dựng sẵn từ ba trường trên — web tự dựng dòng theo bảng nên không dùng. */
  quyen_loi?: string[];
}

interface TraVeHangKhachApi {
  dong_moi_diem: number;
  hang: HangKhachApi[];
}

/**
 * Chương trình hạng thành viên, hạng sắp từ thấp lên cao.
 *
 * Nhịp làm mới 1 giờ như ưu đãi: shop sửa ngưỡng ở app (tab Hạng KH) là web
 * đổi theo trong vòng một giờ mà không cần ai deploy. 404 = bản app đang chạy
 * chưa có route này -> `null`, trang tự hiện bản "đang cập nhật".
 */
export async function fetchHangKhachFromInternalApi(): Promise<ChuongTrinhHang | null> {
  const apiUrl = process.env.INTERNAL_API_URL;
  if (!apiUrl) throw new Error('Thiếu INTERNAL_API_URL');

  const res = await fetch(`${apiUrl.replace(/\/$/, '')}/hang-khach`, {
    headers: { Accept: 'application/json' },
    next: { revalidate: UU_DAI_REVALIDATE_SECONDS, tags: [TAG_SAN_PHAM] },
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Internal API trả về mã lỗi ${res.status} (hang-khach)`);
  }

  const data = (await res.json()) as TraVeHangKhachApi;
  const rows = Array.isArray(data.hang) ? data.hang : [];
  const hang = rows
    .filter((r) => (r.ten ?? '').trim() !== '' && Number.isFinite(r.diem_toi_thieu))
    .map((r) => ({
      ma: r.ma,
      ten: r.ten.trim(),
      thuTu: r.thu_tu,
      diemToiThieu: r.diem_toi_thieu,
      luotToiThieu: typeof r.luot_toi_thieu === 'number' && r.luot_toi_thieu > 0 ? r.luot_toi_thieu : null,
      giamPhanTram: Number(r.giam_phan_tram) || 0,
      freePhuKien: r.free_phu_kien === true,
      quyenLoiKhac: (r.quyen_loi_khac ?? []).map((q) => q.trim()).filter(Boolean),
    }))
    .sort((a, b) => a.thuTu - b.thuTu);

  if (hang.length === 0) return null;
  return {
    dongMoiDiem: Number(data.dong_moi_diem) > 0 ? Number(data.dong_moi_diem) : 1000,
    hang,
  };
}
