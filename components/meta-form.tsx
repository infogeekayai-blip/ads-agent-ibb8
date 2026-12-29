"use client";

import { useEffect, useState, type FormEvent } from "react";

type Status = { configured: boolean; account: string };

export function MetaForm({ onSaved }: { onSaved: () => void }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [token, setToken] = useState("");
  const [account, setAccount] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = () => fetch("/api/meta", { cache: "no-store" }).then((r) => r.json()).then(setStatus);
  useEffect(() => {
    refresh().catch(() => setMessage("⚠ Không đọc được cấu hình."));
  }, []);

  const send = async (method: "POST" | "DELETE", body: object, done: string) => {
    setBusy(true);
    setMessage(method === "POST" ? "Đang kiểm tra với Meta…" : "");
    try {
      const res = await fetch("/api/meta", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) setMessage(`⚠ ${json.error}`);
      else {
        setToken("");
        setAccount("");
        setMessage(done);
        await refresh();
        onSaved();
      }
    } catch {
      setMessage("⚠ Không kết nối được máy chạy app.");
    }
    setBusy(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    send("POST", { token, account }, "✓ Đã kết nối. Đang đồng bộ số liệu…");
  };

  return (
    <section className="card">
      <div className="head">
        <h2>Kết nối Meta</h2>
        {status && <span className={`badge ${status.configured ? "good" : "waiting"}`}>{status.configured ? `● Đã kết nối tài khoản ${status.account}` : "Chưa kết nối"}</span>}
      </div>
      <form className="form" onSubmit={submit}>
        <input type="password" required value={token} onChange={(e) => setToken(e.target.value)} placeholder="Dán access token" aria-label="Access token" autoComplete="off" />
        <input required inputMode="numeric" value={account} onChange={(e) => setAccount(e.target.value)} placeholder="ID tài khoản quảng cáo" aria-label="ID tài khoản quảng cáo" autoComplete="off" />
        <button className="btn" disabled={busy}>Lưu và kết nối</button>
        {status?.configured && (
          <button type="button" className="link" disabled={busy} onClick={() => confirm("Ngắt kết nối Meta và xóa số đã đồng bộ?") && send("DELETE", {}, "Đã ngắt kết nối")}>
            Ngắt kết nối
          </button>
        )}
      </form>
      {message && <p role="status">{message}</p>}
      <p className="sub">Chỉ cấp quyền ads_read (chỉ đọc). Token được lưu trên máy chạy app và không hiện lại.</p>
      <details>
        <summary>Lấy token và ID ở đâu?</summary>
        <ol>
          <li>Vào developers.facebook.com, tạo ứng dụng loại Business, thêm Marketing API.</li>
          <li>Vào business.facebook.com/settings, mục Người dùng hệ thống: tạo một người dùng và gán tài khoản quảng cáo với quyền xem hiệu suất.</li>
          <li>Bấm Tạo token, chọn ứng dụng trên, chỉ tick ads_read.</li>
          <li>ID tài khoản là dãy số trong Ads Manager, cạnh tên tài khoản.</li>
        </ol>
      </details>
    </section>
  );
}
