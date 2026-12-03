# Google Analytics 4 (GA4) cho website Sherent

GA4 chạy **song song** với Vercel Web Analytics — không gỡ Vercel (app nội bộ
đang đọc số từ Vercel về màn Phân tích).

## 1. Bật GA

1. Tạo property GA4 + luồng dữ liệu Web → lấy **Measurement ID** `G-XXXXXXXXXX`.
2. Vercel → Project `websherent` → Settings → Environment Variables:
   `NEXT_PUBLIC_GA_ID = G-XXXXXXXXXX` (chỉ tick **Production**).
3. Redeploy production.

GA chỉ nạp khi `VERCEL_ENV=production`. Muốn thử ở máy/preview: thêm
`NEXT_PUBLIC_GA_DEBUG=1` → số hiện trong GA → Admin → **DebugView**.

## 2. Sự kiện đang gửi

| Sự kiện GA | Ý nghĩa | Tham số chính | Nên đánh dấu Key event |
|---|---|---|---|
| `page_view` | Xem trang (GA tự bắt, kể cả chuyển trang trong Next) | — | |
| `view_item` | Mở trang chi tiết một mẫu | items, value, dang_pass | |
| `add_to_wishlist` | Thêm mẫu vào "Túi đồ muốn thuê" | items, value | |
| `add_to_cart` | Thêm mẫu vào giỏ mua thanh lý | items, value | |
| `select_item` | Bấm mẫu ở trang Thanh lý | items | |
| `lien_he_zalo` | Bấm nhắn Zalo | vi_tri, ma_sp | ✅ |
| `lien_he_messenger` | Bấm nhắn Messenger | vi_tri, ma_sp | ✅ |
| `lien_he_goi` | Bấm gọi điện | vi_tri | ✅ |
| `chep_sdt` | Chép số điện thoại | trang | ✅ |
| `search` + `tim_khong_ra` | Tìm không ra mẫu | search_term, loai | |
| `dung_bo_loc` | Chọn bộ lọc (size, giá…) | truong, gia_tri | |
| `select_promotion` | Bấm ưu đãi | promotion_name, creative_slot | |
| `xem_video` | Mở video mẫu | ma_sp, nen_tang | |
| `mo_album` | Mở album | album, vi_tri | |
| `bam_mang_xa_hoi` | Bấm Instagram/Facebook/TikTok | kenh, vi_tri | |
| `tra_hang` | Tra hạng thành viên | ket_qua | |

Lượt cuộn trang, bấm link ra ngoài, tìm kiếm qua URL… do **Enhanced
measurement** của GA tự ghi.

Thêm sự kiện mới: sửa `lib/analytics.ts` (gửi cả Vercel lẫn GA) hoặc gọi
`guiGA()` trong `lib/gtag.ts`. Tuyệt đối không gửi số điện thoại / tên khách.

## 3. Việc cần làm trong giao diện GA (một lần)

1. **Key events** (Admin → Events): bật ngôi sao cho `lien_he_zalo`,
   `lien_he_messenger`, `lien_he_goi`, `chep_sdt` — đây là "chuyển đổi" của web.
2. **Custom dimensions** (Admin → Custom definitions → Create, scope Event):
   `vi_tri`, `ma_sp`, `kenh`, `loai`, `truong`, `gia_tri`, `album`, `nen_tang`,
   `ket_qua`, `trang`, `dang_pass`. Chưa đăng ký thì tham số vẫn được ghi nhưng
   không lọc/xem được trong báo cáo.
3. **Data retention** (Admin → Data collection → Data retention): đổi 2 → **14 tháng**.
4. **Lọc lượt truy cập nội bộ** (Admin → Data streams → Configure tag settings →
   Define internal traffic): thêm IP wifi của tiệm, rồi bật filter
   "Internal Traffic" sang Active.
5. **Google Signals** (Admin → Data collection): bật để có độ tuổi / giới tính.
6. **Liên kết Search Console** (Admin → Product links): site đã xác minh sẵn
   (`public/google5a0aab82a19057a8.html`).
7. Khi đổi sang tên miền mới: Data stream → sửa URL; không cần sửa code.
