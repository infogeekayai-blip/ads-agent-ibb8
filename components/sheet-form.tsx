"use client";

import { useEffect, useState, type FormEvent } from "react";

export function SheetForm({ onSaved }: { onSaved: () => void }) {
  const [status, setStatus] = useState({ configured: false, sheet: "" });
  const [form, setForm] = useState({ sheet: "", script: "", key: "" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = () => fetch("/api/sheet", { cache: "no-store" }).then((r) => r.json()).then(setStatus);
  useEffect(() => {
    refresh().catch(() => setMessage("⚠ Không đọc được cấu hình."));
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage("Đang đọc sheet…");
    try {
      const res = await fetch("/api/sheet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(form) });
      const json = await res.json();
      if (!res.ok) setMessage(`⚠ ${json.error}`);
      else {
        setForm({ sheet: "", script: "", key: "" });
        setMessage(`✓ Đã đồng bộ ${json.rows} dòng ngày–tỉnh. Từ giờ chỉ cần bấm Đồng bộ.`);
        await refresh();
        onSaved();
      }
    } catch {
      setMessage("⚠ Không kết nối được máy chạy app.");
    }
    setBusy(false);
  };

  const field = (name: keyof typeof form, label: string, type = "text", required = !status.configured) => (
    <input type={type} required={required} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} placeholder={label} aria-label={label} autoComplete="off" />
  );

  return (
    <section className="card">
      <div className="head">
        <h2>Google Sheet lead của sale</h2>
        <span className={`badge ${status.configured ? "good" : "waiting"}`}>{status.configured ? "● Đã kết nối" : "Chưa kết nối"}</span>
      </div>
      <form className="form" onSubmit={submit}>
        {field("sheet", status.configured ? "Link sheet tháng mới" : "Link Google Sheet", "text", true)}
        {field("script", status.configured ? "Link script (để trống: giữ cũ)" : "Link ứng dụng web")}
        {field("key", status.configured ? "Mã bí mật (để trống: giữ cũ)" : "Mã bí mật", "password")}
        <button className="btn" disabled={busy}>Lưu và đồng bộ</button>
      </form>
      {message && <p role="status">{message}</p>}
      {status.sheet && (
        <p className="sub">
          Đang dùng: <a href={`https://docs.google.com/spreadsheets/d/${status.sheet}`} target="_blank" rel="noreferrer">mở sheet</a>. Sang tháng mới chỉ cần dán link sheet mới.
        </p>
      )}
      <details>
        <summary>Cài lần đầu (làm một lần)</summary>
        <ol>
          <li>Vào script.google.com, tạo dự án mới, dán toàn bộ nội dung file tools/sheet-sync.gs.</li>
          <li>Đổi DOI-MA-NAY thành một chuỗi dài của riêng bạn, rồi lưu.</li>
          <li>Triển khai → Tùy chọn triển khai mới → Ứng dụng web. Thực thi bằng: Tôi. Người có quyền truy cập: Bất kỳ ai.</li>
          <li>Cấp quyền khi Google hỏi, rồi chép link kết thúc bằng /exec.</li>
          <li>Dán link sheet, link ứng dụng web và mã bí mật vào ô bên trên.</li>
        </ol>
      </details>
    </section>
  );
}
