/**
 * Định dạng tiền tệ và số liệu thống nhất cho toàn bộ hệ thống
 */

export function formatMoney(num) {
  if (num == null || isNaN(num)) return '0';
  return Math.round(Number(num)).toLocaleString('vi-VN');
}

export function formatVND(num) {
  return `${formatMoney(num)} đ`;
}

export function formatPercent(num, decimals = 1) {
  if (num == null || isNaN(num)) return '0%';
  return `${Number(num).toFixed(decimals)}%`;
}

export function formatHours(hours) {
  if (hours == null || isNaN(hours)) return '0h';
  return `${Number(hours).toFixed(1)}h`;
}
