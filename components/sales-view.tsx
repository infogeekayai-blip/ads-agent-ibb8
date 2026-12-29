"use client";

import { useEffect, useState, type FormEvent } from "react";
import { DEMO, MIN_SAMPLE, REASONS, groupBy, lostReasons, outOfCoverage, readLeads, speedBucket, summary, toCsv, type Lead } from "../lib/sales";
import type { Saved } from "../lib/store";
import { pct } from "../lib/rules";

const RESULTS = ["PTTB", ...Object.keys(REASONS)];
const today = () => new Date().toLocaleDateString("sv-SE");
const vn = (d: string) => d.split("-").reverse().join("/");
const monthName = (m: string) => `Tháng ${m.slice(5)}/${m.slice(0, 4)}`;
const uniq = (values: (string | undefined)[]) => [...new Set(values.filter(Boolean) as string[])].sort();

async function api(method: string, data?: unknown, url = "/api/leads") {
  const res = await fetch(url, data ? { method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) } : { method, cache: "no-store" });
  if (!res.ok) throw new Error();
  return res.json();
}

function Rates({ title, hint, label, rows }: { title: string; hint?: string; label: string; rows: ReturnType<typeof groupBy> }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[label, "Lead", "PTTB", "Tỷ lệ chốt"].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <td>{r.name}</td>
                <td>{r.total}</td>
                <td>{r.won}</td>
                <td>{r.done < MIN_SAMPLE ? <span className="sub">{pct(r.rate)} · ít số</span> : <b>{pct(r.rate)}</b>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hint && <p className="sub">{hint}</p>}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

const EMPTY = { date: "", campaign: "", ad: "", name: "", phone: "", ward: "", sale: "", minutes: "", result: "" };

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="group">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

export type PageOption = { name: string; campaign: string };

export function SalesView({ pages, pageOf }: { pages: PageOption[]; pageOf: (campaign: string) => string }) {
  const [names, setNames] = useState<string[]>([]);
  const [newName, setNewName] = useState("");
  const [managing, setManaging] = useState(false);
  const [leads, setLeads] = useState<Saved[] | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [tab, setTab] = useState<"input" | "stats">("input");
  const [month, setMonth] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = () => Promise.all([api("GET").then(setLeads), api("GET", undefined, "/api/sales").then(setNames)]);

  useEffect(() => {
    setForm((f) => ({ ...f, date: today(), sale: localStorage.getItem("sale") ?? "" }));
    setMonth(today().slice(0, 7));
    refresh().catch(() => setMessage("Không đọc được sổ lead. Kiểm tra máy chạy app."));
    // nhiều sale cùng nhập: cập nhật lại định kỳ
    const timer = setInterval(() => refresh().catch(() => {}), 15000);
    return () => clearInterval(timer);
  }, []);

  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    try {
      const done = await work();
      await refresh();
      setMessage(done);
    } catch {
      setMessage("⚠ Chưa lưu được. Kiểm tra máy chạy app còn bật rồi thử lại.");
    }
    setBusy(false);
  };

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const phone = form.phone.replace(/[\s.]/g, "");
    const same = all.find((l) => l.phone === phone);
    if (same && !confirm(`Số này đã nhập ngày ${vn(same.date)} (${same.sale}). Vẫn lưu thêm?`)) return;
    run(async () => {
      await api("POST", { ...form, minutes: form.minutes === "" ? null : Number(form.minutes), closed: form.result === "PTTB" ? today() : "" });
      localStorage.setItem("sale", form.sale);
      setMonth(form.date.slice(0, 7));
      setForm({ ...EMPTY, date: form.date, campaign: form.campaign, ad: form.ad, sale: form.sale });
      return "✓ Đã lưu lead";
    });
  };

  const addName = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api("POST", { name: newName }, "/api/sales");
      setForm((f) => ({ ...f, sale: newName.trim() }));
      setNewName("");
      return "✓ Đã thêm sale";
    });
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    const { leads: rows, error } = readLeads(await file.text());
    if (error) return setMessage(error);
    run(async () => `✓ Đã thêm ${(await api("POST", { leads: rows })).added} lead từ file`);
  };

  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toCsv(inMonth)], { type: "text/csv;charset=utf-8" }));
    a.download = `so-lead-${month || "tat-ca"}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const all = leads ?? [];
  const months = uniq([today().slice(0, 7), ...all.map((l) => l.date.slice(0, 7))]).reverse();
  const inMonth = all.filter((l) => !month || l.date.startsWith(month));
  // Lead cũ còn đang xử lý vẫn hiện để sale cập nhật khi chốt
  const carried = month ? all.filter((l) => !l.result && l.date.slice(0, 7) < month) : [];
  const rows = [...inMonth, ...carried].sort((a, b) => b.date.localeCompare(a.date));
  const s = summary(inMonth);
  const demo = leads !== null && leads.length === 0;
  const stats: Lead[] = demo ? DEMO : inMonth;
  const reasons = lostReasons(stats);
  const wards = outOfCoverage(stats);

  return (
    <>
      <div className="head">
        <div className="seg">
          <button aria-pressed={tab === "input"} onClick={() => setTab("input")}>Nhập lead</button>
          <button aria-pressed={tab === "stats"} onClick={() => setTab("stats")}>Phân tích</button>
        </div>
        <div className="form">
          <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Chọn tháng">
            {months.map((m) => (
              <option key={m} value={m}>{monthName(m)}</option>
            ))}
            <option value="">Tất cả các tháng</option>
          </select>
          <button className="ghost" onClick={download} disabled={!inMonth.length}>Xuất file</button>
          <label className="ghost">
            Nhập file
            <input type="file" accept=".csv,.tsv,text/csv" hidden onChange={(e) => (importFile(e.target.files?.[0]), (e.target.value = ""))} />
          </label>
        </div>
      </div>

      <section className="stats">
        {[
          ["Lead trong tháng", s.total],
          ["Đang xử lý", s.total - s.done + carried.length],
          ["PTTB", s.won],
          ["Tỷ lệ chốt", pct(s.rate)],
        ].map(([label, value]) => (
          <div className="card" key={label}>
            <small>{label}</small>
            <b>{value}</b>
          </div>
        ))}
      </section>

      {message && <div className="notice" role="status">{message}</div>}

      {tab === "input" && (
        <>
          <section className="card">
            <div className="head">
              <h2>Thêm lead mới</h2>
              <button type="button" className="ghost" aria-expanded={managing} onClick={() => setManaging(!managing)}>Quản lý sale</button>
            </div>
            <form className="entry" onSubmit={submit}>
              <Group title="1. Khách đến từ đâu">
                <Field label="Ngày khách nhắn *">
                  <input type="date" required value={form.date} onChange={set("date")} />
                </Field>
                <Field label="Page *">
                  <select required value={form.campaign} onChange={set("campaign")}>
                    <option value="">Chọn page</option>
                    {pages.map((p) => (
                      <option key={p.campaign} value={p.campaign}>{p.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Mã quảng cáo">
                  <input list="ads" value={form.ad} onChange={set("ad")} />
                </Field>
              </Group>
              <Group title="2. Thông tin khách">
                <Field label="Tên khách hàng *">
                  <input required value={form.name} onChange={set("name")} maxLength={100} autoComplete="off" />
                </Field>
                <Field label="Số điện thoại *">
                  <input required type="tel" inputMode="numeric" pattern="0[0-9 .]{8,13}" title="Số bắt đầu bằng 0, ví dụ 0905 123 456" value={form.phone} onChange={set("phone")} autoComplete="off" />
                </Field>
                <Field label="Phường / Xã">
                  <input list="wards" value={form.ward} onChange={set("ward")} />
                </Field>
              </Group>
              <Group title="3. Sale xử lý">
                <Field label="Sale *">
                  <select required value={form.sale} onChange={set("sale")}>
                    <option value="">{names.length ? "Chọn sale" : "Chưa có, bấm Quản lý sale"}</option>
                    {names.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Trả lời sau (phút)">
                  <input type="number" min="0" value={form.minutes} onChange={set("minutes")} />
                </Field>
                <Field label="Kết quả">
                  <select value={form.result} onChange={set("result")}>
                    <option value="">Đang xử lý</option>
                    {RESULTS.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </Field>
              </Group>
              <button className="btn save" disabled={busy}>+ Lưu lead</button>
            </form>
            {managing && (
              <div className="manage">
                <form className="form" onSubmit={addName}>
                  <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} placeholder="Tên sale mới" aria-label="Tên sale mới" />
                  <button className="btn" disabled={busy || !newName.trim()}>Thêm sale</button>
                </form>
                <div className="form">
                  {names.map((n) => (
                    <span className="tag" key={n}>
                      {n}
                      <button className="link" aria-label={`Xóa sale ${n}`} disabled={busy} onClick={() => confirm(`Bỏ ${n} khỏi danh sách? Lead đã nhập vẫn giữ nguyên.`) && run(async () => (await api("DELETE", { name: n }, "/api/sales"), "Đã bỏ khỏi danh sách"))}>×</button>
                    </span>
                  ))}
                </div>
              </div>
            )}
            {[["ads", uniq(all.map((l) => l.ad))], ["wards", uniq(all.map((l) => l.ward))]].map(([id, options]) => (
              <datalist id={id as string} key={id as string}>
                {(options as string[]).map((o) => (
                  <option key={o} value={o} />
                ))}
              </datalist>
            ))}
          </section>

          <section className="card">
            <h2>Danh sách lead</h2>
            {rows.length === 0 ? (
              <p className="sub">{leads === null ? "Đang tải…" : "Chưa có lead nào trong tháng này."}</p>
            ) : (
              <div className="scroll">
                <table className="left">
                  <thead>
                    <tr>
                      {["Ngày", "Khách hàng", "Số điện thoại", "Page", "Phường/Xã", "Mã QC", "Sale", "Phản hồi", "Kết quả", "Ngày chốt", ""].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((l) => (
                      <tr key={l.id}>
                        <td>{vn(l.date)}</td>
                        <td>{l.name || "—"}</td>
                        <td>{l.phone || "—"}</td>
                        <td>{pageOf(l.campaign)}</td>
                        <td>{l.ward || "—"}</td>
                        <td>{l.ad || "—"}</td>
                        <td>{l.sale}</td>
                        <td>{l.minutes === null ? "—" : `${l.minutes} phút`}</td>
                        <td>
                          <select
                            className={l.result === "PTTB" ? "result won" : l.result ? "result lost" : "result"}
                            value={l.result}
                            disabled={busy}
                            aria-label={`Kết quả lead ${l.name || vn(l.date)}`}
                            onChange={(e) => run(async () => (await api("PATCH", { id: l.id, result: e.target.value }), "✓ Đã cập nhật kết quả"))}
                          >
                            <option value="">Đang xử lý</option>
                            {uniq([...RESULTS, l.result]).map((r) => (
                              <option key={r}>{r}</option>
                            ))}
                          </select>
                        </td>
                        <td>{l.closed ? vn(l.closed) : "—"}</td>
                        <td>
                          <button className="link" disabled={busy} onClick={() => confirm("Xóa hẳn lead này?") && run(async () => (await api("DELETE", { id: l.id }), "Đã xóa lead"))}>
                            Xóa
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {tab === "stats" && (
        <>
          {demo && <div className="notice">Đang xem <b>dữ liệu minh họa</b> vì sổ lead chưa có dòng nào.</div>}
          <div className="two">
            <section className="card">
              <h2>Vì sao không chốt được</h2>
              {reasons.length === 0 && <p className="sub">Chưa có lead nào bị ghi lý do.</p>}
              {reasons.map((r) => (
                <div className="reason" key={r.reason}>
                  <div className="head">
                    <b>{r.reason}</b>
                    <span>{r.n} lead · {pct(r.share)}</span>
                  </div>
                  <div className="track">
                    <i style={{ width: pct(r.share) }} />
                  </div>
                  {r.advice && <small>{r.advice}</small>}
                </div>
              ))}
            </section>
            <div className="stack">
              <Rates title="Tốc độ phản hồi" label="Trả lời sau" rows={groupBy(stats, speedBucket)} />
              <section className="card">
                <h2>Khu vực hay ngoài hạ tầng</h2>
                {wards.length === 0 ? <p className="sub">Chưa có.</p> : wards.map((w) => <div key={w.name}>{w.name}: <b>{w.total}</b> lead</div>)}
              </section>
            </div>
          </div>
          <Rates title="Mẫu quảng cáo nào ra thuê bao" label="Mã quảng cáo" rows={groupBy(stats, (l) => l.ad)} />
          <div className="two">
            <Rates title="Theo page" label="Page" rows={groupBy(stats, (l) => pageOf(l.campaign))} />
            <Rates title="Theo sale" label="Sale" hint="Chênh lệch có thể do khu vực khác nhau." rows={groupBy(stats, (l) => l.sale)} />
          </div>
        </>
      )}
    </>
  );
}
