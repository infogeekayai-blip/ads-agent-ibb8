// Lưu sổ lead vào một file trên máy chạy app. Sau này thay bằng Supabase.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Lead } from "./sales.ts";

export type Saved = Lead & { id: string };

const text = (v: unknown, max = 100) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

export function clean(input: unknown): Lead | null {
  const x = (input ?? {}) as Record<string, unknown>;
  const date = text(x.date);
  const campaign = text(x.campaign);
  if (!isDate(date) || !campaign) return null;
  const closed = text(x.closed);
  return {
    date,
    campaign,
    ad: text(x.ad),
    ward: text(x.ward),
    sale: text(x.sale),
    name: text(x.name),
    phone: text(x.phone, 20).replace(/[\s.]/g, ""),
    minutes: typeof x.minutes === "number" && x.minutes >= 0 ? x.minutes : null,
    result: text(x.result),
    closed: isDate(closed) ? closed : "",
  };
}

export function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw e; // file hỏng: báo lỗi, không ghi đè mất dữ liệu
  }
}

export const list = (file: string) => readJson<Saved[]>(file, []);

export function writeJson(file: string, value: unknown) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 1));
  renameSync(`${file}.tmp`, file);
}

const fingerprint = (l: Lead) => JSON.stringify([l.date, l.campaign, l.ad, l.ward, l.sale, l.name, l.phone, l.minutes]);

// Thêm lead. Khi nhập file (skipExisting) thì không nhân đôi những dòng đã có.
export function add(file: string, inputs: unknown[], skipExisting = false): number {
  const leads = list(file);
  const have = new Map<string, number>();
  for (const l of leads) have.set(fingerprint(l), (have.get(fingerprint(l)) ?? 0) + 1);
  let added = 0;
  for (const input of inputs) {
    const lead = clean(input);
    if (!lead) continue;
    const left = have.get(fingerprint(lead)) ?? 0;
    if (skipExisting && left > 0) {
      have.set(fingerprint(lead), left - 1);
      continue;
    }
    leads.push({ ...lead, id: crypto.randomUUID() });
    added++;
  }
  if (added) writeJson(file, leads);
  return added;
}

export function setResult(file: string, id: string, result: string, today: string): boolean {
  const leads = list(file);
  const lead = leads.find((l) => l.id === id);
  if (!lead) return false;
  lead.result = text(result);
  lead.closed = lead.result === "PTTB" ? today : "";
  writeJson(file, leads);
  return true;
}

export function remove(file: string, id: string) {
  writeJson(file, list(file).filter((l) => l.id !== id));
}

// Danh sách tên sale dùng chung cho ô chọn
export function saleNames(file: string): string[] {
  return list(file) as unknown as string[];
}

export function setSaleName(file: string, name: unknown, keep: boolean): boolean {
  const n = text(name, 40);
  if (!n) return false;
  const others = saleNames(file).filter((x) => x.toLowerCase() !== n.toLowerCase());
  writeJson(file, (keep ? [...others, n].sort((a, b) => a.localeCompare(b, "vi")) : others) as unknown);
  return true;
}
