// Token và tài khoản Meta lưu trên máy chạy app. Token không bao giờ được gửi ngược về trình duyệt.
import { join } from "node:path";
import { readJson } from "./store.ts";

export type MetaConfig = { token: string; account: string };

export const CONFIG_FILE = join(process.cwd(), "data", "meta-config.json");
export const DATA_FILE = join(process.cwd(), "data", "meta.json");
export const VERSION = () => process.env.META_API_VERSION || "v27.0";

export function parseConfig(input: unknown): MetaConfig | string {
  const x = (input ?? {}) as Record<string, unknown>;
  const token = typeof x.token === "string" ? x.token.trim() : "";
  const account = typeof x.account === "string" ? x.account.trim().replace(/^act_/, "") : "";
  if (!/^[A-Za-z0-9_-]{20,1000}$/.test(token)) return "Token không đúng dạng. Hãy chép lại toàn bộ chuỗi.";
  if (!/^\d{5,25}$/.test(account)) return "ID tài khoản quảng cáo chỉ gồm chữ số.";
  return { token, account };
}

export function metaConfig(): MetaConfig | null {
  const saved = readJson<MetaConfig | null>(CONFIG_FILE, null);
  if (saved) return saved;
  const { META_ACCESS_TOKEN: token, META_AD_ACCOUNT_ID: account } = process.env;
  return token && account ? { token, account: account.replace(/^act_/, "") } : null;
}
