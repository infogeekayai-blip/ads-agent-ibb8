# Brief: Ads Agent (FPT Telecom) — nhiệm vụ: thiết kế lại UI/UX

## Việc cần làm
Làm giao diện **đẹp, dễ nhìn, trực quan hơn** cho người không chuyên Facebook Ads.
**Chỉ sửa phần trình bày.** Giữ nguyên số liệu, công thức, luật đánh giá, API và cách lưu dữ liệu.
Toàn bộ chữ trên app là tiếng Việt.

## KHÔNG được đụng
- **Không mở, đọc, in hay gửi đi** thư mục `data/` và file `.env*`: có token Meta, tên và số điện thoại khách.
- Không sửa `lib/`, `app/api/`, `tools/`. Không đổi tên cột CSV.
- Không xóa file trong `data/` khi thử. Đừng bấm Ngắt kết nối, Xóa lead, Duyệt/Bỏ qua tỉnh.

## Sản phẩm
Phân tích quảng cáo Facebook bán internet FPT. Mục tiêu quảng cáo là tin nhắn. Mỗi tỉnh/page một chiến dịch.
- **KPI quan trọng nhất: CP/PTTB** (chi phí / thuê bao mới), mục tiêu $6; trên $8 là cao.
- Phễu: Hiển thị → Bấm → Tin nhắn → Lead (SĐT) → PTTB.
- Mỗi camp phải được đánh giá bằng **cả hai nhóm**: kỹ thuật ads (CPM, CTR, CPC, giá tin, video...) và kinh doanh (CP/Lead, CP/PTTB, tỷ lệ chốt), rồi ra một kết luận chung và việc nên làm.
- Người xem: chủ quảng cáo (dashboard) và sale (nhập lead).

## Công nghệ
Next.js 16 (App Router), React 19, TypeScript 5, CSS thuần, Recharts, lucide-react. Không có Tailwind.
Đọc `AGENTS.md`: bản Next.js này khác bản cũ, xem docs trong `node_modules/next/dist/docs/` trước khi code.

    npm run dev     # http://localhost:3000 (hoặc bấm đúp Mo-app.bat)
    npm test        # luật tính toán
    npm run build   # kiểm tra kiểu và build

## File giao diện (được sửa)
| File | Nội dung |
|---|---|
| `app/page.tsx` | Khung app, menu, đầu trang, Tổng quan, Phân tích camp, Bản tin 8h. File lớn, nên tách thành component |
| `app/globals.css` | Toàn bộ style |
| `components/sales-view.tsx` | Sale & lead: form nhập, danh sách, phân tích |
| `components/rules-view.tsx` | Cài đặt: duyệt tỉnh mới, quy tắc tên, danh sách chiến dịch |
| `components/meta-form.tsx` | Kết nối Meta |
| `components/charts.tsx` | Biểu đồ xu hướng |

`app/page.tsx` còn chứa phần ghép dữ liệu (đầu hàm `Page`): giữ nguyên logic khi tách file.

## Chức năng phải còn nguyên
- Menu: Tổng quan, Phân tích camp, Sale & lead, Bản tin 8h, Cài đặt.
- Đầu trang: nút Đồng bộ (tự đồng bộ 30 phút), lọc Đang chạy / Cả camp đã dừng, khoảng ngày (mốc nhanh + từ–đến).
- Cảnh báo: lỗi đồng bộ, tỉnh chờ duyệt, xem dưới 7 ngày, sổ lead chưa đủ.
- Tổng quan: 5 KPI, ma trận "quảng cáo × kinh doanh", việc cần làm, bảng so sánh đủ chỉ số, xu hướng ngày/tuần/tháng.
- Phân tích camp: chọn tỉnh, kết luận + 3 việc nên làm, phễu, hai cột chỉ số (ads | kinh doanh), xu hướng.
- Sale & lead: form 3 nhóm (Khách đến từ đâu, Thông tin khách, Sale xử lý), quản lý tên sale, sửa kết quả ngay trong bảng, lọc tháng, xuất/nhập CSV, tab Phân tích.

## Vấn đề UI/UX nên giải quyết
- Đầu trang đông nút, các banner vàng chồng nhau đẩy KPI xuống: gom gọn lại.
- Bảng so sánh 18 cột phải cuộn ngang: ưu tiên cột chính, cho mở thêm chi tiết.
- Ma trận: nhãn tỉnh đè lên nhau và đè lên chữ góc.
- Cần thứ bậc rõ: nhìn 5 giây biết camp nào cần xử lý và làm gì.
- Giải thích thuật ngữ (CPM, CTR...) ngay tại chỗ.
- Dùng tốt trên điện thoại (sale nhập lead); hiện menu và bảng còn khó dùng ở màn hình hẹp.

## Quy ước thiết kế
- Màu trạng thái (Tốt / Theo dõi / Cao / Báo động / Chờ) luôn kèm chữ hoặc biểu tượng.
- Màu phân nhóm: xanh = kỹ thuật ads, cam = kinh doanh.
- Không dùng biểu đồ hai trục tung. Thiếu số thì hiện "—", không hiện $0.
- Tham khảo bố cục: arhamkhnz/next-shadcn-admin-dashboard, Kiranism/next-shadcn-dashboard-starter.

## Xong khi
`npm test` và `npm run build` đều đạt, đủ các chức năng trên, xem ổn ở 1440px và 375px.
