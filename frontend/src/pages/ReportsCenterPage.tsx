import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Briefcase,
  CalendarRange,
  ClipboardCheck,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Network,
  RefreshCw,
  Utensils,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiGet, thisMonthStr } from '../api';
import PageHeader from '../components/PageHeader';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { NativeSelect } from '../components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import useToast from '../hooks/useToast';
import { useOrgFilter } from '../hooks/useOrgFilter';
import {
  hrLifecycleApi,
  STAGE_LABELS,
  type CandidateRecord,
  type CandidateStage,
  type HrDashboardAlerts,
  type RecruitmentOpening,
} from '../services/hrLifecycleApi';
import {
  orgStructureApi,
  UNIT_TYPE_LABELS,
  type OrgTreeResponse,
} from '../services/orgStructureApi';
import { exportToExcel } from '../utils/export';

export default function ReportsCenterPage() {
  const { showToast } = useToast();
  const { companies, selectedCompany, setSelectedCompany, matchesCompany } = useOrgFilter();
  const [monthStr, setMonthStr] = useState(thisMonthStr());
  const [loading, setLoading] = useState(true);

  // HR & Org data
  const [orgData, setOrgData] = useState<OrgTreeResponse | null>(null);
  const [alerts, setAlerts] = useState<HrDashboardAlerts | null>(null);
  const [openings, setOpenings] = useState<RecruitmentOpening[]>([]);
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);

  // Monthly Attendance & Meal data
  const [monthlyAttendance, setMonthlyAttendance] = useState<any[]>([]);
  const [mealReport, setMealReport] = useState<any>(null);

  const [year, month] = useMemo(() => {
    const [y, m] = String(monthStr || thisMonthStr()).split('-').map(Number);
    return [y || new Date().getFullYear(), m || new Date().getMonth() + 1];
  }, [monthStr]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [orgRes, alertsRes, openRes, candRes, attRes, mealRes] = await Promise.allSettled([
        orgStructureApi.getOrgTree(false),
        hrLifecycleApi.getAlerts(),
        hrLifecycleApi.listOpenings(),
        hrLifecycleApi.listCandidates(),
        apiGet<any>(`/api/v1/attendance-records/summaries/monthly?year=${year}&month=${month}`),
        apiGet<any>(`/api/v1/meal/report?year=${year}&month=${month}`),
      ]);

      if (orgRes.status === 'fulfilled') setOrgData(orgRes.value);
      if (alertsRes.status === 'fulfilled') setAlerts(alertsRes.value);
      if (openRes.status === 'fulfilled') setOpenings(openRes.value);
      if (candRes.status === 'fulfilled') setCandidates(candRes.value);
      if (attRes.status === 'fulfilled') {
        const list = Array.isArray(attRes.value)
          ? attRes.value
          : Array.isArray(attRes.value?.records)
            ? attRes.value.records
            : Array.isArray(attRes.value?.data)
              ? attRes.value.data
              : [];
        setMonthlyAttendance(list);
      }
      if (mealRes.status === 'fulfilled') setMealReport(mealRes.value);
    } catch (err: any) {
      showToast(err?.message || 'Không thể tải dữ liệu báo cáo tổng hợp.', 'error');
    } finally {
      setLoading(false);
    }
  }, [year, month, showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Aggregate Attendance by Department
  const attendanceByDept = useMemo(() => {
    const map = new Map<
      string,
      { dept: string; headcount: number; totalWorkDays: number; totalOtHours: number; totalLate: number }
    >();
    for (const r of monthlyAttendance) {
      const dept = String(r.departmentName || r.department || 'Chưa phân bổ');
      if (!matchesCompany(dept)) continue;
      if (!map.has(dept)) {
        map.set(dept, { dept, headcount: 0, totalWorkDays: 0, totalOtHours: 0, totalLate: 0 });
      }
      const cur = map.get(dept)!;
      cur.headcount += 1;
      cur.totalWorkDays += Number(r.totalWorkDays ?? r.workDays ?? r.totalCong ?? 0);
      cur.totalOtHours += Number(r.totalOtHours ?? r.otHours ?? 0);
      cur.totalLate += Number(r.lateCount ?? r.lateDays ?? 0);
    }
    return Array.from(map.values()).sort((a, b) => b.headcount - a.headcount);
  }, [monthlyAttendance, matchesCompany]);

  // Aggregate Meal by Department
  const mealByDept = useMemo(() => {
    const rows: any[] = Array.isArray(mealReport?.rows)
      ? mealReport.rows
      : Array.isArray(mealReport?.employees)
        ? mealReport.employees
        : [];
    const map = new Map<string, { dept: string; headcount: number; totalMeals: number; totalAmount: number }>();
    for (const r of rows) {
      const dept = String(r.departmentName || r.department || 'Chưa phân bổ');
      if (!matchesCompany(dept)) continue;
      if (!map.has(dept)) {
        map.set(dept, { dept, headcount: 0, totalMeals: 0, totalAmount: 0 });
      }
      const cur = map.get(dept)!;
      cur.headcount += 1;
      cur.totalMeals += Number(r.totalMeals ?? r.mealCount ?? 0);
      cur.totalAmount += Number(r.totalAmount ?? r.mealAmount ?? 0);
    }
    return Array.from(map.values()).sort((a, b) => b.totalMeals - a.totalMeals);
  }, [mealReport, matchesCompany]);

  // Candidate pipeline funnel
  const candidateFunnel = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of candidates) {
      counts[c.stage] = (counts[c.stage] || 0) + 1;
    }
    return (['NEW', 'SCREENING', 'INTERVIEW', 'OFFER', 'HIRED', 'TALENT_POOL', 'REJECTED'] as CandidateStage[]).map(
      (stage) => ({
        stage,
        label: STAGE_LABELS[stage],
        count: counts[stage] || 0,
      }),
    );
  }, [candidates]);

  const vacantHeadUnits = useMemo(
    () => (orgData?.flat || []).filter((u) => u.isActive && u.headPositionId != null && u.headAssignees.length === 0),
    [orgData],
  );

  const handleExportOrg = () => {
    const headers = ['Mã đơn vị', 'Tên đơn vị', 'Loại', 'Nhân sự trực tiếp', 'Tổng nhân sự nhánh', 'Số vị trí', 'Lãnh đạo'];
    const rows = (orgData?.flat || []).map((u) => [
      u.code,
      u.name,
      UNIT_TYPE_LABELS[u.unitType],
      u.directEmployeeCount,
      u.totalEmployeeCount,
      u.positionCount,
      u.headAssignees.map((a) => a.employeeName).join(', ') || 'Chưa gán',
    ]);
    exportToExcel(`Bao_cao_Co_cau_To_chuc_${monthStr}`, headers, rows, 'ToChuc');
  };

  const handleExportAttendance = () => {
    const headers = ['Phòng ban', 'Quân số', 'Tổng công', 'Tổng giờ tăng ca', 'Số lượt đi muộn'];
    const rows = attendanceByDept.map((d) => [
      d.dept,
      d.headcount,
      Number(d.totalWorkDays.toFixed(2)),
      Number(d.totalOtHours.toFixed(2)),
      d.totalLate,
    ]);
    exportToExcel(`Bao_cao_Cham_cong_${monthStr}`, headers, rows, 'ChamCong');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Trung tâm Báo cáo Tổng hợp"
        subtitle="Xem tập trung toàn bộ báo cáo Nhân sự, Tổ chức, Tuyển dụng, Thử việc, Hợp đồng, Chấm công, Công ăn & Thuế TNCN tại một nơi duy nhất."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {companies.length > 0 && (
              <NativeSelect
                className="w-52 bg-card"
                value={selectedCompany}
                onChange={(e) => setSelectedCompany(e.target.value)}
                aria-label="Lọc báo cáo theo công ty"
              >
                <option value="">— Tất cả công ty —</option>
                {companies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            )}
            <Input
              type="month"
              value={monthStr}
              onChange={(e) => setMonthStr(e.target.value)}
              className="w-44 bg-card"
            />
            <Button variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
              <RefreshCw className={`size-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
              Cập nhật
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="hr-org" className="space-y-4">
        <TabsList className="flex h-auto flex-wrap justify-start gap-1 border border-border bg-card p-1">
          <TabsTrigger value="hr-org" className="gap-1.5">
            <Network className="size-4" />
            Nhân sự, Tổ chức & Tuyển dụng
          </TabsTrigger>
          <TabsTrigger value="attendance" className="gap-1.5">
            <CalendarRange className="size-4" />
            Báo cáo Chấm công ({month}/{year})
          </TabsTrigger>
          <TabsTrigger value="meal-payroll" className="gap-1.5">
            <Utensils className="size-4" />
            Công ăn & Quỹ lương ({month}/{year})
          </TabsTrigger>
          <TabsTrigger value="specialized" className="gap-1.5">
            <BarChart3 className="size-4" />
            Báo cáo chuyên sâu (Thuế, P2)
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: HR, Org, Recruitment, Probation, Contracts */}
        <TabsContent value="hr-org" className="space-y-4">
          {/* Summary KPI Grid (ONLY lives here in Reports Center!) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Đơn vị tổ chức</div>
                <div className="mt-1 text-2xl font-bold">{orgData?.stats.totalUnits ?? 0}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Vị trí / Kiêm nhiệm</div>
                <div className="mt-1 text-2xl font-bold">
                  {orgData?.stats.totalPositions ?? 0}
                  <span className="ml-1 text-sm font-medium text-indigo-600">
                    ({orgData?.stats.concurrentAssignments ?? 0} KN)
                  </span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Nhân sự hiệu lực</div>
                <div className="mt-1 text-2xl font-bold text-emerald-700">
                  {orgData?.stats.activeAssignments ?? 0}
                </div>
              </CardContent>
            </Card>
            <Card className={vacantHeadUnits.length > 0 ? 'border-amber-300 bg-amber-50/40' : ''}>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Đơn vị trống lãnh đạo</div>
                <div className="mt-1 text-2xl font-bold text-amber-700">{vacantHeadUnits.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Tuyển dụng / CV</div>
                <div className="mt-1 text-2xl font-bold text-indigo-700">
                  {openings.length} / {candidates.length}
                </div>
              </CardContent>
            </Card>
            <Card
              className={
                (alerts?.counts.expiringProbations || 0) + (alerts?.counts.expiringContracts || 0) > 0
                  ? 'border-red-300 bg-red-50/40'
                  : ''
              }
            >
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Cảnh báo TV / HĐ</div>
                <div className="mt-1 text-2xl font-bold text-red-700">
                  {alerts?.counts.expiringProbations ?? 0} / {alerts?.counts.expiringContracts ?? 0}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Probation & Contract Expiry Alerts */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ClipboardCheck className="size-4 text-amber-600" />
                  Cảnh báo Thử việc (≤15 ngày) & Hợp đồng (≤30 ngày)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {(alerts?.expiringProbations?.length || 0) === 0 &&
                (alerts?.expiringContracts?.length || 0) === 0 ? (
                  <div className="py-4 text-center text-muted-foreground">
                    Không có hồ sơ thử việc hoặc hợp đồng nào sắp hết hạn.
                  </div>
                ) : (
                  <>
                    {alerts?.expiringProbations?.map((p) => (
                      <div
                        key={`prob-${p.id}`}
                        className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold">
                            [Thử việc] {p.employeeName} ({p.employeeCode})
                          </div>
                          <div className="text-muted-foreground">
                            {p.positionTitle || '—'} • {p.orgUnitName || '—'}
                          </div>
                        </div>
                        <Badge variant="outline" className="border-amber-300 text-amber-800">
                          Hạn: {p.endDate} ({p.daysRemaining} ngày)
                        </Badge>
                      </div>
                    ))}
                    {alerts?.expiringContracts?.map((c) => (
                      <div
                        key={`ct-${c.id}`}
                        className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50/50 px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold">
                            [Hợp đồng] {c.employeeName} ({c.employeeCode})
                          </div>
                          <div className="text-muted-foreground">
                            {c.contractNumber} ({c.contractType})
                          </div>
                        </div>
                        <Badge variant="outline" className="border-red-300 text-red-700">
                          Hết hạn: {c.endDate} ({c.daysRemaining} ngày)
                        </Badge>
                      </div>
                    ))}
                  </>
                )}
              </CardContent>
            </Card>

            {/* Recruitment Funnel */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Briefcase className="size-4 text-indigo-600" />
                  Báo cáo Phễu Tuyển dụng (CV Pipeline)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {candidateFunnel.map((f) => (
                    <div key={f.stage} className="rounded-lg border border-border bg-muted/30 p-2.5">
                      <div className="text-xs text-muted-foreground">{f.label}</div>
                      <div className="mt-0.5 text-xl font-bold">{f.count}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Org Distribution Table */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="text-base">Báo cáo Quân số & Lãnh đạo theo Cơ cấu Tổ chức</CardTitle>
                <CardDescription>
                  Thống kê chi tiết quân số trực tiếp, quân số toàn nhánh và tình trạng ghế lãnh đạo.
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={handleExportOrg}>
                <Download className="size-3.5 mr-1.5" />
                Xuất Excel
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Đơn vị</TableHead>
                      <TableHead>Loại</TableHead>
                      <TableHead className="text-right">NS trực tiếp</TableHead>
                      <TableHead className="text-right">Tổng nhánh</TableHead>
                      <TableHead className="text-right">Vị trí</TableHead>
                      <TableHead>Lãnh đạo đơn vị</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(orgData?.flat || []).map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">
                          {'— '.repeat(u.treeLevel)}
                          {u.name}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {UNIT_TYPE_LABELS[u.unitType]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">{u.directEmployeeCount}</TableCell>
                        <TableCell className="text-right font-semibold">{u.totalEmployeeCount}</TableCell>
                        <TableCell className="text-right">{u.positionCount}</TableCell>
                        <TableCell>
                          {u.headAssignees.length > 0 ? (
                            <span className="text-sm text-emerald-700 font-medium">
                              {u.headAssignees.map((a) => a.employeeName).join(', ')}
                            </span>
                          ) : u.headPositionId != null ? (
                            <span className="inline-flex items-center gap-1 text-xs text-amber-700">
                              <AlertTriangle className="size-3.5" /> Trống ghế
                            </span>
                          ) : (
                            '—'
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: Monthly Attendance Report */}
        <TabsContent value="attendance">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="text-base">
                  Báo cáo Tổng hợp Chấm công theo Phòng ban — Tháng {month}/{year}
                </CardTitle>
                <CardDescription>
                  Tổng hợp từ dữ liệu chấm công tháng ({monthlyAttendance.length} nhân sự).
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={handleExportAttendance} disabled={attendanceByDept.length === 0}>
                <Download className="size-3.5 mr-1.5" />
                Xuất Excel
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Phòng ban</TableHead>
                      <TableHead className="text-right">Quân số</TableHead>
                      <TableHead className="text-right">Tổng công</TableHead>
                      <TableHead className="text-right">Tổng giờ tăng ca</TableHead>
                      <TableHead className="text-right">Số lượt đi muộn</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attendanceByDept.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                          Chưa có dữ liệu tổng hợp công cho tháng {month}/{year}.
                        </TableCell>
                      </TableRow>
                    ) : (
                      attendanceByDept.map((d) => (
                        <TableRow key={d.dept}>
                          <TableCell className="font-medium">{d.dept}</TableCell>
                          <TableCell className="text-right">{d.headcount}</TableCell>
                          <TableCell className="text-right font-semibold">{d.totalWorkDays.toFixed(2)}</TableCell>
                          <TableCell className="text-right text-indigo-700">{d.totalOtHours.toFixed(1)}h</TableCell>
                          <TableCell className="text-right text-amber-700">{d.totalLate}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: Meal & Payroll Report */}
        <TabsContent value="meal-payroll">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="text-base">
                  Báo cáo Suất ăn & Chi phí Công ăn theo Phòng ban — Tháng {month}/{year}
                </CardTitle>
                <CardDescription>
                  Tổng hợp tự động từ Báo công ăn (đồng bộ cắt cơm từ DK Request).
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" asChild>
                  <Link to="/bao-cong-an">Chi tiết Báo công ăn</Link>
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <Link to="/bang-luong">Chi tiết Bảng lương</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Phòng ban</TableHead>
                      <TableHead className="text-right">Quân số</TableHead>
                      <TableHead className="text-right">Tổng suất ăn</TableHead>
                      <TableHead className="text-right">Tổng tiền ăn (VNĐ)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mealByDept.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                          Chưa có dữ liệu báo công ăn cho tháng {month}/{year}.
                        </TableCell>
                      </TableRow>
                    ) : (
                      mealByDept.map((m) => (
                        <TableRow key={m.dept}>
                          <TableCell className="font-medium">{m.dept}</TableCell>
                          <TableCell className="text-right">{m.headcount}</TableCell>
                          <TableCell className="text-right font-semibold">{m.totalMeals}</TableCell>
                          <TableCell className="text-right font-semibold text-emerald-700">
                            {m.totalAmount.toLocaleString('vi-VN')}đ
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: Specialized Reports Directory */}
        <TabsContent value="specialized">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card className="hover:border-primary/40 transition-colors">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileSpreadsheet className="size-5 text-emerald-600" />
                  Quyết toán Thuế TNCN & BHXH năm
                </CardTitle>
                <CardDescription>
                  Tổng hợp thu nhập chịu thuế, giảm trừ gia cảnh, thuế TNCN khấu trừ và đóng BHXH cả năm.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button size="sm" asChild>
                  <Link to="/bao-cao-thue">Mở báo cáo Thuế & BHXH →</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:border-primary/40 transition-colors">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Award className="size-5 text-indigo-600" />
                  Báo cáo Đánh giá Năng lực BM01_P2
                </CardTitle>
                <CardDescription>
                  Kết quả đánh giá khung năng lực P2, phân loại bậc lương P1/P2 và lịch sử đánh giá định kỳ.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button size="sm" asChild>
                  <Link to="/ngach-luong-p2">Mở báo cáo Năng lực P2 →</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:border-primary/40 transition-colors">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wallet className="size-5 text-amber-600" />
                  Bảng Thanh toán Lương tháng
                </CardTitle>
                <CardDescription>
                  Tổng hợp quỹ lương thực lĩnh, tăng ca, phụ cấp, bảo hiểm và xuất phiếu lương hàng loạt.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button size="sm" asChild>
                  <Link to="/bang-luong">Mở Bảng thanh toán lương →</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:border-primary/40 transition-colors">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileCheck2 className="size-5 text-sky-600" />
                  Báo cáo Hồ sơ & Hợp đồng Nhân sự
                </CardTitle>
                <CardDescription>
                  Tra cứu Hồ sơ 360°, hợp đồng lao động, giấy tờ số hóa và lịch sử biến động từng nhân sự.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button size="sm" asChild>
                  <Link to="/nhan-vien">Mở danh sách Nhân sự →</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
