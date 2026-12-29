"use client";

import { useState } from "react";
import { MetaForm } from "./meta-form";
import { SheetForm } from "./sheet-form";
import type { Change, Config } from "../lib/dataset";
import { matchRegion, type campaigns } from "../lib/regions";

const vn = (d: string) => d.split("-").reverse().join("/");

type Pending = { id: string; name: string; known: boolean };

function PendingRow({ p, names, onChange }: { p: Pending; names: string; onChange: (c: Change) => void }) {
  const [name, setName] = useState(p.known ? p.name : "");
  return (
    <div className="pending">
      <div>
        <b>{p.known ? p.name : p.id}</b>
        <small>{names}</small>
      </div>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Đặt tên hiển thị" aria-label={`Tên hiển thị cho ${p.id}`} />
      <button className="btn" disabled={!name.trim()} onClick={() => onChange({ action: "approve", id: p.id, name })}>
        Duyệt
      </button>
      <button className="ghost" onClick={() => onChange({ action: "ignore", id: p.id })}>
        Bỏ qua
      </button>
    </div>
  );
}

export function RulesView({ campaigns: list, pending, config, onChange, onConnected }: { campaigns: ReturnType<typeof campaigns>; pending: Pending[]; config: Config; onChange: (c: Change) => void; onConnected: () => void }) {
  const [test, setTest] = useState("");
  const found = test.trim() ? matchRegion(test, config.aliases) : null;

  return (
    <>
      <MetaForm onSaved={onConnected} />
      <SheetForm onSaved={onConnected} />

      <section className="card">
        <h2>Chờ duyệt ({pending.length})</h2>
        {pending.length === 0 && <p className="sub">Không có tỉnh/page mới. Khi đồng bộ thấy từ khóa mới, nó sẽ nằm ở đây.</p>}
        {pending.map((p) => (
          <PendingRow key={p.id} p={p} names={list.filter((c) => c.region.id === p.id).map((c) => c.campaign).join(", ")} onChange={onChange} />
        ))}
        {pending.length > 0 && <p className="sub">Chưa duyệt thì chưa được tính vào dashboard.</p>}
        {config.ignored.length > 0 && (
          <div className="form">
            <span className="sub">Đã bỏ qua:</span>
            {config.ignored.map((id) => (
              <span className="tag" key={id}>
                {id}
                <button className="link" onClick={() => onChange({ action: "restore", id })}>
                  Xét lại
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Cách đặt tên chiến dịch</h2>
        <p>
          Đặt theo dạng <b>ngày/tháng_TÊNTỈNH</b>, viết liền không dấu, ví dụ <b>18/12_HUE</b> hoặc <b>18/12_DANANG_video2</b>.
        </p>
        <div className="form">
          <input value={test} onChange={(e) => setTest(e.target.value)} placeholder="Thử một tên chiến dịch" aria-label="Thử tên chiến dịch" />
          {found && (found.known ? <span>✓ Nhận là <b>{found.name}</b></span> : <span>⚠ Chưa nhận ra, sẽ chờ duyệt với từ khóa <b>{found.name}</b></span>)}
        </div>
      </section>

      <section className="card">
        <h2>Danh sách chiến dịch</h2>
        <div className="scroll">
          <table className="left">
            <thead>
              <tr>
                {["Chiến dịch", "Tỉnh nhận được", "Trạng thái", "Chi tiêu từ", "Đến", ""].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...list]
                .sort((a, b) => Number(b.active) - Number(a.active) || b.last.localeCompare(a.last))
                .map((c) => (
                  <tr key={c.campaign}>
                    <td>{c.campaign}</td>
                    <td>{c.region.name}</td>
                    <td>
                      <span className={`badge ${c.active ? "good" : "waiting"}`}>{c.active ? "● Đang chạy" : "■ Đã dừng"}</span>
                    </td>
                    <td>{vn(c.first)}</td>
                    <td>{vn(c.last)}</td>
                    <td>{config.approved.includes(c.region.id) ? "" : config.ignored.includes(c.region.id) ? "Đã bỏ qua" : "Chờ duyệt"}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
