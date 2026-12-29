import { test } from "node:test";
import assert from "node:assert/strict";
import { DAYS as RAW, LAST_DATE } from "./data.ts";
import { matchRegion, regions } from "./regions.ts";
import { DEFAULT_CONFIG, applyChange, mergeLeads } from "./dataset.ts";
import { fetchMeta } from "./meta.ts";
import { parseConfig } from "./meta-config.ts";
import { mergeMonths, parseSheetConfig } from "./sheet.ts";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { length, preset } from "./range.ts";
import { analyse, status, sum, verdict } from "./rules.ts";

const { regions: CAMPS, days: DAYS } = regions(RAW, LAST_DATE);

const t = (spend: number, pttb: number) => ({ ...sum([]), spend, pttb });

test("tổng mẫu khớp sheet", () => {
  const all = sum(DAYS);
  assert.equal(all.spend.toFixed(2), "410.51");
  assert.deepEqual([all.messages, all.phones, all.pttb], [226, 87, 46]);
  const ld = sum(DAYS.filter((d) => d.camp === "LAMDONG"));
  assert.deepEqual([ld.spend.toFixed(2), ld.messages, ld.phones, ld.pttb], ["44.20", 33, 11, 9]);
});

test("ngưỡng đánh giá", () => {
  assert.equal(status(t(60, 10), 14), "good");
  assert.equal(status(t(80, 10), 14), "watch");
  assert.equal(status(t(81, 10), 14), "high");
  assert.equal(status(t(18, 0), 14), "critical");
  assert.equal(status(t(17, 0), 14), "waiting");
  assert.equal(status(t(50, 10), 6), "waiting");
});

test("camp mới không bị kết luận, CP/PTTB trống khi 0 thuê bao", () => {
  const daklak = analyse(DAYS, CAMPS, 14, LAST_DATE).rows.find((r) => r.id === "DAKLAK")!;
  assert.equal(daklak.status, "waiting");
  assert.equal(daklak.metrics.cpPttb, null);
});

test("ghép kỹ thuật ads với kinh doanh", () => {
  assert.equal(verdict("good", 70).title, "Nhân rộng");
  assert.equal(verdict("high", 70).title, "Sửa khâu bán hàng");
  assert.equal(verdict("high", 30).title, "Sửa quảng cáo trước");
});

test("nhận tỉnh từ tên chiến dịch", () => {
  assert.equal(matchRegion("07/12_LAMDONG").name, "Lâm Đồng");
  assert.equal(matchRegion("20/12_DANANG_video2").name, "Đà Nẵng");
  assert.equal(matchRegion("DA_NANG").name, "Đà Nẵng");
  assert.equal(matchRegion("18/12_HUE").name, "Huế");
  assert.equal(matchRegion("01/12_ABC").known, false);
  assert.equal(matchRegion("01/12_ABC", { ABC: "Hội An" }).name, "Hội An");
});

test("camp mới tự xuất hiện, camp ngừng chi tiêu là đã dừng", () => {
  const extra = { ...RAW[0], campaign: "15/12_HUE", date: LAST_DATE };
  const list = regions([...RAW, extra], LAST_DATE).regions;
  assert.equal(list.find((r) => r.id === "HUE")?.active, true);
  assert.equal(list.find((r) => r.id === "QUANGNAM")?.active, false);
});

test("đọc số Meta qua nhiều trang, chỉ gửi token trong header", async () => {
  const urls: string[] = [];
  const reply = (body: unknown) => new Response(JSON.stringify(body));
  const get = async (url: string, init: RequestInit) => {
    urls.push(url);
    assert.equal((init.headers as Record<string, string>).authorization, "Bearer SECRET");
    if (url.includes("fields=currency")) return reply({ currency: "USD" });
    if (url.includes("/campaigns")) return reply({ data: [{ name: "01/12_HUE", effective_status: "ACTIVE" }] });
    if (url.includes("page2")) return reply({ data: [{ campaign_name: "01/12_HUE", date_start: "2026-12-02", spend: "2" }] });
    const actions = [{ action_type: "onsite_conversion.messaging_conversation_started_7d", value: "3" }];
    return reply({ data: [{ campaign_name: "01/12_HUE", date_start: "2026-12-01", spend: "1.5", actions }], paging: { next: "https://x/page2" } });
  };
  const data = await fetchMeta({ token: "SECRET", account: "123", version: "v27.0", since: "2026-12-01", until: "2026-12-02", get });
  assert.deepEqual(data.days.map((d) => [d.spend, d.messages]), [[1.5, 3], [2, 0]]);
  assert.deepEqual(data.active, ["01/12_HUE"]);
  assert.ok(urls.every((u) => !u.includes("SECRET")));
});

test("ghép sổ lead: lead theo ngày nhắn, PTTB theo ngày chốt", () => {
  const meta = [{ ...RAW[0], campaign: "01/12_HUE", date: "2026-12-01" }];
  const lead = { date: "2026-12-01", campaign: "01/12_HUE", ad: "", ward: "", sale: "", minutes: 1, result: "PTTB", closed: "2026-12-05" };
  const out = mergeLeads(meta, [lead], "2026-12-01");
  assert.deepEqual(out.map((d) => [d.date, d.phones, d.pttb, d.spend > 0]), [["2026-12-01", 1, 0, true], ["2026-12-05", 0, 1, false]]);
});

test("tỉnh mới phải duyệt; đặt lại tên thì nhớ từ khóa", () => {
  const c = applyChange(DEFAULT_CONFIG, { action: "approve", id: "ABC", name: "Hội An" });
  assert.ok(c.approved.includes("HOIAN") && c.aliases.ABC === "Hội An");
  assert.ok(applyChange(c, { action: "ignore", id: "HOIAN" }).ignored.includes("HOIAN"));
});

test("chưa đủ 7 ngày có sổ lead thì không báo động", () => {
  assert.ok(analyse(DAYS, CAMPS, 14, LAST_DATE, 0).rows.every((r) => r.status === "waiting"));
});

test("chỉ nhận token và ID đúng dạng", () => {
  const token = "E".repeat(40);
  assert.deepEqual(parseConfig({ token: ` ${token} `, account: "act_1234567" }), { token, account: "1234567" });
  assert.equal(typeof parseConfig({ token, account: "12/../me" }), "string");
  assert.equal(typeof parseConfig({ token: "ngắn", account: "1234567" }), "string");
});

test("khoảng ngày theo mốc nhanh", () => {
  assert.deepEqual(preset("7", "2026-12-16"), { from: "2026-12-10", to: "2026-12-16" });
  assert.deepEqual(preset("last-month", "2027-01-05"), { from: "2026-12-01", to: "2026-12-31" });
  assert.equal(length(preset("month", "2026-12-16")), 16);
});

test("xem dưới 7 ngày thì không kết luận", () => {
  assert.ok(analyse(DAYS, CAMPS, 1, LAST_DATE).rows.every((r) => r.status === "waiting"));
});

test("số từ sheet không bị đếm lại từ sổ lead", () => {
  const history = [{ region: "LÂM ĐỒNG", date: "2026-12-10", phones: 3, pttb: 2 }];
  const lead = { campaign: "07/12_LAMDONG", ad: "", ward: "", sale: "", minutes: 1, result: "PTTB" };
  const out = mergeLeads([], [{ ...lead, date: "2026-12-10" }, { ...lead, date: "2026-12-11" }], "2026-12-01", {}, history);
  assert.deepEqual(out.map((d) => [d.date, d.phones, d.pttb]), [["2026-12-10", 3, 2], ["2026-12-11", 1, 1]]);
});

test("sheet tháng mới không xóa tháng cũ; đổi link thì giữ script và mã", () => {
  const row = (date: string, pttb: number) => ({ region: "Huế", date, phones: 1, pttb });
  assert.deepEqual(mergeMonths([row("2026-12-01", 1), row("2027-01-02", 9)], [row("2027-01-03", 2)]).map((d) => d.date), ["2026-12-01", "2027-01-03"]);
  const saved = { script: "https://script.google.com/macros/s/abc/exec", key: "k".repeat(16), sheet: "x" };
  const next = parseSheetConfig({ sheet: `https://docs.google.com/spreadsheets/d/${"A".repeat(30)}/edit#gid=1` }, saved);
  assert.deepEqual(next, { ...saved, sheet: "A".repeat(30) });
  assert.equal(typeof parseSheetConfig({ sheet: "A".repeat(30), script: "https://evil.example/exec", key: saved.key }, null), "string");
});

test("Apps Script cộng đúng lead và PTTB theo ngày", () => {
  const rows = [["Sale", "Vân"], ["TÊN CAMP", "NGÀY", "TỔNG SỐ ĐIỆN THOẠI", "TỔNG PTTB"], ["TỔNG", "", 9, 9]];
  const context = vm.createContext({ Utilities: { formatDate: (d: Date) => d.toISOString().slice(0, 10) } });
  vm.runInContext(readFileSync(new URL("../tools/sheet-sync.gs", import.meta.url), "utf8"), context);
  const date = vm.runInContext('new Date("2026-12-15")', context);
  const tab = { getName: () => "HUẾ", getDataRange: () => ({ getValues: () => [...rows, ["a", date, 2, 1], ["", date, 3, ""], ["b", date, "", ""]] }) };
  const out = (context as any).readDays({ getSpreadsheetTimeZone: () => "UTC", getSheets: () => [tab] });
  assert.deepEqual(JSON.parse(JSON.stringify(out)), [{ region: "HUẾ", date: "2026-12-15", phones: 5, pttb: 1 }]);
});
