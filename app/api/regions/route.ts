import { join } from "node:path";
import { DEFAULT_CONFIG, applyChange, type Config } from "../../../lib/dataset";
import { readJson, writeJson } from "../../../lib/store";

export const dynamic = "force-dynamic";

const FILE = join(process.cwd(), "data", "regions.json");

export function GET() {
  return Response.json(readJson<Config>(FILE, DEFAULT_CONFIG));
}

export async function POST(req: Request) {
  const json = req.headers.get("content-type")?.startsWith("application/json");
  const change = json ? await req.json().catch(() => null) : null;
  if (!["approve", "ignore", "restore"].includes(change?.action) || typeof change.id !== "string" || !change.id)
    return Response.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  const next = applyChange(readJson<Config>(FILE, DEFAULT_CONFIG), change);
  writeJson(FILE, next);
  return Response.json(next);
}
