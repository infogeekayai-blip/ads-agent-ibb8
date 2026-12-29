// Dán vào script.google.com (dự án mới), đổi KEY, rồi Triển khai > Ứng dụng web.
// Chỉ trả về số lead và PTTB theo ngày của từng tab tỉnh. Không sửa gì trên sheet.
const KEY = "DOI-MA-NAY";

function doPost(e) {
  const out = (body) => ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
  try {
    const req = JSON.parse(e.postData.contents);
    if (KEY === "DOI-MA-NAY" || req.key !== KEY) return out({ error: "Sai mã bí mật, hoặc chưa đổi KEY trong script" });
    return out({ days: readDays(SpreadsheetApp.openById(req.sheet)) });
  } catch (err) {
    return out({ error: String(err.message || err) });
  }
}

function readDays(book) {
  const zone = book.getSpreadsheetTimeZone();
  const days = {};
  book.getSheets().forEach((tab) => {
    let cols = null;
    tab.getDataRange().getValues().forEach((row) => {
      if (!cols) {
        const head = row.map((v) => String(v).trim().toUpperCase().normalize("NFC"));
        const at = ["TÊN CAMP", "NGÀY", "TỔNG SỐ ĐIỆN THOẠI", "TỔNG PTTB"].map((n) => head.indexOf(n));
        if (at.every((i) => i >= 0)) cols = at;
        return;
      }
      const date = row[cols[1]];
      const phones = Number(row[cols[2]]) || 0;
      const pttb = Number(row[cols[3]]) || 0;
      if (!(date instanceof Date) || !(phones || pttb)) return;
      const region = tab.getName().trim();
      const day = Utilities.formatDate(date, zone, "yyyy-MM-dd");
      const d = (days[region + day] = days[region + day] || { region: region, date: day, phones: 0, pttb: 0 });
      d.phones += phones;
      d.pttb += pttb;
    });
  });
  return Object.keys(days).map((k) => days[k]);
}
