import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COLUMNS, lostReasons, readLeads, summary, toCsv } from "./sales.ts";
import { add, list, remove, saleNames, setResult, setSaleName } from "./store.ts";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const csv = [
  COLUMNS.join(","),
  '15/12/2026,07/12_LAMDONG,V1,"Phường 1, Đà Lạt",Vân,3,PTTB',
  "15/12/2026,07/12_LAMDONG,V1,P2,Vân,40,Chê giá",
  "15/12/2026,07/12_LAMDONG,V2,P2,Vân,,",
  "sai ngày,07/12_LAMDONG,V2,P2,Vân,1,PTTB",
].join("\r\n");

test("đọc CSV, bỏ dòng sai, không tính lead đang xử lý vào tỷ lệ chốt", () => {
  const { leads, skipped, error } = readLeads("﻿" + csv);
  assert.equal(error, undefined);
  assert.deepEqual([leads.length, skipped], [3, 1]);
  assert.equal(leads[0].ward, "Phường 1, Đà Lạt");
  assert.equal(leads[2].minutes, null);
  assert.deepEqual(summary(leads), { total: 3, done: 2, won: 1, rate: 0.5 });
  assert.equal(lostReasons(leads)[0].reason, "Chê giá");
});

test("báo thiếu cột", () => {
  assert.match(readLeads("a,b\n1,2").error!, /Thiếu cột/);
});

test("file mẫu đọc được", () => {
  const { leads, error } = readLeads(readFileSync(new URL("../public/mau-so-lead.csv", import.meta.url), "utf8"));
  assert.equal(error, undefined);
  assert.equal(leads.length, 3);
});

test("lưu, cập nhật kết quả, nhập lại không nhân đôi", () => {
  const dir = mkdtempSync(join(tmpdir(), "leads-"));
  const file = join(dir, "leads.json");
  const lead = { date: "2026-12-15", campaign: "07/12_LAMDONG", name: "Anh A", phone: "0905 123 456", minutes: 3 };
  assert.equal(add(file, [lead]), 1);
  assert.equal(add(file, [{ date: "sai", campaign: "x" }]), 0);
  assert.equal(add(file, readLeads(toCsv(list(file))).leads, true), 0);
  const [saved] = list(file);
  assert.equal(saved.phone, "0905123456");
  assert.match(toCsv([saved]), /0905 123 456/);
  assert.equal(setResult(file, saved.id, "PTTB", "2027-01-02"), true);
  assert.equal(list(file)[0].closed, "2027-01-02");
  remove(file, saved.id);
  assert.deepEqual(list(file), []);
  rmSync(dir, { recursive: true });
});

test("thêm và xóa tên sale, không trùng", () => {
  const dir = mkdtempSync(join(tmpdir(), "sales-"));
  const file = join(dir, "names.json");
  setSaleName(file, "Vân", true);
  setSaleName(file, "vân", true);
  setSaleName(file, "An", true);
  assert.deepEqual(saleNames(file), ["An", "vân"]);
  setSaleName(file, "An", false);
  assert.deepEqual(saleNames(file), ["vân"]);
  rmSync(dir, { recursive: true });
});
