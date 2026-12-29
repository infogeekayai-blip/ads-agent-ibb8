// Kéo số theo ngày, theo chiến dịch từ Meta Marketing API (chỉ đọc).
import type { Day } from "./data.ts";

export type MetaData = { days: Day[]; active: string[]; since: string; syncedAt: string };
type Get = (url: string, init: RequestInit) => Promise<Response>;
type Action = { action_type: string; value: string };

const MESSAGE = "onsite_conversion.messaging_conversation_started_7d";
const pick = (list: Action[] | undefined, type: string) => Number(list?.find((a) => a.action_type === type)?.value ?? 0);

type Auth = { token: string; account: string; version: string; get?: Get };

async function read(url: string, { token, get = fetch }: Auth) {
  const res = await get(url, { headers: { authorization: `Bearer ${token}` }, cache: "no-store" });
  const json = await res.json();
  if (!res.ok || json.error) throw new Error(`Meta: ${json.error?.message ?? res.status}`);
  return json;
}

const accountUrl = (o: Auth) => `https://graph.facebook.com/${o.version}/act_${o.account.replace(/^act_/, "")}`;

// Kiểm tra token đọc được tài khoản và đúng loại tiền
export async function checkAccount(opts: Auth) {
  const info = await read(`${accountUrl(opts)}?fields=currency`, opts);
  if (info.currency !== "USD") throw new Error(`Tài khoản dùng tiền ${info.currency}, app đang tính theo USD`);
}

export async function fetchMeta(opts: { token: string; account: string; version: string; since: string; until: string; get?: Get }): Promise<MetaData> {
  const base = accountUrl(opts);
  const call = (url: string) => read(url, opts);
  async function pages(url: string) {
    const out: any[] = [];
    for (let next: string | undefined = url; next; ) {
      const json: any = await call(next);
      out.push(...json.data);
      next = json.paging?.next;
    }
    return out;
  }

  await checkAccount(opts);

  const insights = new URLSearchParams({
    level: "campaign",
    time_increment: "1",
    limit: "500",
    time_range: JSON.stringify({ since: opts.since, until: opts.until }),
    fields: "campaign_name,spend,impressions,frequency,inline_link_clicks,actions,video_thruplay_watched_actions",
  });
  const rows = await pages(`${base}/insights?${insights}`);
  const campaigns = await pages(`${base}/campaigns?fields=name,effective_status&limit=500`);

  return {
    days: rows.map((r) => ({
      campaign: r.campaign_name,
      camp: "",
      date: r.date_start,
      spend: Number(r.spend ?? 0),
      messages: pick(r.actions, MESSAGE),
      phones: 0, // lấy từ sổ lead
      pttb: 0,
      impressions: Number(r.impressions ?? 0),
      clicks: Number(r.inline_link_clicks ?? 0),
      video3s: pick(r.actions, "video_view"),
      thruplay: Number(r.video_thruplay_watched_actions?.[0]?.value ?? 0),
      frequency: Number(r.frequency ?? 0),
    })),
    active: campaigns.filter((c) => c.effective_status === "ACTIVE").map((c) => c.name),
    since: opts.since,
    syncedAt: new Date().toISOString(),
  };
}
