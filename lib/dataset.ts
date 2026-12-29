// Ghép số từ Meta với sổ lead, và quản lý tỉnh mới chờ duyệt.
import type { Day } from "./data.ts";
import type { Lead } from "./sales.ts";
import { keyOf, matchRegion, type Aliases } from "./regions.ts";

// Số lead/PTTB theo ngày nạp từ Google Sheet cũ (tools/import_sheet.py)
export type History = { region: string; date: string; phones: number; pttb: number };

export function mergeLeads(days: Day[], leads: Lead[], since: string, aliases: Aliases = {}, history: History[] = []): Day[] {
  const out = days.map((d) => ({ ...d, phones: 0, pttb: 0 }));
  const index = new Map<string, Day>();
  for (const d of out) index.set(`${matchRegion(d.campaign, aliases).id}|${d.date}`, d);
  const row = (campaign: string, date: string) => {
    const key = `${matchRegion(campaign, aliases).id}|${date}`;
    let d = index.get(key);
    if (!d) {
      d = { campaign, camp: "", date, spend: 0, messages: 0, phones: 0, pttb: 0, impressions: 0, clicks: 0, video3s: 0, thruplay: 0, frequency: 0 };
      index.set(key, d);
      out.push(d);
    }
    return d;
  };
  // Mỗi tỉnh: đến hết ngày cuối có trong sheet thì tin sheet, sau đó mới đếm sổ lead (tránh tính hai lần)
  const cutoff = new Map<string, string>();
  for (const h of history) {
    const id = matchRegion(h.region, aliases).id;
    if (h.date > (cutoff.get(id) ?? "")) cutoff.set(id, h.date);
    if (h.date < since) continue;
    const d = row(h.region, h.date);
    d.phones += h.phones;
    d.pttb += h.pttb;
  }
  const fresh = (campaign: string, date: string) => date >= since && date > (cutoff.get(matchRegion(campaign, aliases).id) ?? "");
  for (const l of leads) {
    if (fresh(l.campaign, l.date)) row(l.campaign, l.date).phones++;
    const closed = l.closed || l.date; // PTTB tính theo ngày chốt
    if (l.result.trim().toLowerCase() === "pttb" && fresh(l.campaign, closed)) row(l.campaign, closed).pttb++;
  }
  return out;
}

export type Config = { aliases: Aliases; approved: string[]; ignored: string[] };

export const DEFAULT_CONFIG: Config = {
  aliases: {},
  approved: ["PHANTHIET", "CANTHO", "TAYNINH", "LAMDONG", "DONGTHAP", "DAKLAK", "QUANGNAM"],
  ignored: [],
};

export type Change = { action: "approve" | "ignore" | "restore"; id: string; name?: string };

export function applyChange(config: Config, { action, id, name }: Change): Config {
  const without = (list: string[], x: string) => list.filter((v) => v !== x);
  if (action === "ignore") return { ...config, approved: without(config.approved, id), ignored: [...without(config.ignored, id), id] };
  if (action === "restore") return { ...config, ignored: without(config.ignored, id) };
  const label = name?.trim();
  // Đặt tên khác thì nhớ từ khóa này để lần sau tự nhận đúng
  const renamed = label && keyOf(label) !== id;
  const finalId = renamed ? keyOf(label) : id;
  return {
    aliases: renamed ? { ...config.aliases, [id]: label } : config.aliases,
    approved: [...without(config.approved, finalId), finalId],
    ignored: without(config.ignored, finalId),
  };
}
