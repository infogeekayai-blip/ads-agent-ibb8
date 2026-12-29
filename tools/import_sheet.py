"""Nạp số lead và PTTB theo ngày từ file Excel báo cáo (các tab theo tỉnh) vào data/history.json.
Dùng: python tools/import_sheet.py "đường-dẫn-file.xlsx"  (ghi đè lần nạp trước)
"""
import datetime, json, pathlib, sys
import openpyxl

def num(v):
    try:
        return float(v or 0)
    except (TypeError, ValueError):
        return 0.0

wb = openpyxl.load_workbook(sys.argv[1], data_only=True, read_only=True)
days, report = {}, []
for ws in wb.worksheets:
    cols, stated, found = None, None, [0, 0, 0.0]
    for row in ws.iter_rows(values_only=True):
        head = [str(v).strip().upper() if v is not None else "" for v in row]
        if cols is None:
            if "TÊN CAMP" in head and "TỔNG PTTB" in head:
                cols = {n: head.index(n) for n in ["TÊN CAMP", "NGÀY", "CHI TIÊU", "TỔNG SỐ ĐIỆN THOẠI", "TỔNG PTTB"]}
            continue
        if "TỔNG" in head[:3] and stated is None:
            stated = [num(row[cols["TỔNG SỐ ĐIỆN THOẠI"]]), num(row[cols["TỔNG PTTB"]])]
            continue
        date = row[cols["NGÀY"]]
        if not isinstance(date, datetime.datetime):
            continue
        phones, pttb, spend = (num(row[cols[k]]) for k in ["TỔNG SỐ ĐIỆN THOẠI", "TỔNG PTTB", "CHI TIÊU"])
        if not (phones or pttb or spend):
            continue
        key = (ws.title.strip(), date.strftime("%Y-%m-%d"))
        d = days.setdefault(key, {"region": key[0], "date": key[1], "phones": 0, "pttb": 0})
        d["phones"] += int(phones)
        d["pttb"] += int(pttb)
        found = [found[0] + int(phones), found[1] + int(pttb), found[2] + spend]
    if cols:
        report.append((ws.title, found, stated))

out = pathlib.Path(__file__).resolve().parent.parent / "data" / "history.json"
out.parent.mkdir(exist_ok=True)
out.write_text(json.dumps(list(days.values()), ensure_ascii=False, indent=1), encoding="utf-8")
for title, (p, t, s), stated in report:
    note = "" if stated is None or stated == [p, t] else f"  <-- dòng TỔNG trên sheet ghi {stated}"
    print(f"{title}: {p} lead, {t} PTTB, ${s:.2f}{note}")
print("TỔNG:", sum(r[1][0] for r in report), "lead,", sum(r[1][1] for r in report), "PTTB,", round(sum(r[1][2] for r in report), 2))
