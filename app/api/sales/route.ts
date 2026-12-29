import { join } from "node:path";
import { saleNames, setSaleName } from "../../../lib/store";

export const dynamic = "force-dynamic";

const FILE = join(process.cwd(), "data", "sale-names.json");

export function GET() {
  return Response.json(saleNames(FILE));
}

async function change(req: Request, keep: boolean) {
  const json = req.headers.get("content-type")?.startsWith("application/json");
  const data = json ? await req.json().catch(() => null) : null;
  return setSaleName(FILE, data?.name, keep) ? Response.json({}) : Response.json({ error: "Thiếu tên" }, { status: 400 });
}

export const POST = (req: Request) => change(req, true);
export const DELETE = (req: Request) => change(req, false);
