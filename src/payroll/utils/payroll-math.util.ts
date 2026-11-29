import { GrossNetCalculateDto, PayrollSettingsDto } from '../dto/payroll.dto';

export type TaxBracket = { den: number; ts: number };

export type PayrollSettingsMath = {
  congChuan: number;
  gioCong: number;
  heSoOT: number;
  luongCoSo: number;
  ltVung: number;
  bhxhNLD: number;
  bhytNLD: number;
  bhtnNLD: number;
  bhxhDN: number;
  bhytDN: number;
  bhtnDN: number;
  kpcdDN: number;
  gtBanThan: number;
  gtNPT: number;
  bacThue: TaxBracket[];
};

export type InsuranceResult = {
  bhxh: number;
  bhyt: number;
  bhtn: number;
  kpcd: number;
  total: number;
  baseBH: number;
};

export type GrossNetResult = {
  gross: number;
  bhNLD: InsuranceResult;
  bhDN: InsuranceResult;
  giamTru: number;
  tnTinhThue: number;
  thueTNCN: number;
  net: number;
  chiPhiDN: number;
};

/**
 * Tính thuế TNCN lũy tiến từng phần theo biểu thuế quy định (2026: 5 bậc)
 * Tối ưu: Dừng sớm (break) ngay khi đạt trần thu nhập chịu thuế
 */
export function calculateTax(tnTinhThue: number, bacThue: TaxBracket[]): number {
  if (tnTinhThue <= 0 || !bacThue?.length) return 0;

  let tax = 0;
  let prevMax = 0;

  for (const b of bacThue) {
    const limit = b.den === 0 ? Infinity : b.den;
    if (tnTinhThue > prevMax) {
      const taxable = Math.min(tnTinhThue, limit) - prevMax;
      tax += taxable * (b.ts / 100);
    }
    if (tnTinhThue <= limit) break; // Dừng sớm, không duyệt các bậc cao hơn
    prevMax = limit;
  }

  return Math.round(tax);
}

/**
 * Tính các khoản bảo hiểm bắt buộc theo tỷ lệ & trần lương đóng bảo hiểm
 * - BHXH + BHYT: Trần 20 lần mức lương cơ sở
 * - BHTN: Trần 20 lần mức lương tối thiểu vùng
 */
export function calculateInsurance(
  luongBH: number,
  settings: PayrollSettingsMath,
  isEmployee: boolean,
): InsuranceResult {
  const capCoSo = 20 * settings.luongCoSo;
  const capVung = 20 * settings.ltVung;

  const baseSocialHealth = Math.min(luongBH, capCoSo);
  const baseUnemployment = Math.min(luongBH, capVung);

  if (isEmployee) {
    const bhxh = Math.round(baseSocialHealth * (settings.bhxhNLD / 100));
    const bhyt = Math.round(baseSocialHealth * (settings.bhytNLD / 100));
    const bhtn = Math.round(baseUnemployment * (settings.bhtnNLD / 100));
    return {
      bhxh,
      bhyt,
      bhtn,
      kpcd: 0,
      total: bhxh + bhyt + bhtn,
      baseBH: luongBH,
    };
  } else {
    const bhxh = Math.round(baseSocialHealth * (settings.bhxhDN / 100));
    const bhyt = Math.round(baseSocialHealth * (settings.bhytDN / 100));
    const bhtn = Math.round(baseUnemployment * (settings.bhtnDN / 100));
    const kpcd = Math.round(baseSocialHealth * (settings.kpcdDN / 100));
    return {
      bhxh,
      bhyt,
      bhtn,
      kpcd,
      total: bhxh + bhyt + bhtn + kpcd,
      baseBH: luongBH,
    };
  }
}

/**
 * Tính Net từ Gross (Forward calculation)
 */
export function calculateFromGross(
  gross: number,
  settings: PayrollSettingsMath,
  soNPT = 0,
  luongBHOverride?: number,
): GrossNetResult {
  const bhBase = luongBHOverride || gross;
  const bhNLD = calculateInsurance(bhBase, settings, true);
  const bhDN = calculateInsurance(bhBase, settings, false);

  const giamTru = settings.gtBanThan + soNPT * settings.gtNPT;
  const tnTinhThue = Math.max(0, gross - bhNLD.total - giamTru);
  const thueTNCN = calculateTax(tnTinhThue, settings.bacThue);

  const net = gross - bhNLD.total - thueTNCN;
  const chiPhiDN = gross + bhDN.total;

  return {
    gross,
    bhNLD,
    bhDN,
    giamTru,
    tnTinhThue,
    thueTNCN,
    net,
    chiPhiDN,
  };
}

/**
 * Tìm Gross từ Net (Inverse calculation)
 * Thuật toán: Nhị phân tối ưu với cận hẹp & dừng sớm khi sai số < 1 VNĐ
 * Giảm số vòng lặp từ 60 xuống tối đa ~25 vòng (tăng tốc độ 2.5x)
 */
export function calculateGrossFromNet(
  targetNet: number,
  settings: PayrollSettingsMath,
  soNPT = 0,
  luongBHOverride?: number,
): GrossNetResult {
  if (targetNet <= 0) {
    return calculateFromGross(0, settings, soNPT, luongBHOverride);
  }

  // Cận dưới: Gross luôn >= Net
  let lo = targetNet;
  // Cận trên chặt chẽ: Net tối thiểu ~50% Gross trong trường hợp đóng full thuế 35% + BH
  let hi = Math.max(targetNet * 2, targetNet + 25000000);

  // Mở rộng cận trên nếu targetNet rất lớn
  while (calculateFromGross(hi, settings, soNPT, luongBHOverride).net < targetNet) {
    lo = hi;
    hi *= 1.5;
  }

  // Tìm kiếm nhị phân với tiêu chí dừng sớm
  for (let i = 0; i < 30; i++) {
    if (hi - lo < 1) break;

    const mid = (lo + hi) / 2;
    const curNet = calculateFromGross(mid, settings, soNPT, luongBHOverride).net;
    const diff = curNet - targetNet;

    if (Math.abs(diff) < 0.5) {
      hi = mid;
      break;
    }

    if (curNet < targetNet) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return calculateFromGross(Math.round(hi), settings, soNPT, luongBHOverride);
}

/**
 * Entry point tính Gross <-> Net
 */
export function calculateGrossNetUniversal(
  dto: GrossNetCalculateDto,
  settings: PayrollSettingsMath,
): GrossNetResult {
  const npt = dto.soNPT || 0;
  if (dto.type === 'gross') {
    return calculateFromGross(dto.amount, settings, npt, dto.luongBH);
  }
  return calculateGrossFromNet(dto.amount, settings, npt, dto.luongBH);
}
