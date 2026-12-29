// Kéo số lead/PTTB từ Google Sheet qua Apps Script (tools/sheet-sync.gs). Sheet vẫn ở chế độ riêng tư.
import { join } from "node:path";
import type { History } from "./dataset.ts";
import { readJson, writeJson } from "./store.ts";

export type SheetConfig = { script: string; key: string; sheet: string };

export const SHEET_CONFIG = join(process.cwd(), "data", "sheet-config.json");
const HISTORY = join(process.cwd(), "data", "history.json");

export function parseSheetConfig(input: unknown, saved: SheetConfig | null): SheetConfig | string {
  const x = (input ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  // để trống script và mã nghĩa là giữ như cũ, ví dụ khi chỉ đổi sheet tháng mới
  const script = text(x.script) || saved?.script || "";
  const key = text(x.key) || saved?.key || "";
  const link = text(x.sheet);
  const sheet = link.match(/\/spreadsheets\/d\/([\w-]{20,})/)?.[1] ?? (/^[\w-]{20,}$/.test(link) ? link : "");
  if (!/^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(script)) return "Link ứng dụng web phải có dạng https://script.google.com/macros/s/…/exec";
  if (key.length < 12) return "Mã bí mật cần ít nhất 12 ký tự";
  if (!sheet) return "Link Google Sheet không đúng";
  return { script, key, sheet };
}

export async function fetchSheet(config: SheetConfig, get: typeof fetch = fetch): Promise<History[]> {
  const res = await get(config.script, { method: "POST", body: JSON.stringify({ key: config.key, sheet: config.sheet }), cache: "no-store" });
  const json = await res.json().catch(() => null);
  if (!json) throw new Error("Không đọc được trả lời. Kiểm tra lại quyền truy cập khi triển khai script.");
  if (json.error) throw new Error(json.error);
  const rows: History[] = (json.days ?? []).filter((d: History) => typeof d.region === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && d.phones >= 0 && d.pttb >= 0);
  if (!rows.length) throw new Error("Sheet không có dòng lead nào. Kiểm tra tên cột ở các tab tỉnh.");
  return rows;
}

// Sheet đổi theo tháng: chỉ thay các tháng có trong lần kéo này, giữ nguyên tháng cũ
export function mergeMonths(old: History[], fresh: History[]): History[] {
  const months = new Set(fresh.map((d) => d.date.slice(0, 7)));
  return [...old.filter((d) => !months.has(d.date.slice(0, 7))), ...fresh];
}

export async function syncSheet(config: SheetConfig): Promise<number> {
  const fresh = await fetchSheet(config);
  writeJson(HISTORY, mergeMonths(readJson<History[]>(HISTORY, []), fresh));
  return fresh.length;
}
