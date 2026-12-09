import type { Dispatch, FormEvent, SetStateAction } from 'react';
import {
  Briefcase,
  Calculator,
  CheckCircle2,
  Lightbulb,
  Percent,
  Receipt,
  Scale,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatVND } from '../../utils/format';
import type { PayrollSettings, TaxBracket } from './types';

export interface TaxPolicyTabProps {
  payrollSettings: PayrollSettings;
  setPayrollSettings: Dispatch<SetStateAction<PayrollSettings>>;
  readOnly: boolean;
  savingTax: boolean;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

type InsuranceRateKey =
  | 'bhxhNLD'
  | 'bhytNLD'
  | 'bhtnNLD'
  | 'bhxhDN'
  | 'bhytDN'
  | 'bhtnDN'
  | 'kpcdDN';

interface RateFieldConfig {
  key: InsuranceRateKey;
  label: string;
}

const NLD_RATE_FIELDS: RateFieldConfig[] = [
  { key: 'bhxhNLD', label: 'BHXH (%)' },
  { key: 'bhytNLD', label: 'BHYT (%)' },
  { key: 'bhtnNLD', label: 'BHTN (%)' },
];

const DN_RATE_FIELDS: RateFieldConfig[] = [
  { key: 'bhxhDN', label: 'BHXH (%)' },
  { key: 'bhytDN', label: 'BHYT (%)' },
  { key: 'bhtnDN', label: 'BHTN (%)' },
  { key: 'kpcdDN', label: 'KPCĐ (%)' },
];

export default function TaxPolicyTab({
  payrollSettings,
  setPayrollSettings,
  readOnly,
  savingTax,
  onSubmit,
}: TaxPolicyTabProps) {
  const brackets = payrollSettings.bacThue ?? [];
  const nldTotal = Number(
    (payrollSettings.bhxhNLD + payrollSettings.bhytNLD + payrollSettings.bhtnNLD).toFixed(2),
  );
  const dnTotal = Number(
    (
      payrollSettings.bhxhDN +
      payrollSettings.bhytDN +
      payrollSettings.bhtnDN +
      payrollSettings.kpcdDN
    ).toFixed(2),
  );

  const updateTaxBracket = (index: number, patch: Partial<TaxBracket>) => {
    const next = [...brackets];
    next[index] = { ...next[index], ...patch };
    setPayrollSettings({ ...payrollSettings, bacThue: next });
  };

  return (
    <div className="flex flex-col gap-5">
      <Card className="border-l-4 border-l-success py-4">
        <CardContent className="px-5">
          <h3 className="flex items-center gap-2 text-lg font-bold text-foreground">
            <Scale className="size-5 shrink-0 text-success" aria-hidden="true" />
            <span>Chính sách Thuế TNCN &amp; Mức giảm trừ gia cảnh (Quy định mới 2026)</span>
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Cấu hình mức giảm trừ bản thân, mức giảm trừ người phụ thuộc, 5 bậc thuế lũy tiến từng
            phần và tỷ lệ bảo hiểm trích đóng
          </p>
        </CardContent>
      </Card>

      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Khối 1: Mức giảm trừ gia cảnh */}
          <Card className="gap-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Calculator className="size-[18px] text-success" aria-hidden="true" />
                <span>1. Mức giảm trừ gia cảnh thuế TNCN</span>
              </CardTitle>
            </CardHeader>

            <CardContent className="flex flex-col gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="gt-ban-than" className="font-semibold">
                  Mức giảm trừ cho bản thân người lao động (VNĐ/tháng)
                </Label>
                <Input
                  id="gt-ban-than"
                  type="number"
                  step={100000}
                  disabled={readOnly}
                  value={payrollSettings.gtBanThan}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      gtBanThan: Number(e.target.value),
                    })
                  }
                />
                <p className="text-xs font-semibold text-success">
                  = {formatVND(payrollSettings.gtBanThan)}/tháng (Quy định chuẩn 2026: 15.500.000 đ)
                </p>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="gt-npt" className="font-semibold">
                  Mức giảm trừ cho mỗi Người phụ thuộc (VNĐ/người/tháng)
                </Label>
                <Input
                  id="gt-npt"
                  type="number"
                  step={100000}
                  disabled={readOnly}
                  value={payrollSettings.gtNPT}
                  onChange={(e) =>
                    setPayrollSettings({ ...payrollSettings, gtNPT: Number(e.target.value) })
                  }
                />
                <p className="text-xs font-semibold text-success">
                  = {formatVND(payrollSettings.gtNPT)}/người/tháng (Quy định chuẩn 2026: 6.200.000
                  đ)
                </p>
              </div>

              <div className="rounded-lg border border-border bg-muted p-3.5 text-sm">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Lightbulb className="size-4 shrink-0 text-warning" aria-hidden="true" />
                  <span>Nguyên tắc giảm trừ gia cảnh:</span>
                </div>
                <div className="mt-1.5 leading-relaxed text-muted-foreground">
                  Thu nhập tính thuế TNCN = Thu nhập chịu thuế − BH bắt buộc − [
                  <code className="rounded bg-card px-1.5 py-0.5 font-mono text-xs text-foreground">
                    {formatVND(payrollSettings.gtBanThan)}
                  </code>{' '}
                  + (Số NPT ×{' '}
                  <code className="rounded bg-card px-1.5 py-0.5 font-mono text-xs text-foreground">
                    {formatVND(payrollSettings.gtNPT)}
                  </code>
                  )].
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Khối 2: Lương cơ sở & Trần đóng Bảo hiểm */}
          <Card className="gap-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Briefcase className="size-[18px] text-info" aria-hidden="true" />
                <span>2. Mức trần đóng Bảo hiểm &amp; Chuẩn ngày công</span>
              </CardTitle>
            </CardHeader>

            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="luong-co-so">Mức lương cơ sở (VNĐ)</Label>
                  <Input
                    id="luong-co-so"
                    type="number"
                    disabled={readOnly}
                    value={payrollSettings.luongCoSo}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        luongCoSo: Number(e.target.value),
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Trần BHXH/BHYT (20 lần): {formatVND(20 * payrollSettings.luongCoSo)}
                  </p>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="lt-vung">Lương tối thiểu vùng (VNĐ)</Label>
                  <Input
                    id="lt-vung"
                    type="number"
                    disabled={readOnly}
                    value={payrollSettings.ltVung}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        ltVung: Number(e.target.value),
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Trần BHTN (20 lần): {formatVND(20 * payrollSettings.ltVung)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="cong-chuan">Công chuẩn/tháng</Label>
                  <Input
                    id="cong-chuan"
                    type="number"
                    disabled={readOnly}
                    value={payrollSettings.congChuan}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        congChuan: Number(e.target.value),
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">Mặc định: 26 ngày</p>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="gio-cong">Giờ công/ngày</Label>
                  <Input
                    id="gio-cong"
                    type="number"
                    disabled={readOnly}
                    value={payrollSettings.gioCong}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        gioCong: Number(e.target.value),
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">Mặc định: 8h</p>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="he-so-ot">Hệ số làm thêm OT</Label>
                  <Input
                    id="he-so-ot"
                    type="number"
                    step="0.1"
                    disabled={readOnly}
                    value={payrollSettings.heSoOT}
                    onChange={(e) =>
                      setPayrollSettings({
                        ...payrollSettings,
                        heSoOT: Number(e.target.value),
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">Mặc định: 1.5</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Bảng Biểu thuế lũy tiến từng phần */}
        <Card className="gap-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Percent className="size-[18px] text-warning" aria-hidden="true" />
              <span>
                3. Biểu thuế thu nhập cá nhân lũy tiến từng phần (Biểu thuế 5 bậc quy định 2026)
              </span>
            </CardTitle>
          </CardHeader>

          <CardContent>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60">
                  <TableHead className="w-20 text-center">Bậc thuế</TableHead>
                  <TableHead>Thu nhập tính thuế đến (VNĐ)</TableHead>
                  <TableHead className="w-36 text-center">Thuế suất (%)</TableHead>
                  <TableHead>Phạm vi áp dụng bậc thuế</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {brackets.map((b, i) => {
                  const prevDen = i === 0 ? 0 : brackets[i - 1].den;
                  return (
                    <TableRow key={i}>
                      <TableCell className="text-center font-bold">Bậc {i + 1}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          aria-label={`Thu nhập tính thuế đến bậc ${i + 1}`}
                          disabled={readOnly}
                          className="w-full max-w-[240px]"
                          value={b.den}
                          onChange={(e) => updateTaxBracket(i, { den: Number(e.target.value) })}
                        />
                        <p className="mt-1 text-xs text-muted-foreground">
                          {b.den === 0 ? 'Không giới hạn trần trên' : `= ${formatVND(b.den)}`}
                        </p>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <Input
                            type="number"
                            step="0.5"
                            aria-label={`Thuế suất bậc ${i + 1}`}
                            disabled={readOnly}
                            className="w-[74px] text-center font-bold"
                            value={b.ts}
                            onChange={(e) => updateTaxBracket(i, { ts: Number(e.target.value) })}
                          />
                          <span className="text-sm font-medium text-muted-foreground">%</span>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-normal text-muted-foreground">
                        {b.den === 0
                          ? `Phần thu nhập tính thuế vượt trên ${formatVND(prevDen)}`
                          : `Phần thu nhập từ ${formatVND(prevDen)} đến ${formatVND(b.den)}`}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Khối Tỷ lệ trích đóng bảo hiểm */}
        <Card className="gap-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Receipt className="size-[18px] text-primary" aria-hidden="true" />
              <span>4. Tỷ lệ trích nộp các khoản Bảo hiểm bắt buộc &amp; Kinh phí Công đoàn</span>
            </CardTitle>
          </CardHeader>

          <CardContent>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="min-w-0 rounded-lg border border-border bg-muted p-4">
                <h4 className="mb-3 text-sm font-semibold text-foreground">
                  Người lao động đóng (Tổng: {nldTotal}%)
                </h4>
                <div className="grid grid-cols-3 gap-2.5">
                  {NLD_RATE_FIELDS.map((field) => (
                    <div key={field.key} className="grid gap-1.5">
                      <Label htmlFor={`rate-${field.key}`}>{field.label}</Label>
                      <Input
                        id={`rate-${field.key}`}
                        type="number"
                        step="0.1"
                        disabled={readOnly}
                        className="bg-card"
                        value={payrollSettings[field.key]}
                        onChange={(e) =>
                          setPayrollSettings({
                            ...payrollSettings,
                            [field.key]: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="min-w-0 rounded-lg border border-border bg-muted p-4">
                <h4 className="mb-3 text-sm font-semibold text-foreground">
                  Doanh nghiệp chi trả (Tổng: {dnTotal}%)
                </h4>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {DN_RATE_FIELDS.map((field) => (
                    <div key={field.key} className="grid gap-1.5">
                      <Label htmlFor={`rate-${field.key}`}>{field.label}</Label>
                      <Input
                        id={`rate-${field.key}`}
                        type="number"
                        step="0.1"
                        disabled={readOnly}
                        className="bg-card"
                        value={payrollSettings[field.key]}
                        onChange={(e) =>
                          setPayrollSettings({
                            ...payrollSettings,
                            [field.key]: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {!readOnly && (
          <div>
            <Button type="submit" disabled={savingTax}>
              <CheckCircle2 className="size-4" aria-hidden="true" />
              <span>{savingTax ? 'Đang lưu...' : 'Lưu toàn bộ chính sách thuế & bảo hiểm'}</span>
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
