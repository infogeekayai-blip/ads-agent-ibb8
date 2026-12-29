import type { Day } from "./data.ts";

export const TARGET = 6; // $/PTTB: từ đây trở xuống là tốt
export const WATCH = 8; // trên mức này là cao
export const STOP_SPEND = 3 * TARGET; // tiêu chừng này mà 0 PTTB thì báo động

export type Status = "good" | "watch" | "high" | "critical" | "waiting";

export const STATUS_LABEL: Record<Status, string> = {
  good: "✓ Tốt",
  watch: "● Theo dõi",
  high: "▲ Cao",
  critical: "⛔ Báo động",
  waiting: "… Chờ thêm số",
};

export type Totals = {
  spend: number;
  messages: number;
  phones: number;
  pttb: number;
  impressions: number;
  clicks: number;
  video3s: number;
  thruplay: number;
  days: number;
};

const div = (a: number, b: number): number | null => (b > 0 ? a / b : null);

export function sum(rows: Day[]): Totals {
  const t = { spend: 0, messages: 0, phones: 0, pttb: 0, impressions: 0, clicks: 0, video3s: 0, thruplay: 0, days: 0 };
  const dates = new Set<string>();
  for (const r of rows) {
    t.spend += r.spend;
    t.messages += r.messages;
    t.phones += r.phones;
    t.pttb += r.pttb;
    t.impressions += r.impressions;
    t.clicks += r.clicks;
    t.video3s += r.video3s;
    t.thruplay += r.thruplay;
    dates.add(r.date);
  }
  t.days = dates.size;
  return t;
}

export function metrics(t: Totals) {
  const cpm = div(t.spend * 1000, t.impressions);
  const ctr = div(t.clicks, t.impressions);
  return {
    cpPttb: div(t.spend, t.pttb),
    cpMsg: div(t.spend, t.messages),
    cpl: div(t.spend, t.phones),
    msgToPhone: div(t.phones, t.messages),
    // PTTB tính theo ngày chốt nên tỷ lệ này là xấp xỉ, có thể vượt 100% ở khoảng ngắn
    phoneToPttb: div(t.pttb, t.phones),
    cpm,
    ctr,
    cpc: div(t.spend, t.clicks),
    clickToMsg: div(t.messages, t.clicks),
    hook: div(t.video3s, t.impressions),
    hold: div(t.thruplay, t.impressions),
  };
}

// rows: toàn bộ lịch sử của 1 camp; window: số ngày gần nhất để xét
export function lastDays(rows: Day[], window: number, end: string): Day[] {
  const from = new Date(Date.parse(end) - (window - 1) * 864e5).toISOString().slice(0, 10);
  return rows.filter((r) => r.date >= from && r.date <= end);
}

export function status(t: Totals, ageDays: number): Status {
  if (ageDays < 7) return "waiting";
  if (t.pttb === 0) return t.spend >= STOP_SPEND ? "critical" : "waiting";
  const cp = t.spend / t.pttb;
  return cp <= TARGET ? "good" : cp <= WATCH ? "watch" : "high";
}

// Tần suất của ngày có chi tiêu gần nhất
const latestFrequency = (rows: Day[]) =>
  rows.filter((r) => r.spend > 0).sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.frequency ?? 0;

// Cảnh báo sớm theo tin nhắn và quảng cáo: 3 ngày gần nhất so với 7 ngày trước đó.
export function earlyWarnings(rows: Day[], end: string): string[] {
  const recent = lastDays(rows, 3, end);
  const prevEnd = new Date(Date.parse(end) - 3 * 864e5).toISOString().slice(0, 10);
  const prev = lastDays(rows, 7, prevEnd);
  const out: string[] = [];
  if (sum(prev).days >= 3) {
    const r = metrics(sum(recent));
    const p = metrics(sum(prev));
    if (r.cpMsg && p.cpMsg && r.cpMsg / p.cpMsg >= 1.3)
      out.push(`Giá tin nhắn tăng ${Math.round((r.cpMsg / p.cpMsg - 1) * 100)}% trong 3 ngày`);
    if (r.ctr && p.ctr && r.ctr / p.ctr <= 0.8)
      out.push(`Người xem ít bấm hơn ${Math.round((1 - r.ctr / p.ctr) * 100)}%`);
  }
  const freq = latestFrequency(recent);
  if (freq > 3) out.push(`Một người đã thấy quảng cáo ${freq.toFixed(1)} lần`);
  return out;
}

export const money = (v: number | null) => (v === null ? "—" : `$${v.toFixed(2)}`);
export const pct = (v: number | null, digits = 0) => (v === null ? "—" : `${(v * 100).toFixed(digits)}%`);

export type Metrics = ReturnType<typeof metrics>;
export type MetricKey = keyof Metrics;

type Spec = { key: MetricKey; label: string; hint: string; unit: "$" | "%"; better: "low" | "high"; weight: number; advice: string };

// Nhóm kỹ thuật quảng cáo
export const ADS_SPECS: Spec[] = [
  { key: "cpMsg", label: "Chi phí / tin nhắn", hint: "Số tiền để có 1 người nhắn", unit: "$", better: "low", weight: 3, advice: "Thử 2–3 nội dung mới và tệp khách khác để giảm giá tin nhắn" },
  { key: "cpm", label: "CPM", hint: "Giá cho 1.000 lượt hiển thị", unit: "$", better: "low", weight: 1, advice: "Hiển thị đắt: mở rộng tệp hoặc vị trí quảng cáo" },
  { key: "ctr", label: "CTR", hint: "Tỷ lệ người xem có bấm", unit: "%", better: "high", weight: 2, advice: "Ít người bấm: đổi ảnh bìa, tiêu đề, nêu giá và ưu đãi ngay đầu" },
  { key: "cpc", label: "CPC", hint: "Giá cho 1 lượt bấm", unit: "$", better: "low", weight: 1, advice: "Mỗi lượt bấm đắt: làm nội dung đúng nhu cầu địa phương hơn" },
  { key: "clickToMsg", label: "Bấm → nhắn tin", hint: "Bấm xong có chịu nhắn không", unit: "%", better: "high", weight: 1, advice: "Bấm nhiều mà ít nhắn: sửa lời chào và câu hỏi gợi ý trong Messenger" },
  { key: "hook", label: "Xem video 3 giây", hint: "3 giây đầu có giữ được người xem", unit: "%", better: "high", weight: 1, advice: "3 giây đầu chưa giữ chân: quay lại đoạn mở đầu" },
  { key: "hold", label: "Xem hết / 15 giây", hint: "Nội dung có đủ hấp dẫn", unit: "%", better: "high", weight: 1, advice: "Người xem bỏ giữa chừng: rút ngắn video" },
];

// Nhóm kinh doanh
export const BIZ_SPECS: Spec[] = [
  { key: "cpPttb", label: "Chi phí / PTTB", hint: "Tiền quảng cáo cho 1 thuê bao mới", unit: "$", better: "low", weight: 3, advice: "" },
  { key: "cpl", label: "Chi phí / lead", hint: "Tiền cho 1 số điện thoại", unit: "$", better: "low", weight: 1, advice: "" },
  { key: "msgToPhone", label: "Tin nhắn → lead", hint: "Người nhắn có để lại số", unit: "%", better: "high", weight: 1, advice: "Khách nhắn nhưng ít cho số: trả lời nhanh, báo giá rõ, xin số sớm" },
  { key: "phoneToPttb", label: "Lead → PTTB", hint: "Có số thì chốt được không", unit: "%", better: "high", weight: 1, advice: "Có số nhưng ít chốt: gọi lại sớm, xem lại ưu đãi và hạ tầng khu vực" },
];

// Lệch so với trung bình tài khoản; dương là tốt hơn
export function compare(spec: Spec, value: number | null, avg: number | null): number | null {
  if (value === null || !avg) return null;
  return spec.better === "low" ? 1 - value / avg : value / avg - 1;
}

// Điểm kỹ thuật ads 0–100, 50 là ngang trung bình tài khoản
export function adsScore(m: Metrics, avg: Metrics, frequency: number): number {
  let total = 0;
  let weights = 0;
  for (const s of ADS_SPECS) {
    const d = compare(s, m[s.key], avg[s.key]);
    if (d === null) continue;
    total += Math.max(-0.5, Math.min(0.5, d)) * s.weight;
    weights += s.weight;
  }
  const penalty = frequency > 3 ? 10 : 0;
  return Math.round(Math.max(0, Math.min(100, 50 + (weights ? (total / weights) * 100 : 0) - penalty)));
}

export function verdict(st: Status, score: number): { title: string; meaning: string } {
  const adsOk = score >= 50;
  if (st === "waiting") return { title: "Chờ thêm số", meaning: "Chưa đủ ngày hoặc đơn chốt để kết luận về hiệu quả kinh doanh." };
  if (st === "critical") return { title: "Xem xét tạm dừng", meaning: "Đã tiêu đáng kể nhưng chưa có thuê bao nào." };
  if (st === "good")
    return adsOk
      ? { title: "Nhân rộng", meaning: "Quảng cáo tốt và ra thuê bao rẻ." }
      : { title: "Giữ, hạ giá quảng cáo", meaning: "Ra thuê bao rẻ dù quảng cáo còn yếu, vẫn còn chỗ để rẻ hơn." };
  return adsOk
    ? { title: "Sửa khâu bán hàng", meaning: "Quảng cáo làm tốt việc kéo khách, nghẽn ở sau khi khách nhắn tin." }
    : { title: "Sửa quảng cáo trước", meaning: "Quảng cáo yếu hơn mặt bằng và thuê bao đang đắt." };
}

// Tối đa 3 việc, ưu tiên khâu lệch nhiều nhất
export function actions(st: Status, m: Metrics, avg: Metrics): string[] {
  const weak = (specs: Spec[]) =>
    specs
      .filter((s) => s.advice)
      .map((s) => ({ advice: s.advice, d: compare(s, m[s.key], avg[s.key]) ?? 0 }))
      .filter((x) => x.d <= -0.1)
      .sort((a, b) => a.d - b.d)
      .map((x) => x.advice);
  const ads = weak(ADS_SPECS);
  const biz = weak(BIZ_SPECS);
  if (st === "waiting") return ["Giữ nguyên, chờ đủ 7 ngày và có đơn chốt", ...ads].slice(0, 3);
  if (st === "critical") return ["Tạm dừng và kiểm tra các số đã xin được", ...biz, ...ads].slice(0, 3);
  if (st === "good") return ["Tăng ngân sách 15–20%, theo dõi 3 ngày", ...biz, ...ads].slice(0, 3);
  const list = [...biz.slice(0, 2), ...ads].slice(0, 3);
  return list.length ? list : ["Giữ ngân sách, theo dõi thêm vài ngày"];
}

const stoppedAdvice = (st: Status) =>
  st === "good" ? "Đã dừng nhưng thuê bao rẻ: cân nhắc bật lại" : "Đã dừng. Đơn chốt sau đó vẫn được cộng vào CP/PTTB";

export function analyse(days: Day[], camps: { id: string; name: string; active?: boolean }[], window: number, end: string, bizDays = Infinity) {
  // bizDays: số ngày đã có sổ lead; chưa đủ 7 ngày thì không kết luận kinh doanh
  const all = sum(lastDays(days, window, end));
  const allMetrics = metrics(all);
  const rows = camps.map((camp) => {
    const history = days.filter((d) => d.camp === camp.id);
    const current = lastDays(history, window, end);
    const t = sum(current);
    const age = Math.min(sum(history.filter((d) => d.date <= end)).days, bizDays);
    const m = metrics(t);
    // xem dưới 7 ngày thì chỉ đọc số, không kết luận CP/PTTB
    const st = status(t, window < 7 ? 0 : age);
    const frequency = latestFrequency(current);
    const score = adsScore(m, allMetrics, frequency);
    return {
      ...camp,
      totals: t,
      metrics: m,
      age,
      frequency,
      reach: frequency ? Math.round(t.impressions / frequency) : 0,
      score,
      status: st,
      verdict: verdict(st, score),
      active: camp.active ?? true,
      actions: camp.active === false ? [stoppedAdvice(st)] : actions(st, m, allMetrics),
      warnings: camp.active === false ? [] : earlyWarnings(history, end),
    };
  });
  return { all, allMetrics, rows };
}

export type Row = ReturnType<typeof analyse>["rows"][number];

const RANK: Record<Status, number> = { critical: 0, high: 1, watch: 2, good: 3, waiting: 4 };
export const byUrgency = <T extends { status: Status }>(rows: T[]) => [...rows].sort((a, b) => RANK[a.status] - RANK[b.status]);

// Bản tin 8h sáng (bước 3 sẽ gửi qua Zalo).
export function morningReport(days: Day[], camps: { id: string; name: string; active?: boolean }[], end: string, bizDays = Infinity): string {
  const y = sum(days.filter((d) => d.date === end));
  const { allMetrics, rows } = analyse(days, camps, 14, end, bizDays);
  const top = byUrgency(rows)
    .filter((r) => r.active)
    .filter((r) => r.status === "critical" || r.status === "high" || r.status === "good")
    .slice(0, 3);
  return [
    `📊 BÁO CÁO ADS ngày ${end.split("-").reverse().join("/")}`,
    `Chi tiêu: ${money(y.spend)} · Tin nhắn: ${y.messages} · PTTB chốt: ${y.pttb}`,
    `CP/PTTB 14 ngày: ${money(allMetrics.cpPttb)} (mục tiêu ${money(TARGET)})`,
    "",
    "Việc nên làm:",
    ...top.map((r, i) => `${i + 1}. ${r.name} (${money(r.metrics.cpPttb)}) - ${r.verdict.title}: ${r.actions[0]}`),
  ].join("\n");
}
