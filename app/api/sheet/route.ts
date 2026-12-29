import { rmSync } from "node:fs";
import { SHEET_CONFIG, parseSheetConfig, syncSheet, type SheetConfig } from "../../../lib/sheet";
import { readJson, writeJson } from "../../../lib/store";

export const dynamic = "force-dynamic";

const isJson = (req: Request) => req.headers.get("content-type")?.startsWith("application/json");
const fail = (error: string, status = 400) => Response.json({ error }, { status });
const saved = () => readJson<SheetConfig | null>(SHEET_CONFIG, null);

// Không trả link script và mã bí mật về trình duyệt
export function GET() {
  return Response.json({ configured: Boolean(saved()), sheet: saved()?.sheet ?? "" });
}

export async function POST(req: Request) {
  if (!isJson(req)) return fail("Yêu cầu không hợp lệ");
  const config = parseSheetConfig(await req.json().catch(() => null), saved());
  if (typeof config === "string") return fail(config);
  try {
    const rows = await syncSheet(config); // chỉ lưu cấu hình khi đọc được sheet
    writeJson(SHEET_CONFIG, config);
    return Response.json({ rows });
  } catch (e) {
    return fail(`Google Sheet: ${(e as Error).message}`, 502);
  }
}

export function DELETE(req: Request) {
  if (!isJson(req)) return fail("Yêu cầu không hợp lệ");
  rmSync(SHEET_CONFIG, { force: true }); // số đã đồng bộ vẫn giữ
  return Response.json({});
}
