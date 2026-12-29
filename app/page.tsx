"use client";

import { useEffect, useState } from "react";
import { BadgeDollarSign, LayoutDashboard, MessageCircle, Phone, Search, Send, Settings, RefreshCw, Target, UserCheck, Users } from "lucide-react";
import { Trend } from "../components/charts";
import { RulesView } from "../components/rules-view";
import { SalesView } from "../components/sales-view";
import { DAYS as RAW, LAST_DATE, type Day } from "../lib/data";
import { matchRegion, regions } from "../lib/regions";
import { PRESETS, length, preset } from "../lib/range";
import { DEFAULT_CONFIG, mergeLeads, type Change, type Config, type History } from "../lib/dataset";
import type { MetaData } from "../lib/meta";
import type { Lead } from "../lib/sales";
import {
  ADS_SPECS,
  BIZ_SPECS,
  STATUS_LABEL,
  TARGET,
  analyse,
  byUrgency,
  compare,
  metrics,
  money,
  morningReport,
  pct,
  sum,
  type Metrics,
  type Row,
  type Status,
} from "../lib/rules";

const VIEWS = [
  { v: "overview", label: "Tổng quan", icon: LayoutDashboard },
  { v: "camp", label: "Phân tích camp", icon: Search },
  { v: "sales", label: "Sale & lead", icon: Users },
  { v: "report", label: "Bản tin 8h", icon: Send },
  { v: "rules", label: "Cài đặt", icon: Settings },
];
const GRAINS = [
  { v: "day", label: "Ngày" },
  { v: "week", label: "Tuần" },
  { v: "month", label: "Tháng" },
];
const TRENDS = [
  { v: "spend", label: "Chi tiêu", unit: "$" },
  { v: "messages", label: "Tin nhắn", unit: "" },
  { v: "phones", label: "Lead", unit: "" },
  { v: "pttb", label: "PTTB", unit: "" },
  { v: "cpMsg", label: "Giá tin", unit: "$" },
  { v: "cpm", label: "CPM", unit: "$" },
  { v: "ctr", label: "CTR", unit: "%" },
  { v: "cpc", label: "CPC", unit: "$" },
];

const show = (v: number | null, unit: string) => (unit === "$" ? money(v) : pct(v, 2));
const count = (n: number) => n.toLocaleString("vi-VN");

function Seg<T extends string | number>({ options, value, onChange }: { options: { v: T; label: string }[]; value: T; onChange: (v: NoInfer<T>) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.v} aria-pressed={o.v === value} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const Badge = ({ s }: { s: Status }) => <span className={`badge ${s}`}>{STATUS_LABEL[s]}</span>;
const Score = ({ v }: { v: number }) => (
  <span className="score">
    <span className="bar">
      <i style={{ width: `${v}%` }} />
    </span>
    <b>{v}</b>
  </span>
);

// Mức lệch so với trung bình: chữ + mũi tên, không chỉ dựa vào màu
function Delta({ d }: { d: number | null }) {
  if (d === null) return <span className="delta">—</span>;
  if (Math.abs(d) < 0.1) return <span className="delta">≈ ngang TB</span>;
  return <span className={`delta ${d > 0 ? "up" : "down"}`}>{d > 0 ? "▲ tốt hơn" : "▼ kém hơn"} {pct(Math.abs(d))}</span>;
}

function MetricList({ specs, row, avg }: { specs: typeof ADS_SPECS; row: Row; avg: Metrics }) {
  return (
    <ul className="metrics">
      {specs.map((s) => (
        <li key={s.key}>
          <div>
            <b>{s.label}</b>
            <small>{s.hint}</small>
          </div>
          <div className="num">
            <b>{show(row.metrics[s.key], s.unit)}</b>
            <small>TB {show(avg[s.key], s.unit)}</small>
          </div>
          <Delta d={compare(s, row.metrics[s.key], avg[s.key])} />
        </li>
      ))}
    </ul>
  );
}

function Funnel({ r }: { r: Row }) {
  const t = r.totals;
  const steps = [
    { name: "Hiển thị", n: t.impressions, cost: `CPM ${money(r.metrics.cpm)}`, rate: null },
    { name: "Bấm liên kết", n: t.clicks, cost: `CPC ${money(r.metrics.cpc)}`, rate: r.metrics.ctr },
    { name: "Tin nhắn", n: t.messages, cost: `${money(r.metrics.cpMsg)}/tin`, rate: r.metrics.clickToMsg },
    { name: "Lead (SĐT)", n: t.phones, cost: `${money(r.metrics.cpl)}/lead`, rate: r.metrics.msgToPhone },
    { name: "PTTB", n: t.pttb, cost: `${money(r.metrics.cpPttb)}/PTTB`, rate: r.metrics.phoneToPttb },
  ];
  return (
    <div className="funnel">
      {steps.map((s, i) => (
        <div key={s.name} className={i < 3 ? "step ads" : "step biz"}>
          <small>{s.name}</small>
          <b>{count(s.n)}</b>
          <small>{s.cost}</small>
          {s.rate !== null && <em>{pct(s.rate, i === 1 ? 2 : 0)} bước trước</em>}
        </div>
      ))}
    </div>
  );
}

// Ma trận 2 chiều: ngang là chất lượng quảng cáo, dọc là giá mỗi thuê bao (càng cao trên hình càng rẻ)
function Matrix({ rows, onPick }: { rows: Row[]; onPick: (id: string) => void }) {
  const max = Math.max(TARGET * 1.5, ...rows.map((r) => r.metrics.cpPttb ?? 0));
  const x = (score: number) => Math.max(14, Math.min(86, score));
  // mức mục tiêu TARGET nằm đúng giữa khung
  const y = (cp: number) => Math.max(8, Math.min(92, cp <= TARGET ? (cp / TARGET) * 50 : 50 + ((cp - TARGET) / (max - TARGET || 1)) * 42));
  return (
    <>
      <div className="matrix">
        <span className="q tl">Ads yếu · đạt mục tiêu<br />→ Giữ, hạ giá quảng cáo</span>
        <span className="q tr">Ads tốt · đạt mục tiêu<br />→ Nhân rộng</span>
        <span className="q bl">Ads yếu · trên mục tiêu<br />→ Sửa quảng cáo trước</span>
        <span className="q br">Ads tốt · trên mục tiêu<br />→ Sửa khâu bán hàng</span>
        {rows.map((r) =>
          r.metrics.cpPttb === null ? null : (
            <button key={r.id} className={`dot ${r.status}`} style={{ left: `${x(r.score)}%`, top: `${y(r.metrics.cpPttb)}%` }} onClick={() => onPick(r.id)} title={`Điểm ads ${r.score} · CP/PTTB ${money(r.metrics.cpPttb)}`}>
              <i />
              {r.name} {money(r.metrics.cpPttb)}
            </button>
          ),
        )}
      </div>
      <div className="sub axis">
        <span>↑ Thuê bao rẻ hơn (vạch giữa là mục tiêu ${TARGET})</span>
        <span>Điểm kỹ thuật ads tốt hơn →</span>
      </div>
    </>
  );
}

const short = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
function bucket(date: string, grain: string) {
  if (grain === "day") return short(date);
  if (grain === "month") return `Tháng ${date.slice(5, 7)}`;
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return `Tuần ${short(d.toISOString().slice(0, 10))}`;
}

function series(days: Day[], grain: string, metric: string, unit: string) {
  const groups = new Map<string, Day[]>();
  for (const d of [...days].sort((a, b) => a.date.localeCompare(b.date))) {
    const key = bucket(d.date, grain);
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  return [...groups].map(([name, rows]) => {
    const t = sum(rows);
    const all = { ...t, ...metrics(t) } as Record<string, number | null>;
    const value = all[metric];
    return { name, value: value === null ? null : Number((unit === "%" ? value * 100 : value).toFixed(2)) };
  });
}

function TrendCard({ days }: { days: Day[] }) {
  const [grain, setGrain] = useState("day");
  const [metric, setMetric] = useState("spend");
  const m = TRENDS.find((x) => x.v === metric)!;
  return (
    <section className="card">
      <div className="head">
        <h2>Xu hướng {m.label.toLowerCase()}</h2>
        <Seg options={GRAINS} value={grain} onChange={setGrain} />
      </div>
      <div style={{ marginBottom: 12 }}>
        <Seg options={TRENDS} value={metric} onChange={setMetric} />
      </div>
      <Trend data={series(days, grain, metric, m.unit)} label={m.label} unit={m.unit} />
    </section>
  );
}

export default function Page() {
  const [view, setView] = useState("overview");
  const [picker, setPicker] = useState({ key: "14", from: "", to: "" });
  const [picked, setPicked] = useState("PHANTHIET");
  const [scope, setScope] = useState("active");
  const [config, setConfig] = useState<Config>(DEFAULT_CONFIG);
  const [meta, setMeta] = useState<MetaData | null>(null);
  const [configured, setConfigured] = useState(false);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [history, setHistory] = useState<History[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState("");

  const load = async () => {
    const get = (url: string) => fetch(url, { cache: "no-store" }).then((res) => (res.ok ? res.json() : Promise.reject()));
    const [saved, cfg, book] = await Promise.all([get("/api/sync"), get("/api/regions"), get("/api/leads")]);
    setMeta(saved.data);
    setHistory(saved.history ?? []);
    setConfigured(saved.configured);
    setConfig(cfg);
    setLeads(book);
  };
  const sync = async () => {
    setSyncing(true);
    setSyncError("");
    try {
      const res = await fetch("/api/sync", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      const json = await res.json();
      if (!res.ok) setSyncError(json.error);
      else await load();
    } catch {
      setSyncError("Không kết nối được máy chạy app.");
    }
    setSyncing(false);
  };

  useEffect(() => {
    load().catch(() => setSyncError("Không đọc được dữ liệu đã lưu."));
  }, [view]);
  // Đã nối Meta thì tự đồng bộ mỗi 30 phút khi trang đang mở
  useEffect(() => {
    if (!configured) return;
    const timer = setInterval(sync, 30 * 60 * 1000);
    return () => clearInterval(timer);
  }, [configured]);

  const change = async (c: Change) => {
    const res = await fetch("/api/regions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(c) });
    if (res.ok) setConfig(await res.json());
    else setSyncError("Chưa lưu được, thử lại.");
  };

  // Có số Meta thì dùng số thật + sổ lead; chưa có thì dùng dữ liệu mẫu
  const source = meta ? mergeLeads(meta.days, leads, meta.since, config.aliases, history) : RAW;
  const end = meta ? new Date(meta.syncedAt).toLocaleDateString("sv-SE") : LAST_DATE;
  const endVn = end.split("-").reverse().join("/");
  const firstLead = [...leads, ...history].map((l) => l.date).sort()[0];
  const range = picker.key === "custom" ? { from: picker.from, to: picker.to } : preset(picker.key, end);
  const window = length(range);
  const bizDays = !meta ? Infinity : firstLead ? Math.max(0, length({ from: firstLead, to: range.to })) : 0;
  // bản tin 8h luôn tính theo ngày mới nhất, không theo bộ lọc
  const reportBizDays = !meta ? Infinity : firstLead ? length({ from: firstLead, to: end }) : 0;

  const found = regions(source, end, config.aliases, meta?.active);
  const approved = new Set(config.approved);
  const camps = found.regions.filter((c) => approved.has(c.id));
  const pending = found.regions.filter((c) => !approved.has(c.id) && !config.ignored.includes(c.id));
  const days = found.days.filter((d) => approved.has(d.camp));
  const campaigns = found.campaigns;

  const { all, allMetrics: a, rows } = analyse(days, camps, window, range.to, bizDays);
  const inRange = days.filter((d) => d.date >= range.from && d.date <= range.to);
  const earliest = days.map((d) => d.date).sort()[0];
  // Bộ lọc chỉ đổi danh sách hiển thị; các ô tổng vẫn gồm cả camp đã dừng
  const shown = rows.filter((x) => (scope === "all" || x.active) && (x.totals.spend > 0 || x.totals.phones > 0 || x.totals.pttb > 0));
  const ranked = byUrgency(shown).sort((a, b) => Number(b.active) - Number(a.active));
  const r = shown.find((x) => x.id === picked) ?? ranked[0];
  const open = (id: string) => {
    setPicked(id);
    setView("camp");
  };

  const kpis = [
    { label: "CP / PTTB", value: money(a.cpPttb), note: `Mục tiêu $${TARGET}`, icon: Target, main: true },
    { label: "Chi tiêu", value: money(all.spend), note: `${count(all.impressions)} hiển thị`, icon: BadgeDollarSign },
    { label: "Tin nhắn", value: count(all.messages), note: `${money(a.cpMsg)} / tin`, icon: MessageCircle },
    { label: "Lead (SĐT)", value: count(all.phones), note: `${money(a.cpl)} / lead`, icon: Phone },
    { label: "PTTB", value: count(all.pttb), note: `${pct(a.phoneToPttb)} lead chốt được`, icon: UserCheck },
  ];

  return (
    <div className="shell">
      <aside>
        <div className="logo">
          <span>F</span> Ads Agent
        </div>
        {VIEWS.map(({ v, label, icon: Icon }) => (
          <button key={v} aria-current={view === v} onClick={() => setView(v)}>
            <Icon size={18} /> {label}
          </button>
        ))}
        <p>{meta ? "Số quảng cáo từ Meta. Lead và PTTB từ sổ lead của sale." : "Dữ liệu mẫu. Lâm Đồng theo ngày là số thật; tỉnh khác chia từ tổng tháng. Hiển thị, click, video, tần suất là mô phỏng."}</p>
      </aside>

      <main>
        <header className="head">
          <div>
            <h1>{VIEWS.find((x) => x.v === view)!.label}</h1>
            <div className="sub">FPT Telecom · {camps.filter((c) => c.active).length} tỉnh đang chạy · {camps.filter((c) => !c.active).length} đã dừng · số liệu đến {endVn}{meta && ` · đồng bộ lúc ${new Date(meta.syncedAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`}</div>
          </div>
          <div className="head">
          <button className="sync" onClick={sync} disabled={syncing}>
            <RefreshCw size={15} className={syncing ? "spin" : ""} /> {syncing ? "Đang đồng bộ…" : "Đồng bộ"}
          </button>
          <div className="head" hidden={view === "sales" || view === "rules"}>
            <Seg options={[{ v: "active", label: "Đang chạy" }, { v: "all", label: "Cả camp đã dừng" }]} value={scope} onChange={setScope} />
            <div className="range">
              <select value={picker.key} onChange={(e) => setPicker({ key: e.target.value, ...range })} aria-label="Khoảng thời gian">
                {PRESETS.map((x) => (
                  <option key={x.v} value={x.v}>{x.label}</option>
                ))}
                <option value="custom">Tùy chọn</option>
              </select>
              <input type="date" aria-label="Từ ngày" value={range.from} min={earliest} max={end} onChange={(e) => e.target.value && setPicker({ key: "custom", from: e.target.value, to: e.target.value > range.to ? e.target.value : range.to })} />
              <span>→</span>
              <input type="date" aria-label="Đến ngày" value={range.to} min={earliest} max={end} onChange={(e) => e.target.value && setPicker({ key: "custom", to: e.target.value, from: e.target.value < range.from ? e.target.value : range.from })} />
            </div>
          </div>
          </div>
        </header>

        {syncError && <div className="notice" role="alert">⚠ {syncError}</div>}
        {pending.length > 0 && view !== "rules" && (
          <div className="notice">
            <b>{pending.length} tỉnh/page mới chờ duyệt:</b> {pending.map((x) => x.name).join(", ")}{" "}
            <button className="ghost" onClick={() => setView("rules")}>Xem và duyệt</button>
          </div>
        )}
        {window < 7 && view !== "sales" && view !== "rules" && (
          <div className="notice">Đang xem {window} ngày: chỉ để theo dõi số, chưa kết luận CP/PTTB (cần từ 7 ngày).</div>
        )}
        {meta && bizDays < 7 && (
          <div className="notice">Sổ lead mới có {bizDays} ngày dữ liệu nên chưa đánh giá CP/PTTB. Cần sale nhập đủ 7 ngày.</div>
        )}
        {meta && firstLead && firstLead > meta.since && (
          <div className="notice">Số lead và PTTB có từ {firstLead.split("-").reverse().join("/")}. Khoảng thời gian dài hơn mốc này sẽ làm CP/PTTB cao hơn thực tế.</div>
        )}

        {view === "overview" && (
          <>
            <section className="kpis">
              {kpis.map(({ label, value, note, icon: Icon, main }) => (
                <div className={main ? "card kpi main" : "card kpi"} key={label}>
                  <div className="head">
                    <span>{label}</span>
                    <Icon size={18} />
                  </div>
                  <b>{value}</b>
                  <small>{note}</small>
                </div>
              ))}
            </section>

            <div className="two">
              <section className="card">
                <h2>Bản đồ camp: quảng cáo × kinh doanh</h2>
                <Matrix rows={shown} onPick={open} />
              </section>
              <section className="card">
                <h2>Việc cần làm hôm nay</h2>
                <ul className="todo">
                  {ranked.map((x) => (
                    <li key={x.id}>
                      <button onClick={() => open(x.id)}>
                        <span>
                          <b>{x.name}</b> · {x.verdict.title}
                          {!x.active && <em className="off">Đã dừng</em>}
                        </span>
                        <Badge s={x.status} />
                        <small>{x.actions[0]}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <section className="card">
              <h2>So sánh toàn bộ chỉ số</h2>
              <div className="scroll">
                <table>
                  <thead>
                    <tr className="groups">
                      <th />
                      <th />
                      <th colSpan={8} className="ads">Kỹ thuật quảng cáo</th>
                      <th colSpan={7} className="biz">Kinh doanh</th>
                      <th />
                    </tr>
                    <tr>
                      {["Camp", "Chi tiêu", "Điểm ads", "CPM", "CTR", "CPC", "Tần suất", "Xem 3s", "Tin nhắn", "Giá/tin", "Lead", "CP/Lead", "Tin→Lead", "PTTB", "Lead→PTTB", "CP/PTTB", "Đánh giá", "Kết luận"].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ranked.map((x) => (
                      <tr key={x.id} onClick={() => open(x.id)}>
                        <td><b>{x.name}</b>{!x.active && <em className="off">Đã dừng</em>}</td>
                        <td>{money(x.totals.spend)}</td>
                        <td><Score v={x.score} /></td>
                        <td>{money(x.metrics.cpm)}</td>
                        <td>{pct(x.metrics.ctr, 2)}</td>
                        <td>{money(x.metrics.cpc)}</td>
                        <td>{x.frequency.toFixed(1)}</td>
                        <td>{pct(x.metrics.hook)}</td>
                        <td>{x.totals.messages}</td>
                        <td>{money(x.metrics.cpMsg)}</td>
                        <td>{x.totals.phones}</td>
                        <td>{money(x.metrics.cpl)}</td>
                        <td>{pct(x.metrics.msgToPhone)}</td>
                        <td>{x.totals.pttb}</td>
                        <td>{pct(x.metrics.phoneToPttb)}</td>
                        <td><b>{money(x.metrics.cpPttb)}</b></td>
                        <td><Badge s={x.status} /></td>
                        <td>{x.verdict.title}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <TrendCard days={inRange} />
          </>
        )}

        {view === "camp" && r && (
          <>
            <nav className="chips">
              {ranked.map((x) => (
                <button key={x.id} aria-pressed={x.id === r.id} onClick={() => setPicked(x.id)}>
                  <i className={x.status} /> {x.name}
                  {!x.active && <em className="off">Đã dừng</em>}
                </button>
              ))}
            </nav>

            <section className={`card verdict ${r.status}`}>
              <div>
                <div className="head start">
                  <h2>{r.name}: {r.verdict.title}</h2>
                  <Badge s={r.status} />
                </div>
                <p>{r.verdict.meaning}</p>
                <p className="sub">
                  Điểm kỹ thuật ads <b>{r.score}/100</b> (50 là ngang trung bình) · CP/PTTB <b>{money(r.metrics.cpPttb)}</b> so với mục tiêu ${TARGET} · đã chạy {r.age} ngày
                </p>
                {r.warnings.map((w) => (
                  <p className="sub" key={w}>⚠ {w}</p>
                ))}
              </div>
              <div>
                <b>Nên làm</b>
                <ol>
                  {r.actions.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ol>
              </div>
            </section>

            <section className="card">
              <h2>Phễu từ quảng cáo đến thuê bao</h2>
              <Funnel r={r} />
            </section>

            <div className="two">
              <section className="card side ads">
                <div className="head">
                  <h2>Kỹ thuật quảng cáo</h2>
                  <Score v={r.score} />
                </div>
                <MetricList specs={ADS_SPECS} row={r} avg={a} />
                <div className="facts">
                  <span>Hiển thị <b>{count(r.totals.impressions)}</b></span>
                  <span>Tiếp cận (ước) <b>{count(r.reach)}</b></span>
                  <span>Tần suất <b>{r.frequency.toFixed(1)}</b></span>
                  <span>Click <b>{count(r.totals.clicks)}</b></span>
                </div>
              </section>
              <section className="card side biz">
                <div className="head">
                  <h2>Kinh doanh</h2>
                  <Badge s={r.status} />
                </div>
                <MetricList specs={BIZ_SPECS} row={r} avg={a} />
                <div className="facts">
                  <span>Chi tiêu <b>{money(r.totals.spend)}</b></span>
                  <span>Tin nhắn <b>{r.totals.messages}</b></span>
                  <span>Lead <b>{r.totals.phones}</b></span>
                  <span>PTTB <b>{r.totals.pttb}</b></span>
                </div>
              </section>
            </div>

            <TrendCard days={inRange.filter((d) => d.camp === r.id)} />
          </>
        )}

        {view === "sales" && <SalesView
            pages={camps
              .filter((c) => c.active)
              .map((c) => ({
                name: c.name,
                // chiến dịch mới nhất đang chạy của page này
                campaign: campaigns.filter((x) => x.active && x.region.id === c.id).sort((a, b) => b.first.localeCompare(a.first))[0].campaign,
              }))}
            pageOf={(campaign) => matchRegion(campaign, config.aliases).name}
          />}

        {view === "rules" && <RulesView campaigns={campaigns} pending={pending} config={config} onChange={change} onConnected={() => load().then(sync)} />}

        {view === "report" && (
          <section className="card report">
            <h2>Xem trước, chưa gửi Zalo</h2>
            <pre>{morningReport(days, camps, end, reportBizDays)}</pre>
          </section>
        )}
      </main>
    </div>
  );
}
