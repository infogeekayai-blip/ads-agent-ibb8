// Sổ lead của sale: mỗi dòng là một khách để lại số.

export type Lead = {
  date: string; // ngày khách nhắn, YYYY-MM-DD
  campaign: string;
  ad: string; // mã quảng cáo
  ward: string;
  sale: string;
  minutes: number | null; // phút từ tin đầu đến khi được trả lời
  result: string; // "PTTB", lý do không chốt, hoặc trống (đang xử lý)
  name?: string; // tên khách hàng
  phone?: string;
  closed?: string; // ngày chốt, YYYY-MM-DD
};

export const COLUMNS = ["Ngày nhắn", "Chiến dịch", "Mã quảng cáo", "Phường/Xã", "Sale", "Phút phản hồi", "Kết quả"];

export const REASONS: Record<string, string> = {
  "Ngoài hạ tầng": "Loại khu vực này khỏi tệp quảng cáo, hoặc báo kỹ thuật mở thêm port",
  "Chê giá": "Đưa giá gói rẻ nhất và ưu đãi vào nội dung quảng cáo để lọc khách từ đầu",
  "Không nghe máy": "Gọi lại trong 5 phút sau khi có số, gọi lần 2 khác giờ, nhắn Zalo trước khi gọi",
  "Đang dùng nhà mạng khác": "Chuẩn bị ưu đãi chuyển mạng và so sánh rõ ràng",
  "Chỉ hỏi tham khảo": "Nội dung đang hút người tò mò: nêu rõ giá và điều kiện lắp đặt",
};

const clean = (s: string) => s.trim().toLowerCase().normalize("NFC");
const isWon = (r: string) => clean(r) === "pttb";

function parseCsv(text: string): string[][] {
  const sep = text.split("\n")[0].includes("\t") ? "\t" : ",";
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') cell += text[++i];
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) rows.at(-1)!.push(cell), (cell = "");
    else if (c === "\n") rows.at(-1)!.push(cell), rows.push([]), (cell = "");
    else if (c !== "\r") cell += c;
  }
  rows.at(-1)!.push(cell);
  return rows.filter((r) => r.some((x) => x.trim()));
}

function toIso(s: string): string | null {
  const vn = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (vn) return `${vn[3]}-${vn[2].padStart(2, "0")}-${vn[1].padStart(2, "0")}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(s.trim()) ? s.trim() : null;
}

export function readLeads(text: string): { leads: Lead[]; skipped: number; error?: string } {
  const [head, ...body] = parseCsv(text.replace(/^﻿/, ""));
  const at = COLUMNS.map((c) => head?.findIndex((h) => clean(h) === clean(c)) ?? -1);
  const missing = COLUMNS.filter((_, i) => at[i] < 0);
  if (missing.length) return { leads: [], skipped: 0, error: `Thiếu cột: ${missing.join(", ")}` };
  const extra = ["Tên khách hàng", "Số điện thoại", "Ngày chốt"].map((c) => head.findIndex((h) => clean(h) === clean(c)));
  const leads: Lead[] = [];
  for (const row of body) {
    const [date, campaign, ad, ward, sale, minutes, result] = at.map((i) => (row[i] ?? "").trim());
    const iso = toIso(date);
    if (!iso || !campaign) continue;
    const m = Number(minutes.replace(",", "."));
    leads.push({ date: iso, campaign, ad, ward, sale, minutes: minutes && m >= 0 ? m : null, result, name: (row[extra[0]] ?? "").trim().replace(/^'(?=[=+\-@])/, ""), phone: (row[extra[1]] ?? "").replace(/[\s.]/g, ""), closed: toIso(row[extra[2]] ?? "") ?? "" });
  }
  return { leads, skipped: body.length - leads.length };
}

export const MIN_SAMPLE = 10; // ít hơn số lead đã có kết quả này thì chưa kết luận

export function summary(leads: Lead[]) {
  const done = leads.filter((l) => l.result);
  const won = done.filter((l) => isWon(l.result)).length;
  return { total: leads.length, done: done.length, won, rate: done.length ? won / done.length : null };
}

export function groupBy(leads: Lead[], key: (l: Lead) => string) {
  const map = new Map<string, Lead[]>();
  for (const l of leads) {
    const k = key(l) || "(chưa ghi)";
    map.set(k, [...(map.get(k) ?? []), l]);
  }
  return [...map].map(([name, rows]) => ({ name, ...summary(rows) })).sort((a, b) => b.total - a.total);
}

export function lostReasons(leads: Lead[]) {
  const lost = leads.filter((l) => l.result && !isWon(l.result));
  const map = new Map<string, number>();
  for (const l of lost) {
    const known = Object.keys(REASONS).find((r) => clean(r) === clean(l.result)) ?? l.result;
    map.set(known, (map.get(known) ?? 0) + 1);
  }
  return [...map].map(([reason, n]) => ({ reason, n, share: n / lost.length, advice: REASONS[reason] ?? "" })).sort((a, b) => b.n - a.n);
}

export const speedBucket = (l: Lead) =>
  l.minutes === null ? "" : l.minutes <= 5 ? "Trong 5 phút" : l.minutes <= 30 ? "6 – 30 phút" : "Trên 30 phút";

export const outOfCoverage = (leads: Lead[]) =>
  groupBy(leads.filter((l) => clean(l.result) === clean("Ngoài hạ tầng")), (l) => l.ward).slice(0, 5);

// Dữ liệu minh họa, chỉ để xem màn hình trước khi có sổ lead thật
export const DEMO: Lead[] = Array.from({ length: 60 }, (_, i) => {
  const minutes = [2, 4, 12, 3, 45, 20, 5, 90][(i * 3) % 8];
  const won = minutes <= 5 ? i % 3 !== 0 : minutes <= 30 ? i % 2 === 0 : i % 5 === 0;
  return {
    date: `2026-12-${String(1 + (i % 15)).padStart(2, "0")}`,
    campaign: ["01/12_PHANTHIET", "01/12_CANTHO", "07/12_LAMDONG"][i % 3],
    ad: ["VIDEO-GIA", "ANH-QUATANG", "VIDEO-LAPDAT"][(i * 7) % 3],
    ward: ["Phường A", "Phường B", "Xã C", "Xã D"][(i * 5) % 4],
    sale: ["Sale 1", "Sale 2"][i % 2],
    minutes,
    result: won ? "PTTB" : Object.keys(REASONS)[(i * 3 + (i % 4)) % 5],
  };
});

// Có khoảng trắng để Excel không coi là số và làm mất số 0 đầu
const spaced = (p: string) => p.replace(/^(\d{4})(\d{3})(\d+)$/, "$1 $2 $3");

// Xuất ra CSV mở được bằng Excel / Google Sheet
export function toCsv(leads: Lead[]): string {
  const cell = (v: string) => {
    const safe = /^[=+\-@]/.test(v) ? `'${v}` : v; // chặn ô bị hiểu thành công thức
    return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  const rows = leads.map((l) => [l.date, l.campaign, l.ad, l.ward, l.sale, l.minutes === null ? "" : String(l.minutes), l.result, l.name ?? "", spaced(l.phone ?? ""), l.closed ?? ""]);
  return "\uFEFF" + [[...COLUMNS, "Tên khách hàng", "Số điện thoại", "Ngày chốt"], ...rows].map((r) => r.map(cell).join(",")).join("\n");
}
