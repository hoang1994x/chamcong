import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRightLeft, Calculator } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { apiPost } from '../api';
import useToast from '../hooks/useToast';
import { formatMoney } from '../utils/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type SalaryInputType = 'gross' | 'net';

interface InsuranceBreakdown {
  bhxh?: number;
  bhyt?: number;
  bhtn?: number;
  total?: number;
}

interface GrossNetResult {
  gross: number;
  net: number;
  bhNLD?: InsuranceBreakdown;
  bhDN?: InsuranceBreakdown;
  tnTinhThue: number;
  thueTNCN: number;
  chiPhiDN: number;
}

interface BreakdownRow {
  key: string;
  label: string;
  value: string;
  bold?: boolean;
  highlightClassName?: string;
}

const DEPENDENT_DEDUCTION = 6_200_000;

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export default function GrossNetCalculatorPage() {
  const { showToast } = useToast();
  const [amount, setAmount] = useState<string>('30000000');
  const [type, setType] = useState<SalaryInputType>('gross');
  const [luongBH, setLuongBH] = useState<string>('');
  const [soNPT, setSoNPT] = useState<string>('0');
  const [result, setResult] = useState<GrossNetResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const handleCalculate = async (e?: FormEvent<HTMLFormElement>) => {
    if (e) e.preventDefault();
    try {
      setLoading(true);
      const res = await apiPost<GrossNetResult>('/api/v1/payroll/calculate-gross-net', {
        amount: Number(amount) || 0,
        type,
        luongBH: luongBH ? Number(luongBH) : undefined,
        soNPT: Number(soNPT) || 0,
      });
      setResult(res);
    } catch (err: unknown) {
      showToast(`Lỗi tính toán: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Tính ngay lần đầu và khi đổi loại lương Gross/Net
  useEffect(() => {
    void handleCalculate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  const dependentDeductionTotal = Number(soNPT || 0) * DEPENDENT_DEDUCTION;

  const breakdownRows: BreakdownRow[] = result
    ? [
        {
          key: 'bhxh',
          label: 'Bảo hiểm xã hội (8%)',
          value: `- ${formatMoney(result.bhNLD?.bhxh)} đ`,
          bold: true,
        },
        {
          key: 'bhyt',
          label: 'Bảo hiểm y tế (1.5%)',
          value: `- ${formatMoney(result.bhNLD?.bhyt)} đ`,
          bold: true,
        },
        {
          key: 'bhtn',
          label: 'Bảo hiểm thất nghiệp (1%)',
          value: `- ${formatMoney(result.bhNLD?.bhtn)} đ`,
          bold: true,
        },
        {
          key: 'bh-total',
          label: 'Tổng BH người lao động đóng (10.5%)',
          value: `- ${formatMoney(result.bhNLD?.total)} đ`,
          bold: true,
          highlightClassName: 'text-violet-600 font-bold',
        },
        {
          key: 'self-deduction',
          label: 'Giảm trừ gia cảnh bản thân',
          value: '- 15.500.000 đ',
        },
        {
          key: 'npt-deduction',
          label: `Giảm trừ người phụ thuộc (${soNPT} NPT)`,
          value: `- ${formatMoney(dependentDeductionTotal)} đ`,
        },
        {
          key: 'taxable-income',
          label: 'Thu nhập tính thuế (sau giảm trừ)',
          value: `${formatMoney(result.tnTinhThue)} đ`,
          bold: true,
        },
        {
          key: 'pit',
          label: 'Thuế thu nhập cá nhân (TNCN)',
          value: `- ${formatMoney(result.thueTNCN)} đ`,
          bold: true,
          highlightClassName: 'text-orange-600 font-bold',
        },
      ]
    : [];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title="Công cụ tính nhanh Lương Gross ⇄ Net (Quy định 2026)"
        subtitle="Áp dụng mức giảm trừ gia cảnh mới (Bản thân: 15.5 triệu · Người phụ thuộc: 6.2 triệu) & Biểu thuế lũy tiến từng phần"
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[repeat(auto-fit,minmax(340px,1fr))]">
        {/* Form nhập liệu */}
        <Card className="gap-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Calculator className="size-[18px] text-success" aria-hidden="true" />
              Nhập thông số tính lương
            </CardTitle>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleCalculate} className="flex flex-col gap-3.5">
              <div className="grid gap-1.5">
                <Label>Loại lương nhập vào</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={type === 'gross' ? 'default' : 'outline'}
                    onClick={() => setType('gross')}
                  >
                    Lương GROSS
                  </Button>
                  <Button
                    type="button"
                    variant={type === 'net' ? 'default' : 'outline'}
                    onClick={() => setType('net')}
                  >
                    Lương NET
                  </Button>
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="gross-net-amount">
                  Số tiền ({type === 'gross' ? 'Gross' : 'Net'}) (VNĐ)
                </Label>
                <Input
                  id="gross-net-amount"
                  type="number"
                  step={500000}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
                <small className="text-xs text-muted-foreground">
                  = {formatMoney(amount)} đồng
                </small>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="gross-net-bh">Lương đóng bảo hiểm (VNĐ)</Label>
                <Input
                  id="gross-net-bh"
                  type="number"
                  step={500000}
                  placeholder="Để trống nếu đóng trên 100% lương Gross"
                  value={luongBH}
                  onChange={(e) => setLuongBH(e.target.value)}
                />
                <small className="text-xs text-muted-foreground">
                  {luongBH ? `= ${formatMoney(luongBH)} đồng` : 'Mặc định bằng mức lương Gross'}
                </small>
              </div>

              <div className="mb-1.5 grid gap-1.5">
                <Label htmlFor="gross-net-npt">Số người phụ thuộc (NPT)</Label>
                <Input
                  id="gross-net-npt"
                  type="number"
                  min={0}
                  max={10}
                  value={soNPT}
                  onChange={(e) => setSoNPT(e.target.value)}
                />
                <small className="text-xs text-muted-foreground">
                  Giảm trừ: {formatMoney(dependentDeductionTotal)} đ/tháng
                </small>
              </div>

              <Button type="submit" className="h-11 w-full" disabled={loading}>
                <ArrowRightLeft className="size-4" aria-hidden="true" />
                {loading
                  ? 'Đang quy đổi...'
                  : `Quy đổi sang ${type === 'gross' ? 'NET' : 'GROSS'}`}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Kết quả quy đổi chi tiết */}
        <Card className="gap-4 bg-muted/60">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Kết quả phân tích chi tiết</CardTitle>
          </CardHeader>

          <CardContent>
            {result ? (
              <div>
                {/* Highlight 2 số lớn */}
                <div className="mb-4.5 grid grid-cols-2 gap-3">
                  <div className="rounded-[10px] border border-border bg-card p-4 text-center">
                    <span className="text-xs font-semibold text-muted-foreground">
                      LƯƠNG GROSS
                    </span>
                    <div className="mt-1 text-[1.4rem] font-extrabold text-blue-600 tabular-nums">
                      {formatMoney(result.gross)} đ
                    </div>
                  </div>

                  <div className="rounded-[10px] border border-success/30 bg-success-soft p-4 text-center">
                    <span className="text-xs font-semibold text-success">
                      LƯƠNG THỰC LĨNH (NET)
                    </span>
                    <div className="mt-1 text-[1.4rem] font-extrabold text-success tabular-nums">
                      {formatMoney(result.net)} đ
                    </div>
                  </div>
                </div>

                {/* Chi tiết khấu trừ người lao động */}
                <div className="mb-4 flex flex-col gap-2.5 text-sm">
                  {breakdownRows.map((row) => (
                    <div
                      key={row.key}
                      className={cn(
                        'flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-border pb-2 last:border-b-0 last:pb-0',
                        row.highlightClassName,
                      )}
                    >
                      <span
                        className={cn(
                          !row.highlightClassName && 'text-muted-foreground',
                        )}
                      >
                        {row.label}
                      </span>
                      <span
                        className={cn(
                          'text-right break-words tabular-nums',
                          row.bold && 'font-bold',
                        )}
                      >
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Chi phí doanh nghiệp phải bỏ ra */}
                <div className="mt-4 rounded-[10px] border border-orange-200 bg-orange-50 px-4 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-sm text-orange-700">
                        Tổng chi phí DN cho nhân sự này:
                      </strong>
                      <div className="text-xs text-orange-800">
                        Bao gồm Gross + 23.5% Bảo hiểm &amp; Kinh phí công đoàn phần DN đóng (
                        {formatMoney(result.bhDN?.total)} đ)
                      </div>
                    </div>
                    <div className="text-xl font-extrabold text-orange-700 tabular-nums">
                      {formatMoney(result.chiPhiDN)} đ
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">
                Nhập số tiền và nhấn Quy đổi để xem kết quả
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
