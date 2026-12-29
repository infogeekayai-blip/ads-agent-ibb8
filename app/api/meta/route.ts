import { rmSync } from "node:fs";
import { checkAccount } from "../../../lib/meta";
import { CONFIG_FILE, DATA_FILE, VERSION, metaConfig, parseConfig } from "../../../lib/meta-config";
import { writeJson } from "../../../lib/store";

export const dynamic = "force-dynamic";

const isJson = (req: Request) => req.headers.get("content-type")?.startsWith("application/json");
const fail = (error: string, status = 400) => Response.json({ error }, { status });

export function GET() {
  const config = metaConfig();
  return Response.json({ configured: Boolean(config), account: config ? `…${config.account.slice(-4)}` : "" });
}

export async function POST(req: Request) {
  if (!isJson(req)) return fail("Yêu cầu không hợp lệ");
  const config = parseConfig(await req.json().catch(() => null));
  if (typeof config === "string") return fail(config);
  try {
    // chỉ lưu khi Meta chấp nhận token này cho tài khoản này
    await checkAccount({ ...config, version: VERSION() });
  } catch (e) {
    return fail((e as Error).message, 502);
  }
  if (metaConfig()?.account !== config.account) rmSync(DATA_FILE, { force: true }); // bỏ số của tài khoản cũ
  writeJson(CONFIG_FILE, config);
  return Response.json({});
}

export function DELETE(req: Request) {
  if (!isJson(req)) return fail("Yêu cầu không hợp lệ");
  rmSync(CONFIG_FILE, { force: true });
  rmSync(DATA_FILE, { force: true });
  return Response.json({});
}
