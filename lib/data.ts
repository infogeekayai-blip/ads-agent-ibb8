// DỮ LIỆU MẪU. Tổng tháng theo sheet tháng 12; chỉ Lâm Đồng có số theo ngày thật.
// Hiển thị, click, video, tần suất là số mô phỏng. Bước 2 sẽ thay file này bằng Meta API + Google Sheet.

export type Day = {
  campaign: string; // tên chiến dịch trên Meta, ví dụ 07/12_LAMDONG
  camp: string; // mã tỉnh, được gán từ tên chiến dịch (lib/regions.ts)
  date: string; // YYYY-MM-DD
  spend: number; // USD
  messages: number;
  phones: number;
  pttb: number; // ghi theo ngày chốt đơn
  impressions: number;
  clicks: number; // click vào liên kết
  video3s: number; // xem video từ 3 giây
  thruplay: number; // xem 15 giây hoặc hết video
  frequency: number;
};

export const LAST_DATE = "2026-12-15";

// Hồ sơ quảng cáo mô phỏng của từng camp: CPM ($), CTR, tỷ lệ giữ chân video
const PROFILE: Record<string, { cpm: number; ctr: number; hook: number; hold: number; freq: number }> = {
  PHANTHIET: { cpm: 1.15, ctr: 0.024, hook: 0.31, hold: 0.09, freq: 1.6 },
  CANTHO: { cpm: 1.55, ctr: 0.017, hook: 0.22, hold: 0.06, freq: 1.9 },
  TAYNINH: { cpm: 2.1, ctr: 0.012, hook: 0.18, hold: 0.05, freq: 2.4 },
  LAMDONG: { cpm: 1.2, ctr: 0.023, hook: 0.29, hold: 0.1, freq: 1.3 },
  DONGTHAP: { cpm: 1.45, ctr: 0.018, hook: 0.24, hold: 0.07, freq: 1.2 },
  QUANGNAM: { cpm: 1.6, ctr: 0.018, hook: 0.23, hold: 0.06, freq: 2.2 },
  DAKLAK: { cpm: 1.1, ctr: 0.026, hook: 0.33, hold: 0.11, freq: 1.1 },
};

const iso = (d: number) => `2026-12-${String(d).padStart(2, "0")}`;

// Chia một tổng thành các ngày theo trọng số, giữ đúng tổng (số nguyên).
function split(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  let used = 0;
  return weights.map((w) => {
    acc += w;
    const next = Math.round((total * acc) / sum);
    const v = next - used;
    used = next;
    return v;
  });
}

function simulate(camp: string, first: number, spend: number[], messages: number[], phones: number[], pttb: number[]): Day[] {
  const p = PROFILE[camp];
  return spend.map((s, i) => {
    const wave = 1 + 0.15 * Math.sin(i * 1.7 + camp.length);
    const impressions = Math.round((s / (p.cpm * wave)) * 1000);
    return {
      campaign: `${String(first).padStart(2, "0")}/12_${camp}`,
      camp,
      date: iso(first + i),
      spend: s,
      messages: messages[i],
      phones: phones[i],
      pttb: pttb[i],
      impressions,
      clicks: Math.round(impressions * p.ctr * (2 - wave)),
      video3s: Math.round(impressions * p.hook * (2 - wave)),
      thruplay: Math.round(impressions * p.hold * (2 - wave)),
      frequency: Number((p.freq + i * 0.06).toFixed(2)),
    };
  });
}

function fromTotals(camp: string, first: number, spend: number, messages: number, phones: number, pttb: number, last = 15): Day[] {
  const n = last - first + 1;
  const w = Array.from({ length: n }, (_, i) => 10 + ((i * 7 + camp.length * 3) % 6));
  const rot = (k: number) => w.map((_, i) => w[(i + k) % n]);
  return simulate(
    camp,
    first,
    split(Math.round(spend * 100), w).map((c) => c / 100),
    split(messages, rot(1)),
    split(phones, rot(2)),
    split(pttb, rot(3)),
  );
}

export const DAYS: Day[] = [
  // Đã dừng: tổng theo sheet, ngày chạy là mô phỏng
  ...fromTotals("QUANGNAM", 1, 80.96, 44, 14, 7, 8),
  ...fromTotals("PHANTHIET", 1, 92.8, 65, 23, 8),
  ...fromTotals("CANTHO", 1, 74.21, 40, 10, 7),
  ...fromTotals("TAYNINH", 1, 91.5, 27, 22, 13),
  ...simulate(
    "LAMDONG",
    7,
    [3.96, 6.3, 5.19, 4.87, 5.05, 3.27, 5.99, 3.09, 6.48],
    [3, 4, 3, 1, 5, 4, 4, 4, 5],
    [1, 1, 2, 0, 2, 0, 0, 1, 4],
    [0, 1, 1, 0, 2, 1, 0, 1, 3],
  ),
  ...fromTotals("DONGTHAP", 10, 18.36, 9, 4, 2),
  ...fromTotals("DAKLAK", 13, 8.48, 8, 3, 0),
];
