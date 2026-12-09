import * as XLSX from 'xlsx';

/**
 * Tiện ích xuất dữ liệu ra file Excel (.xlsx) chuẩn Microsoft Excel.
 * - Giữ nguyên kiểu số (Number) để kế toán dễ dàng tính tổng SUM(), lọc và định dạng.
 * - Tự động căn chỉnh độ rộng các cột (auto-fit columns).
 * - Hỗ trợ đầy đủ tiếng Việt có dấu Unicode.
 */
export function exportToExcel(
  filename: string,
  headers: (string | number)[],
  rows: unknown[][],
  sheetName = 'Du_Lieu',
): void {
  const safeName = String(filename || 'export').replace(/\.(csv|xlsx)$/i, '');
  const sheetTitle = String(sheetName || 'Du_Lieu').slice(0, 31);

  const aoa = [headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Tự động căn độ rộng cột theo nội dung
  const colWidths = headers.map((h, colIdx) => {
    let maxLen = String(h ?? '').length;
    for (let r = 0; r < rows.length; r++) {
      const val = rows[r]?.[colIdx];
      if (val != null) {
        const len = String(val).length;
        if (len > maxLen) maxLen = len;
      }
    }
    return { wch: Math.min(Math.max(maxLen + 3, 10), 45) };
  });
  ws['!cols'] = colWidths;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetTitle);
  XLSX.writeFile(wb, `${safeName}.xlsx`);
}

/**
 * Tương thích ngược: chuyển hướng mọi lời gọi exportToCsv sang xuất file Excel (.xlsx).
 */
export function exportToCsv(dataArray: Record<string, unknown>[], filename: string): void;
export function exportToCsv(filename: string, headers: (string | number)[], rows: unknown[][]): void;
export function exportToCsv(
  arg1: Record<string, unknown>[] | string,
  arg2: string | (string | number)[],
  arg3?: unknown[][],
): void {
  // Trường hợp gọi dạng object array: exportToCsv(dataArray, filename)
  if (Array.isArray(arg1) && typeof arg2 === 'string') {
    const dataArr = arg1;
    if (dataArr.length === 0) return;
    const headers = Object.keys(dataArr[0]);
    const rows = dataArr.map((obj) => headers.map((k) => obj[k]));
    return exportToExcel(arg2, headers, rows);
  }
  return exportToExcel(arg1 as string, arg2 as (string | number)[], arg3 ?? []);
}
