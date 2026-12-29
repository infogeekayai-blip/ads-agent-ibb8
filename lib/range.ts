// Khoảng ngày cho bộ lọc. "end" là ngày mới nhất có số liệu.
export type Range = { from: string; to: string };

const shift = (date: string, days: number) => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10);
export const length = ({ from, to }: Range) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;

export const PRESETS = [
  { v: "today", label: "Hôm nay" },
  { v: "yesterday", label: "Hôm qua" },
  { v: "7", label: "7 ngày" },
  { v: "14", label: "14 ngày" },
  { v: "30", label: "30 ngày" },
  { v: "month", label: "Tháng này" },
  { v: "last-month", label: "Tháng trước" },
];

export function preset(key: string, end: string): Range {
  if (key === "today") return { from: end, to: end };
  if (key === "yesterday") return { from: shift(end, -1), to: shift(end, -1) };
  const first = `${end.slice(0, 7)}-01`;
  if (key === "month") return { from: first, to: end };
  if (key === "last-month") {
    const to = shift(first, -1);
    return { from: `${to.slice(0, 7)}-01`, to };
  }
  return { from: shift(end, 1 - Number(key)), to: end };
}
