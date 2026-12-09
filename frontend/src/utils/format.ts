/**
 * Định dạng tiền tệ và số liệu thống nhất cho toàn bộ hệ thống
 */

export type NumericInput = number | string | null | undefined;

export function formatMoney(num: NumericInput): string {
  if (num == null || Number.isNaN(Number(num))) return '0';
  return Math.round(Number(num)).toLocaleString('vi-VN');
}

export function formatVND(num: NumericInput): string {
  return `${formatMoney(num)} đ`;
}

export function formatPercent(num: NumericInput, decimals = 1): string {
  if (num == null || Number.isNaN(Number(num))) return '0%';
  return `${Number(num).toFixed(decimals)}%`;
}

export function formatHours(hours: NumericInput): string {
  if (hours == null || Number.isNaN(Number(hours))) return '0h';
  return `${Number(hours).toFixed(1)}h`;
}
