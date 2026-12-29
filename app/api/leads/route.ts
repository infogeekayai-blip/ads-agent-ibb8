import { join } from "node:path";
import { add, list, remove, setResult } from "../../../lib/store";

export const dynamic = "force-dynamic";

const FILE = join(process.cwd(), "data", "leads.json");
const today = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD theo giờ máy

// Chỉ nhận JSON để trang web lạ không gửi lệnh ghi vào được bằng form
async function body(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) return null;
  return req.json().catch(() => null);
}
const bad = () => Response.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });

export function GET() {
  return Response.json(list(FILE));
}

export async function POST(req: Request) {
  const data = await body(req);
  if (!data) return bad();
  const many = Array.isArray(data.leads);
  const added = add(FILE, many ? data.leads : [data], many);
  return many || added ? Response.json({ added }) : bad();
}

export async function PATCH(req: Request) {
  const data = await body(req);
  if (typeof data?.id !== "string" || typeof data.result !== "string") return bad();
  return setResult(FILE, data.id, data.result, today()) ? Response.json({}) : bad();
}

export async function DELETE(req: Request) {
  const data = await body(req);
  if (typeof data?.id !== "string") return bad();
  remove(FILE, data.id);
  return Response.json({});
}
