import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Download,
  FileSpreadsheet,
  Printer,
  Search,
  ShieldCheck,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { apiGet } from '../api';
import useToast from '../hooks/useToast';
import { useOrgFilter } from '../hooks/useOrgFilter';
import { formatMoney } from '../utils/format';
import { exportToExcel } from '../utils/export';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

type ReportTab = 'monthly' | 'employee';

interface MonthlyTaxSummary {
  month: string | number;
  monthName: string;
  employeeCount: number;
  totalGross: number;
  totalTnChiuThue: number;
  totalBhNLD: number;
  totalBhDN: number;
  totalThueTNCN: number;
  totalThucLinh: number;
}

interface EmployeeAnnualTaxRecord {
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  mst?: string | null;
  soNPT?: number;
  monthsWorked: number;
  totalGross: number;
  totalTnChiuThue: number;
  totalBhNLD: number;
  totalGiamTru: number;
  totalThueTNCN: number;
  totalThucLinh: number;
}

interface AnnualTaxReportData {
  monthlySummaries?: MonthlyTaxSummary[];
  employeeRecords?: EmployeeAnnualTaxRecord[];
}

interface YearTotals {
  gross: number;
  tnct: number;
  bhNLD: number;
  bhDN: number;
  thue: number;
  thucLinh: number;
}

interface YearKpiCard {
  key: string;
  label: string;
  value: number;
  hint: string;
  icon: LucideIcon;
  borderClassName: string;
  accentTextClassName: string;
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export default function AnnualTaxReportPage() {
  const { showToast } = useToast();
  const { companies, selectedCompany, setSelectedCompany, matchesCompany } = useOrgFilter();
  const [year, setYear] = useState<string>('2026');
  const [reportData, setReportData] = useState<AnnualTaxReportData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<ReportTab>('monthly');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const loadReport = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiGet<AnnualTaxReportData>(`/api/v1/payroll/annual-tax?year=${year}`);
      setReportData(res);
    } catch (err: unknown) {
      showToast(`Lỗi tải báo cáo: ${getErrorMessage(err)}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [year, showToast]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const monthlySummaries = reportData?.monthlySummaries || [];
  const employeeRecords = (reportData?.employeeRecords || []).filter((r) => {
    if (!matchesCompany(r.departmentName)) return false;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      r.employeeName?.toLowerCase().includes(q) ||
      r.employeeCode?.toLowerCase().includes(q) ||
      r.departmentName?.toLowerCase().includes(q)
    );
  });

  const yearTotals = monthlySummaries.reduce<YearTotals>(
    (acc, m) => {
      acc.gross += m.totalGross;
      acc.tnct += m.totalTnChiuThue;
      acc.bhNLD += m.totalBhNLD;
      acc.bhDN += m.totalBhDN;
      acc.thue += m.totalThueTNCN;
      acc.thucLinh += m.totalThucLinh;
      return acc;
    },
    { gross: 0, tnct: 0, bhNLD: 0, bhDN: 0, thue: 0, thucLinh: 0 },
  );

  const handleExportCSV = () => {
    if (activeTab === 'monthly') {
      if (!monthlySummaries.length) {
        showToast('Không có dữ liệu 12 tháng để xuất', 'warning');
        return;
      }
      const headers = [
        'Tháng',
        'Số NV',
        'Tổng thu nhập (Gross)',
        'Thu nhập chịu thuế',
        'BH NLĐ (10.5%)',
        'BH + KPCĐ DN (23.5%)',
        'Thuế TNCN',
        'Thực lĩnh',
      ];
      const rows = monthlySummaries.map((m) => [
        m.monthName,
        m.employeeCount,
        m.totalGross,
        m.totalTnChiuThue,
        m.totalBhNLD,
        m.totalBhDN,
        m.totalThueTNCN,
        m.totalThucLinh,
      ]);
      exportToExcel(`Bao_Cao_Tong_Hop_12_Thang_${year}`, headers, rows, 'Tong_Hop_12_Thang');
      showToast('Đã xuất báo cáo Excel 12 tháng thành công', 'success');
    } else {
      if (!employeeRecords.length) {
        showToast('Không có dữ liệu nhân viên để xuất', 'warning');
        return;
      }
      const headers = [
        'Mã NV',
        'Họ và tên',
        'Phòng ban',
        'Mã số thuế',
        'Số NPT',
        'Số tháng làm việc',
        'Tổng Gross năm',
        'TN chịu thuế năm',
        'BH NLĐ cả năm',
        'Tổng giảm trừ gia cảnh',
        'Tổng thuế TNCN đã nộp',
        'Tổng thực lĩnh',
      ];
      const rows = employeeRecords.map((e) => [
        e.employeeCode,
        e.employeeName,
        e.departmentName,
        e.mst || '',
        e.soNPT || 0,
        e.monthsWorked,
        e.totalGross,
        e.totalTnChiuThue,
        e.totalBhNLD,
        e.totalGiamTru,
        e.totalThueTNCN,
        e.totalThucLinh,
      ]);
      exportToExcel(`Quyet_Toan_Thue_Nhan_Vien_${year}`, headers, rows, 'Quyet_Toan_Thue');
      showToast('Đã xuất báo cáo Excel quyết toán thuế thành công', 'success');
    }
  };

  const kpiCards: YearKpiCard[] = [
    {
      key: 'gross',
      label: 'TỔNG THU NHẬP NĂM',
      value: yearTotals.gross,
      hint: `Thu nhập chịu thuế: ${formatMoney(yearTotals.tnct)} đ`,
      icon: TrendingUp,
      borderClassName: 'border-l-blue-600',
      accentTextClassName: 'text-blue-600',
    },
    {
      key: 'insurance',
      label: 'BẢO HIỂM TRÍCH NỘP CẢ NĂM',
      value: yearTotals.bhNLD + yearTotals.bhDN,
      hint: `NLĐ: ${formatMoney(yearTotals.bhNLD)} đ · DN: ${formatMoney(yearTotals.bhDN)} đ`,
      icon: ShieldCheck,
      borderClassName: 'border-l-violet-600',
      accentTextClassName: 'text-violet-600',
    },
    {
      key: 'pit',
      label: 'THUẾ TNCN ĐÃ KHẤU TRỪ',
      value: yearTotals.thue,
      hint: 'Giảm trừ bản thân 15.5tr · NPT 6.2tr',
      icon: Building2,
      borderClassName: 'border-l-orange-600',
      accentTextClassName: 'text-orange-600',
    },
    {
      key: 'net',
      label: 'TỔNG THỰC LĨNH CHI TRẢ',
      value: yearTotals.thucLinh,
      hint: `${employeeRecords.length} cán bộ nhân viên`,
      icon: FileSpreadsheet,
      borderClassName: 'border-l-success',
      accentTextClassName: 'text-success',
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title={`Báo cáo quyết toán thuế TNCN & Bảo hiểm năm ${year}`}
        subtitle="Tổng hợp trích nộp bảo hiểm bắt buộc theo 12 tháng & Quyết toán thuế thu nhập cá nhân theo từng người lao động"
      />

      {/* KPI năm */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card
              key={card.key}
              className={cn('gap-2 border-l-4 py-4', card.borderClassName)}
            >
              <CardContent className="px-4">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>{card.label}</span>
                  <Icon className={cn('size-[18px]', card.accentTextClassName)} aria-hidden="true" />
                </div>
                <div
                  className={cn(
                    'mt-2 mb-1 text-2xl font-extrabold tabular-nums',
                    card.accentTextClassName,
                  )}
                >
                  {formatMoney(card.value)} <small className="text-sm font-bold">đ</small>
                </div>
                <div className="text-xs text-muted-foreground">{card.hint}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Toolbar & Chuyển Tab */}
      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as ReportTab)}
        className="gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border bg-card px-5 py-4 shadow-xs print:hidden">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <Label htmlFor="tax-year-select" className="text-muted-foreground">
                Năm:
              </Label>
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger id="tax-year-select" className="w-[100px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2026">2026</SelectItem>
                  <SelectItem value="2025">2025</SelectItem>
                  <SelectItem value="2024">2024</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {companies.length > 0 && (
              <div className="flex items-center gap-1.5">
                <Label htmlFor="tax-company-select" className="text-muted-foreground">
                  Công ty:
                </Label>
                <Select
                  value={selectedCompany || '__all_companies__'}
                  onValueChange={(val) =>
                    setSelectedCompany(val === '__all_companies__' ? '' : val)
                  }
                >
                  <SelectTrigger id="tax-company-select" className="min-w-[180px]">
                    <SelectValue placeholder="Tất cả công ty" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all_companies__">Tất cả công ty</SelectItem>
                    {companies.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <TabsList>
              <TabsTrigger value="monthly">Tổng hợp 12 Tháng</TabsTrigger>
              <TabsTrigger value="employee">
                Quyết toán theo Nhân viên ({employeeRecords.length})
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'employee' && (
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="text"
                  className="w-[200px] pl-8"
                  placeholder="Tìm nhân viên..."
                  aria-label="Tìm nhân viên"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            )}

            <Button type="button" variant="outline" size="sm" onClick={handleExportCSV}>
              <Download className="size-3.5" aria-hidden="true" />
              Xuất Excel
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="size-3.5" aria-hidden="true" />
              In báo cáo
            </Button>
          </div>
        </div>

        {/* Tab 1: Tổng hợp 12 tháng trong năm */}
        <TabsContent value="monthly">
          <Card className="overflow-hidden py-0">
            <CardContent className="p-0">
              <Table className="text-[13.5px]">
                <TableHeader>
                  <TableRow className="bg-muted hover:bg-muted">
                    <TableHead className="w-[120px]">Tháng</TableHead>
                    <TableHead className="text-center">Số NV</TableHead>
                    <TableHead className="text-right">Tổng thu nhập (Gross)</TableHead>
                    <TableHead className="text-right">TN chịu thuế</TableHead>
                    <TableHead className="text-right text-violet-600">
                      BH NLĐ (Trích đóng)
                    </TableHead>
                    <TableHead className="text-right text-violet-600">
                      BH + KPCĐ DN (23.5%)
                    </TableHead>
                    <TableHead className="text-right text-orange-600">Thuế TNCN</TableHead>
                    <TableHead className="bg-success-soft text-right font-extrabold text-success">
                      Thực lĩnh chi trả
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="py-8 text-center text-muted-foreground"
                      >
                        Đang tổng hợp số liệu 12 tháng...
                      </TableCell>
                    </TableRow>
                  ) : monthlySummaries.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="py-8 text-center text-muted-foreground"
                      >
                        Chưa có dữ liệu tính lương trong năm {year}
                      </TableCell>
                    </TableRow>
                  ) : (
                    monthlySummaries.map((m) => (
                      <TableRow key={m.month}>
                        <TableCell>
                          <strong>{m.monthName}</strong>
                        </TableCell>
                        <TableCell className="text-center">{m.employeeCount}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(m.totalGross)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(m.totalTnChiuThue)}
                        </TableCell>
                        <TableCell className="text-right text-violet-600 tabular-nums">
                          {formatMoney(m.totalBhNLD)}
                        </TableCell>
                        <TableCell className="text-right text-violet-600 tabular-nums">
                          {formatMoney(m.totalBhDN)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            'text-right tabular-nums',
                            m.totalThueTNCN > 0 ? 'text-orange-600' : 'text-slate-400',
                          )}
                        >
                          {formatMoney(m.totalThueTNCN)}
                        </TableCell>
                        <TableCell className="bg-success-soft text-right font-bold text-success tabular-nums">
                          {formatMoney(m.totalThucLinh)} đ
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
                {monthlySummaries.length > 0 && (
                  <TableFooter>
                    <TableRow className="border-t-2 border-slate-300 bg-muted font-extrabold hover:bg-muted">
                      <TableCell>TỔNG CỘNG ({monthlySummaries.length} tháng)</TableCell>
                      <TableCell className="text-center">-</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(yearTotals.gross)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(yearTotals.tnct)}
                      </TableCell>
                      <TableCell className="text-right text-violet-600 tabular-nums">
                        {formatMoney(yearTotals.bhNLD)}
                      </TableCell>
                      <TableCell className="text-right text-violet-600 tabular-nums">
                        {formatMoney(yearTotals.bhDN)}
                      </TableCell>
                      <TableCell className="text-right text-orange-600 tabular-nums">
                        {formatMoney(yearTotals.thue)}
                      </TableCell>
                      <TableCell className="bg-success-soft text-right text-[0.95rem] text-success tabular-nums">
                        {formatMoney(yearTotals.thucLinh)} đ
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Quyết toán thuế theo từng nhân viên */}
        <TabsContent value="employee">
          <Card className="overflow-hidden py-0">
            <CardContent className="p-0">
              <Table className="text-[13.5px]">
                <TableHeader>
                  <TableRow className="bg-muted hover:bg-muted">
                    <TableHead className="w-10 text-center">STT</TableHead>
                    <TableHead className="w-20">Mã NV</TableHead>
                    <TableHead>Họ và tên</TableHead>
                    <TableHead>Phòng ban</TableHead>
                    <TableHead className="text-center">Số tháng</TableHead>
                    <TableHead className="text-center">Số NPT</TableHead>
                    <TableHead className="text-right">Tổng thu nhập (Gross)</TableHead>
                    <TableHead className="text-right">TN chịu thuế</TableHead>
                    <TableHead className="text-right text-violet-600">BH bắt buộc</TableHead>
                    <TableHead className="text-right">Giảm trừ gia cảnh</TableHead>
                    <TableHead className="text-right font-bold text-orange-600">
                      Thuế đã khấu trừ
                    </TableHead>
                    <TableHead className="bg-success-soft text-right font-extrabold text-success">
                      Tổng thực lĩnh
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={12}
                        className="py-8 text-center text-muted-foreground"
                      >
                        Đang tính toán quyết toán...
                      </TableCell>
                    </TableRow>
                  ) : employeeRecords.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={12}
                        className="py-8 text-center text-muted-foreground"
                      >
                        Không có dữ liệu nhân viên
                      </TableCell>
                    </TableRow>
                  ) : (
                    employeeRecords.map((r, idx) => (
                      <TableRow key={r.employeeCode}>
                        <TableCell className="text-center">{idx + 1}</TableCell>
                        <TableCell>
                          <strong>{r.employeeCode}</strong>
                        </TableCell>
                        <TableCell>
                          <strong>{r.employeeName}</strong>
                        </TableCell>
                        <TableCell>{r.departmentName}</TableCell>
                        <TableCell className="text-center">{r.monthsWorked} tháng</TableCell>
                        <TableCell className="text-center">{r.soNPT}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(r.totalGross)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(r.totalTnChiuThue)}
                        </TableCell>
                        <TableCell className="text-right text-violet-600 tabular-nums">
                          {formatMoney(r.totalBhNLD)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(r.totalGiamTru)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            'text-right font-bold tabular-nums',
                            r.totalThueTNCN > 0 ? 'text-orange-600' : 'text-slate-400',
                          )}
                        >
                          {formatMoney(r.totalThueTNCN)} đ
                        </TableCell>
                        <TableCell className="bg-success-soft text-right font-bold text-success tabular-nums">
                          {formatMoney(r.totalThucLinh)} đ
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
