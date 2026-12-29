# FPT Ads Agent

Chạy trên máy:

    npm install
    npm run dev

Mở http://localhost:3000. Kiểm tra luật cảnh báo: `npm test`.

- `lib/data.ts`: dữ liệu mẫu (sẽ thay bằng Meta API + Google Sheet)
- `lib/rules.ts`: chỉ số, ngưỡng CP/PTTB, cảnh báo, bản tin 8h
- `app/page.tsx`: dashboard

Tham khảo bố cục: arhamkhnz/next-shadcn-admin-dashboard, Kiranism/next-shadcn-dashboard-starter (MIT).

## Nối Meta (chỉ đọc)

1. Vào developers.facebook.com, tạo ứng dụng loại Business, thêm sản phẩm Marketing API.
2. Trong Business Settings (business.facebook.com/settings) > Users > System users: tạo system user, gán tài khoản quảng cáo với quyền xem hiệu suất.
3. Bấm Generate token, chọn ứng dụng trên và chỉ tick quyền `ads_read`.
4. Chép `.env.example` thành `.env.local`, điền token và ID tài khoản quảng cáo (dãy số trong Ads Manager).
5. Khởi động lại app, bấm **Đồng bộ**.

Khi đã có số Meta, lead và PTTB lấy từ màn hình Sale & lead.
