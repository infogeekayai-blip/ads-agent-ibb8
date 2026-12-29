// Nhận tỉnh/thành từ tên chiến dịch, ví dụ "07/12_LAMDONG" -> Lâm Đồng.
import type { Day } from "./data.ts";

// Gồm cả tên tỉnh cũ và một số thành phố vì camp được đặt theo địa bàn bán hàng
const NAMES = [
  "An Giang", "Bà Rịa Vũng Tàu", "Bạc Liêu", "Bắc Giang", "Bắc Kạn", "Bắc Ninh", "Bến Tre", "Bình Dương", "Bình Định",
  "Bình Phước", "Bình Thuận", "Cà Mau", "Cao Bằng", "Cần Thơ", "Đà Nẵng", "Đắk Lắk", "Đắk Nông", "Điện Biên", "Đồng Nai",
  "Đồng Tháp", "Gia Lai", "Hà Giang", "Hà Nam", "Hà Nội", "Hà Tĩnh", "Hải Dương", "Hải Phòng", "Hậu Giang", "Hòa Bình",
  "Hưng Yên", "Khánh Hòa", "Kiên Giang", "Kon Tum", "Lai Châu", "Lạng Sơn", "Lào Cai", "Lâm Đồng", "Long An", "Nam Định",
  "Nghệ An", "Ninh Bình", "Ninh Thuận", "Phú Thọ", "Phú Yên", "Quảng Bình", "Quảng Nam", "Quảng Ngãi", "Quảng Ninh",
  "Quảng Trị", "Sóc Trăng", "Sơn La", "Tây Ninh", "Thái Bình", "Thái Nguyên", "Thanh Hóa", "Huế", "Tiền Giang",
  "TP. Hồ Chí Minh", "Trà Vinh", "Tuyên Quang", "Vĩnh Long", "Vĩnh Phúc", "Yên Bái",
  "Phan Thiết", "Nha Trang", "Đà Lạt", "Buôn Ma Thuột", "Quy Nhơn", "Vinh", "Biên Hòa", "Vũng Tàu",
];

export const keyOf = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "D").toUpperCase().replace(/[^A-Z0-9]/g, "");

const BUILT_IN: Record<string, string> = Object.fromEntries(NAMES.map((n) => [keyOf(n), n]));
Object.assign(BUILT_IN, {
  DAKLAK: "Daklak",
  HCM: "TP. Hồ Chí Minh",
  TPHCM: "TP. Hồ Chí Minh",
  SAIGON: "TP. Hồ Chí Minh",
  BRVT: "Bà Rịa Vũng Tàu",
  THUATHIENHUE: "Huế",
});

export type Aliases = Record<string, string>; // key tự đặt -> tên hiển thị

export function matchRegion(campaign: string, aliases: Aliases = {}) {
  const dict: Aliases = { ...BUILT_IN, ...aliases };
  // Tách theo _ | - ; bỏ các đoạn là ngày tháng hoặc số
  const parts = campaign.split(/[_|\-]+/).map((p) => keyOf(p)).filter((p) => p && !/^\d+$/.test(p));
  // Ưu tiên đoạn ghép dài hơn để "DA_NANG" vẫn khớp
  for (let size = Math.min(3, parts.length); size > 0; size--) {
    for (let i = 0; i + size <= parts.length; i++) {
      const key = parts.slice(i, i + size).join("");
      if (dict[key]) return { id: keyOf(dict[key]), name: dict[key], known: true };
    }
  }
  const id = parts[0] ?? keyOf(campaign);
  return { id, name: id || campaign, known: false };
}

export const ACTIVE_DAYS = 2; // có chi tiêu trong chừng này ngày gần nhất thì coi là đang chạy

// running: tên các chiến dịch Meta báo đang bật; không có thì suy từ chi tiêu
export function campaigns(days: Day[], end: string, aliases: Aliases = {}, running?: string[]) {
  const from = new Date(Date.parse(end) - (ACTIVE_DAYS - 1) * 864e5).toISOString().slice(0, 10);
  const map = new Map<string, { campaign: string; first: string; last: string }>();
  for (const d of days) {
    if (d.spend <= 0) continue;
    const c = map.get(d.campaign) ?? { campaign: d.campaign, first: d.date, last: d.date };
    if (d.date < c.first) c.first = d.date;
    if (d.date > c.last) c.last = d.date;
    map.set(d.campaign, c);
  }
  return [...map.values()].map((c) => ({ ...c, active: running ? running.includes(c.campaign) : c.last >= from, region: matchRegion(c.campaign, aliases) }));
}

// Gộp các chiến dịch cùng tỉnh: tỉnh đang chạy nếu còn ít nhất 1 chiến dịch chạy
export function regions(days: Day[], end: string, aliases: Aliases = {}, running?: string[]) {
  const list = campaigns(days, end, aliases, running);
  const byId = new Map<string, { id: string; name: string; known: boolean; active: boolean }>();
  for (const c of list) {
    const r = byId.get(c.region.id);
    byId.set(c.region.id, { ...c.region, active: c.active || (r?.active ?? false) });
  }
  const tagged = days.map((d) => ({ ...d, camp: matchRegion(d.campaign, aliases).id }));
  return { regions: [...byId.values()], days: tagged, campaigns: list };
}
