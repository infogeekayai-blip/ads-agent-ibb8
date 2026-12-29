import { join } from "node:path";
import { fetchMeta, type MetaData } from "../../../lib/meta";
import { DATA_FILE as FILE, VERSION, metaConfig } from "../../../lib/meta-config";
import { readJson, writeJson } from "../../../lib/store";
import { SHEET_CONFIG, syncSheet, type SheetConfig } from "../../../lib/sheet";

export const dynamic = "force-dynamic";

const day = (offset = 0) => new Date(Date.now() - offset * 864e5).toLocaleDateString("sv-SE");
const configured = () => Boolean(metaConfig());

export function GET() {
  const history = readJson(join(process.cwd(), "data", "history.json"), []);
  return Response.json({ configured: configured(), data: readJson<MetaData | null>(FILE, null), history });
}

export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "Yêu cầu không hợp lệ" }, { status: 400 });
  // Google Sheet đi trước; lỗi của sheet không được chặn việc kéo số Meta
  let sheetError = "";
  const sheet = readJson<SheetConfig | null>(SHEET_CONFIG, null);
  if (sheet) await syncSheet(sheet).catch((e: Error) => (sheetError = `Google Sheet: ${e.message}`));
  const done = (data: MetaData) => (sheetError ? Response.json({ error: `${sheetError} (số Meta vẫn được cập nhật)` }, { status: 502 }) : Response.json({ configured: true, data }));

  const config = metaConfig();
  if (!config) return Response.json({ error: "Chưa cấu hình Meta. Vào Cài đặt để dán token." }, { status: 400 });
  const cached = readJson<MetaData | null>(FILE, null);
  // tránh bấm liên tục làm Meta giới hạn tài khoản
  if (cached && Date.now() - Date.parse(cached.syncedAt) < 60_000) return done(cached);
  try {
    const data = await fetchMeta({
      ...config,
      version: VERSION(),
      since: day(59),
      until: day(),
    });
    writeJson(FILE, data);
    return done(data);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
