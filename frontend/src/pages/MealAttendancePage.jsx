import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Utensils,
  RefreshCw,
  Download,
  Receipt,
  CalendarOff,
  Plus,
  Trash2,
  Save,
  Search,
  Users,
  Wallet,
  BadgeDollarSign,
  CheckCircle2,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import KpiCard from '../components/KpiCard';
import Toast from '../components/Toast';
import useToast from '../hooks/useToast';
import { apiDelete, apiGet, apiPost, apiPut, thisMonthStr, todayStr } from '../api';
import { useAuth } from '../context/AuthContext';

const MEAL_SYMBOLS = [
  { value: '', label: '—', desc: 'Chưa chấm' },
  { value: '1', label: '1', desc: 'Có ăn trưa' },
  { value: 'CC', label: 'CC', desc: 'Cắt cơm' },
  { value: 'CĐ', label: 'CĐ', desc: 'Chế độ cắt cơm' },
  { value: 'N', label: 'N', desc: 'Nghỉ khác' },
  { value: 'TS', label: 'TS', desc: 'Nghỉ thai sản' },
  { value: 'DS', label: 'DS', desc: 'Nghỉ dưỡng sức' },
  { value: 'Ô', label: 'Ô', desc: 'Nghỉ ốm' },
  { value: 'NG', label: 'NG', desc: 'Ngừng việc' },
  { value: 'C', label: 'C', desc: 'Công tác' },
];

const SYMBOL_STYLE = {
  '1': { bg: '#dcfce7', color: '#14532d', fontWeight: 700 },
  CC: { bg: '#fef3c7', color: '#78350f', fontWeight: 700 },
  CĐ: { bg: '#dbeafe', color: '#1e3a8a', fontWeight: 700 },
  N: { bg: '#f1f5f9', color: '#334155', fontWeight: 600 },
  TS: { bg: '#fce7f3', color: '#831843', fontWeight: 700 },
  DS: { bg: '#f3e8ff', color: '#581c87', fontWeight: 600 },
  Ô: { bg: '#fee2e2', color: '#7f1d1d', fontWeight: 600 },
  NG: { bg: '#fecaca', color: '#7f1d1d', fontWeight: 700 },
  C: { bg: '#e0f2fe', color: '#0c4a6e', fontWeight: 700 },
};

function recalculateReportTotals(next) {
  const daysInMonth = next.daysInMonth || (next.daysMeta?.length ?? 31);
  const dailyTotals = {};
  for (let d = 1; d <= daysInMonth; d++) dailyTotals[d] = 0;

  let dkpMeals = 0;
  const records = (next.records || []).map((rec) => {
    let mealCount = 0;
    let tsDsCount = 0;
    let sickCount = 0;
    let stopWorkCount = 0;
    let otherLeaveCount = 0;
    let cutMealCount = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const up = String(rec.days?.[d] || '').trim().toUpperCase();
      if (up === '1') {
        mealCount += 1;
        dailyTotals[d] += 1;
        dkpMeals += 1;
      } else if (up === 'TS' || up === 'DS') tsDsCount += 1;
      else if (up === 'Ô' || up === 'O') sickCount += 1;
      else if (up === 'NG') stopWorkCount += 1;
      else if (up === 'N') otherLeaveCount += 1;
      else if (up === 'CC') cutMealCount += 1;
    }

    return {
      ...rec,
      mealCount,
      tsDsCount,
      sickCount,
      stopWorkCount,
      otherLeaveCount,
      cutMealCount,
      totalLeaveCount: tsDsCount + sickCount + stopWorkCount + otherLeaveCount,
    };
  });

  let guestMeals = 0;
  const guestRows = (next.guestRows || []).map((g) => {
    let sum = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const v = Number(g.days?.[d] || 0);
      if (!Number.isNaN(v) && v > 0) {
        sum += v;
        dailyTotals[d] += v;
        guestMeals += v;
      }
    }
    return { ...g, total: sum };
  });

  const grandTotalMeals = dkpMeals + guestMeals;
  const unitPrice = Number(next.settings?.unitPrice ?? next.costSummary?.unitPrice ?? 30000);
  const vatPercent = Number(next.settings?.vatPercent ?? next.costSummary?.vatPercent ?? 8);
  const dkpSubtotal = dkpMeals * unitPrice;
  const guestSubtotal = guestMeals * unitPrice;
  const totalSubtotal = dkpSubtotal + guestSubtotal;
  const vatAmount = Math.round((totalSubtotal * vatPercent) / 100);
  const totalPayment = totalSubtotal + vatAmount;

  return {
    ...next,
    records,
    guestRows,
    dailyTotals,
    grandTotalMeals,
    costSummary: {
      ...(next.costSummary || {}),
      dkpMeals,
      guestMeals,
      totalMeals: grandTotalMeals,
      unitPrice,
      vatPercent,
      dkpSubtotal,
      guestSubtotal,
      totalSubtotal,
      vatAmount,
      totalPayment,
    },
  };
}

function fmtVnd(n) {
  return Number(n || 0).toLocaleString('vi-VN');
}

export default function MealAttendancePage() {
  const { user, hasPermission, getScopedDepartments } = useAuth();
  const scopedDepts = getScopedDepartments('meal_attendance');
  const scopeDeptSet = useMemo(
    () => (Array.isArray(scopedDepts) ? new Set(scopedDepts.map((d) => String(d || '').trim().toLowerCase())) : null),
    [scopedDepts],
  );
  const singleScopeDept = Array.isArray(scopedDepts) && scopedDepts.length === 1 ? scopedDepts[0] : null;
  const { toasts, showToast } = useToast();
  const canViewMatrix = hasPermission?.('meal_attendance.matrix', 'view') ?? true;
  const canViewCost = hasPermission?.('meal_attendance.cost', 'view') ?? true;
  const canViewRegimes = hasPermission?.('meal_attendance.regimes', 'view') ?? true;
  const visibleMealTabs = useMemo(() => {
    const t = [];
    if (canViewMatrix) t.push('matrix');
    if (canViewCost) t.push('cost');
    if (canViewRegimes) t.push('regimes');
    return t.length > 0 ? t : ['matrix'];
  }, [canViewMatrix, canViewCost, canViewRegimes]);

  const canEdit =
    hasPermission?.('meal_attendance', 'edit') ||
    hasPermission?.('meal_attendance', 'create') ||
    user?.role === 'admin' ||
    user?.role === 'hr';

  const [monthValue, setMonthValue] = useState(thisMonthStr());
  const [year, month] = useMemo(() => {
    const [y, m] = monthValue.split('-').map(Number);
    return [y || new Date().getFullYear(), m || new Date().getMonth() + 1];
  }, [monthValue]);

  const [activeTab, setActiveTab] = useState('matrix'); // 'matrix' | 'cost' | 'regimes'
  useEffect(() => {
    if (!visibleMealTabs.includes(activeTab)) {
      setActiveTab(visibleMealTabs[0]);
    }
  }, [visibleMealTabs, activeTab]);
  const [departmentFilter, setDepartmentFilter] = useState(singleScopeDept || '');
  useEffect(() => {
    if (singleScopeDept) setDepartmentFilter(singleScopeDept);
  }, [singleScopeDept]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [report, setReport] = useState(null);

  // Settings form
  const [unitPrice, setUnitPrice] = useState(30000);
  const [vatPercent, setVatPercent] = useState(8);
  const [savingSettings, setSavingSettings] = useState(false);

  // Cut regimes
  const [regimes, setRegimes] = useState([]);
  const [regimeForm, setRegimeForm] = useState({
    employeeCode: '',
    reason: '',
    startDate: todayStr(),
    endDate: todayStr(),
    note: '',
  });
  const [savingRegime, setSavingRegime] = useState(false);

  const loadReport = useCallback(async () => {
    try {
      setLoading(true);
      const q = new URLSearchParams({ year: String(year), month: String(month) });
      if (departmentFilter) q.set('department', departmentFilter);
      const res = await apiGet(`/api/v1/meal/report?${q.toString()}`);
      setReport(res);
      if (res?.settings) {
        setUnitPrice(res.settings.unitPrice);
        setVatPercent(res.settings.vatPercent);
      }
    } catch (err) {
      showToast(`Lỗi tải báo công ăn: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [year, month, departmentFilter, showToast]);

  const loadRegimes = useCallback(async () => {
    try {
      const res = await apiGet('/api/v1/meal/cut-regimes');
      setRegimes(res || []);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  useEffect(() => {
    loadRegimes();
  }, [loadRegimes]);

  const availableDepartments = useMemo(() => {
    if (Array.isArray(scopedDepts) && scopedDepts.length > 0) return scopedDepts;
    return report?.departments || [];
  }, [scopedDepts, report?.departments]);

  const filteredRecords = useMemo(() => {
    let list = report?.records || [];
    if (scopeDeptSet) {
      list = list.filter((r) => {
        const dept = String(r.departmentName || '').trim().toLowerCase();
        const isSelf = user?.employeeCode && r.employeeCode === user.employeeCode;
        return scopeDeptSet.has(dept) || isSelf;
      });
    }
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.employeeCode.toLowerCase().includes(q) ||
        r.employeeName.toLowerCase().includes(q) ||
        r.departmentName.toLowerCase().includes(q),
    );
  }, [report?.records, search, scopeDeptSet, user?.employeeCode]);

  const handleCellChange = async (employeeCode, day, symbol) => {
    if (!canEdit) return;
    const prevReport = report;
    const normalized = String(symbol || '').trim().toUpperCase();

    setReport((curr) => {
      if (!curr) return curr;
      const records = (curr.records || []).map((r) =>
        r.employeeCode === employeeCode
          ? { ...r, days: { ...r.days, [day]: normalized } }
          : r,
      );
      return recalculateReportTotals({ ...curr, records });
    });

    try {
      await apiPut('/api/v1/meal/cell', {
        year,
        month,
        employeeCode,
        day,
        symbol: normalized,
        updatedBy: user?.employeeCode || user?.username || 'USER',
      });
    } catch (err) {
      setReport(prevReport);
      showToast(`Lỗi lưu ô: ${err.message}`, 'error');
    }
  };

  const handleExtraCellChange = async (rowType, label, day, value) => {
    if (!canEdit) return;
    const prevReport = report;
    const nextVal = String(value ?? '').trim();

    if (rowType === 'GUEST') {
      setReport((curr) => {
        if (!curr) return curr;
        const guestRows = (curr.guestRows || []).map((g) =>
          g.label === label
            ? { ...g, days: { ...g.days, [day]: nextVal } }
            : g,
        );
        return recalculateReportTotals({ ...curr, guestRows });
      });
    }

    try {
      await apiPut('/api/v1/meal/extra-row', {
        year,
        month,
        rowType,
        label,
        day,
        value: nextVal,
      });
    } catch (err) {
      setReport(prevReport);
      showToast(`Lỗi lưu dòng ngoài biên chế: ${err.message}`, 'error');
    }
  };

  const handleSyncFromAttendance = async (overwriteManual = false) => {
    if (!canEdit) return;
    try {
      setSyncing(true);
      const res = await apiPost('/api/v1/meal/sync-from-attendance', {
        year,
        month,
        overwriteManual,
      });
      showToast(res.message || 'Đồng bộ công ăn thành công!', 'success');
      await loadReport();
    } catch (err) {
      showToast(`Lỗi đồng bộ: ${err.message}`, 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    try {
      setSavingSettings(true);
      await apiPut('/api/v1/meal/settings', {
        year,
        month,
        unitPrice: Number(unitPrice),
        vatPercent: Number(vatPercent),
      });
      showToast('Đã lưu đơn giá suất ăn & VAT!', 'success');
      await loadReport();
    } catch (err) {
      showToast(`Lỗi lưu đơn giá: ${err.message}`, 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveRegime = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    try {
      setSavingRegime(true);
      await apiPost('/api/v1/meal/cut-regimes', regimeForm);
      showToast('Đã lưu chế độ cắt cơm!', 'success');
      setRegimeForm({
        employeeCode: '',
        reason: '',
        startDate: todayStr(),
        endDate: todayStr(),
        note: '',
      });
      await loadRegimes();
      await loadReport();
    } catch (err) {
      showToast(`Lỗi lưu chế độ cắt cơm: ${err.message}`, 'error');
    } finally {
      setSavingRegime(false);
    }
  };

  const handleDeleteRegime = async (id) => {
    if (!canEdit) return;
    try {
      await apiDelete(`/api/v1/meal/cut-regimes/${id}`);
      showToast('Đã xóa chế độ cắt cơm!', 'success');
      await loadRegimes();
      await loadReport();
    } catch (err) {
      showToast(`Lỗi xóa: ${err.message}`, 'error');
    }
  };

  const today = todayStr();
  const activeRegimes = regimes.filter((r) => r.endDate >= today);
  const expiredRegimes = regimes.filter((r) => r.endDate < today);

  const exportUrl = `/api/v1/meal/export?year=${year}&month=${month}${
    departmentFilter ? `&department=${encodeURIComponent(departmentFilter)}` : ''
  }`;

  const cost = report?.costSummary;

  return (
    <div className="page">
      <Toast toasts={toasts} />
      <PageHeader
        title="Báo công ăn & Tiền ăn trưa"
        subtitle={`Tháng ${String(month).padStart(2, '0')}/${year} • Đồng bộ từ Bảng chấm công, Đơn xin cắt cơm & Chế độ CĐ`}
        actions={
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="month"
              className="form-control"
              style={{ width: '165px' }}
              value={monthValue}
              onChange={(e) => setMonthValue(e.target.value)}
              aria-label="Chọn tháng báo công ăn"
            />
            {canEdit && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handleSyncFromAttendance(false)}
                disabled={syncing}
                title="Tự động điền từ Bảng chấm công, Đơn xin cắt cơm & Chế độ CĐ (giữ nguyên ô đã sửa tay)"
              >
                <RefreshCw size={15} className={syncing ? 'spin' : ''} aria-hidden="true" />
                <span>{syncing ? 'Đang đồng bộ...' : 'Đồng bộ từ Chấm công'}</span>
              </button>
            )}
            <a href={exportUrl} className="btn btn-secondary btn-sm" download>
              <Download size={15} aria-hidden="true" />
              <span>Xuất Excel</span>
            </a>
          </div>
        }
      />

      {/* KPI Summary Strip (Data-Dense Dashboard) */}
      <div className="kpi-grid" style={{ marginBottom: '18px' }}>
        <KpiCard
          label="Tổng suất ăn tháng"
          value={fmtVnd(cost?.totalMeals || 0)}
          hint={`DKP: ${fmtVnd(cost?.dkpMeals || 0)} • Khách/TV: ${fmtVnd(cost?.guestMeals || 0)}`}
          icon={Utensils}
          tone="blue"
        />
        <KpiCard
          label="Nhân sự báo ăn"
          value={report?.records?.length ?? 0}
          hint={`${report?.departments?.length || 0} phòng ban`}
          icon={Users}
          tone="green"
        />
        <KpiCard
          label="Đơn giá / VAT"
          value={`${fmtVnd(cost?.unitPrice || unitPrice)}đ`}
          hint={`Thuế GTGT: ${cost?.vatPercent ?? vatPercent}%`}
          icon={BadgeDollarSign}
          tone="orange"
        />
        <KpiCard
          label="Tổng thanh toán (có VAT)"
          value={`${fmtVnd(cost?.totalPayment || 0)}đ`}
          hint={`Tiền hàng: ${fmtVnd(cost?.totalSubtotal || 0)}đ`}
          icon={Wallet}
          tone="teal"
        />
      </div>

      {/* Standard Navigation Tabs matching app design system */}
      <div className="nav-tabs" role="tablist" style={{ marginBottom: '18px' }}>
        {canViewMatrix && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'matrix'}
            className={`tab-btn ${activeTab === 'matrix' ? 'active' : ''}`}
            onClick={() => setActiveTab('matrix')}
          >
            <Utensils size={16} aria-hidden="true" />
            <span>Bảng công ăn tháng</span>
          </button>
        )}
        {canViewCost && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cost'}
            className={`tab-btn ${activeTab === 'cost' ? 'active' : ''}`}
            onClick={() => setActiveTab('cost')}
          >
            <Receipt size={16} aria-hidden="true" />
            <span>Bảng kê tiền ăn & Đơn giá</span>
          </button>
        )}
        {canViewRegimes && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'regimes'}
            className={`tab-btn ${activeTab === 'regimes' ? 'active' : ''}`}
            onClick={() => setActiveTab('regimes')}
          >
            <CalendarOff size={16} aria-hidden="true" />
            <span>Chế độ cắt cơm ({activeRegimes.length})</span>
          </button>
        )}
      </div>

      {/* TAB 1: MATRIX */}
      {activeTab === 'matrix' && (
        <div className="panel" style={{ padding: '16px 18px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              marginBottom: '14px',
            }}
          >
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                className="form-control"
                style={{ width: '215px' }}
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                disabled={Boolean(singleScopeDept)}
                aria-label="Lọc theo phòng ban"
              >
                {!singleScopeDept && (
                  <option value="">Tất cả phòng ban ({availableDepartments.length})</option>
                )}
                {availableDepartments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <div style={{ position: 'relative' }}>
                <Search
                  size={15}
                  aria-hidden="true"
                  style={{ position: 'absolute', left: '10px', top: '10px', color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  className="form-control"
                  style={{ paddingLeft: '32px', width: '230px' }}
                  placeholder="Tìm mã NV, họ tên..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            {/* Compact Symbol Legend */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', fontSize: '0.75rem' }}>
              {MEAL_SYMBOLS.filter((s) => s.value).map((s) => (
                <span
                  key={s.value}
                  style={{
                    padding: '3px 8px',
                    borderRadius: '6px',
                    background: SYMBOL_STYLE[s.value]?.bg || '#f1f5f9',
                    color: SYMBOL_STYLE[s.value]?.color || '#334155',
                    fontWeight: 600,
                    border: '1px solid rgba(15,23,42,0.06)',
                  }}
                >
                  {s.label}: {s.desc}
                </span>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="panel-empty">Đang tải bảng công ăn...</div>
          ) : (
            <div
              className="table-responsive-box"
              style={{
                maxHeight: '66vh',
                overflow: 'auto',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              <table
                className="mini-table"
                style={{ fontSize: '0.78rem', borderCollapse: 'separate', borderSpacing: 0, width: '100%' }}
              >
                <thead style={{ position: 'sticky', top: 0, zIndex: 4, background: '#f8fafc' }}>
                  <tr>
                    <th
                      style={{
                        minWidth: '40px',
                        position: 'sticky',
                        left: 0,
                        zIndex: 5,
                        background: '#f8fafc',
                        borderRight: '1px solid #e2e8f0',
                      }}
                    >
                      STT
                    </th>
                    <th
                      style={{
                        minWidth: '64px',
                        position: 'sticky',
                        left: '40px',
                        zIndex: 5,
                        background: '#f8fafc',
                        borderRight: '1px solid #e2e8f0',
                      }}
                    >
                      Mã NV
                    </th>
                    <th
                      style={{
                        minWidth: '170px',
                        textAlign: 'left',
                        position: 'sticky',
                        left: '104px',
                        zIndex: 5,
                        background: '#f8fafc',
                        borderRight: '2px solid #cbd5e1',
                      }}
                    >
                      Họ và tên
                    </th>
                    <th style={{ minWidth: '100px', textAlign: 'left' }}>Phòng ban</th>
                    {(report?.daysMeta || []).map((d) => (
                      <th
                        key={d.day}
                        style={{
                          minWidth: '42px',
                          textAlign: 'center',
                          background: d.isSunday ? '#fef2f2' : '#f8fafc',
                          color: d.isSunday ? '#b91c1c' : undefined,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        <div>{d.day}</div>
                        <div style={{ fontSize: '0.68rem', fontWeight: 500, opacity: 0.85 }}>{d.weekday}</div>
                      </th>
                    ))}
                    <th style={{ minWidth: '62px', background: '#dcfce7', color: '#14532d' }}>Công ăn</th>
                    <th style={{ minWidth: '52px' }}>Nghỉ</th>
                    <th style={{ minWidth: '54px' }}>TS/DS</th>
                    <th style={{ minWidth: '46px' }}>Ốm</th>
                    <th style={{ minWidth: '46px' }}>NG</th>
                    <th style={{ minWidth: '50px' }}>Khác</th>
                    <th style={{ minWidth: '48px', background: '#fef3c7', color: '#78350f' }}>CC</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((r) => (
                    <tr key={r.employeeCode}>
                      <td
                        style={{
                          textAlign: 'center',
                          position: 'sticky',
                          left: 0,
                          zIndex: 2,
                          background: '#ffffff',
                          borderRight: '1px solid #e2e8f0',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {r.stt}
                      </td>
                      <td
                        style={{
                          fontWeight: 600,
                          position: 'sticky',
                          left: '40px',
                          zIndex: 2,
                          background: '#ffffff',
                          borderRight: '1px solid #e2e8f0',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {r.employeeCode}
                      </td>
                      <td
                        style={{
                          fontWeight: 500,
                          whiteSpace: 'nowrap',
                          position: 'sticky',
                          left: '104px',
                          zIndex: 2,
                          background: '#ffffff',
                          borderRight: '2px solid #cbd5e1',
                        }}
                      >
                        {r.employeeName}
                      </td>
                      <td style={{ whiteSpace: 'nowrap', color: '#475569' }}>{r.departmentName}</td>
                      {(report?.daysMeta || []).map((d) => {
                        const val = r.days[d.day] || '';
                        const st = SYMBOL_STYLE[val] || {};
                        return (
                          <td
                            key={d.day}
                            style={{
                              padding: '2px',
                              textAlign: 'center',
                              background: st.bg || (d.isSunday ? '#fff5f5' : undefined),
                              color: st.color,
                              fontWeight: st.fontWeight,
                            }}
                          >
                            {canEdit ? (
                              <select
                                value={val}
                                onChange={(e) => handleCellChange(r.employeeCode, d.day, e.target.value)}
                                aria-label={`${r.employeeName} ngày ${d.day}`}
                                style={{
                                  width: '100%',
                                  border: 'none',
                                  background: 'transparent',
                                  textAlign: 'center',
                                  fontSize: '0.75rem',
                                  fontWeight: st.fontWeight || 500,
                                  color: st.color || '#64748b',
                                  cursor: 'pointer',
                                  padding: '3px 0',
                                }}
                              >
                                {MEAL_SYMBOLS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              val
                            )}
                          </td>
                        );
                      })}
                      <td
                        style={{
                          textAlign: 'center',
                          fontWeight: 700,
                          background: '#f0fdf4',
                          color: '#14532d',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {r.mealCount}
                      </td>
                      <td style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{r.totalLeaveCount}</td>
                      <td style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{r.tsDsCount}</td>
                      <td style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{r.sickCount}</td>
                      <td style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{r.stopWorkCount}</td>
                      <td style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{r.otherLeaveCount}</td>
                      <td
                        style={{
                          textAlign: 'center',
                          background: '#fffbeb',
                          color: '#78350f',
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {r.cutMealCount}
                      </td>
                    </tr>
                  ))}

                  {/* Dòng ngoài biên chế: Thời vụ, Sinh viên, Khách */}
                  {(report?.guestRows || []).map((g) => (
                    <tr key={g.label} style={{ background: '#f8fafc' }}>
                      <td style={{ position: 'sticky', left: 0, background: '#f8fafc', zIndex: 2 }} />
                      <td style={{ position: 'sticky', left: '40px', background: '#f8fafc', zIndex: 2 }} />
                      <td
                        style={{
                          fontWeight: 700,
                          fontStyle: 'italic',
                          position: 'sticky',
                          left: '104px',
                          background: '#f8fafc',
                          borderRight: '2px solid #cbd5e1',
                          zIndex: 2,
                        }}
                      >
                        {g.label}
                      </td>
                      <td style={{ color: '#64748b' }}>Ngoài BC</td>
                      {(report?.daysMeta || []).map((d) => (
                        <td key={d.day} style={{ padding: '2px', textAlign: 'center' }}>
                          {canEdit ? (
                            <input
                              type="number"
                              min="0"
                              defaultValue={g.days[d.day] || ''}
                              onBlur={(e) => {
                                if (String(e.target.value) !== String(g.days[d.day] || '')) {
                                  handleExtraCellChange('GUEST', g.label, d.day, e.target.value);
                                }
                              }}
                              style={{
                                width: '36px',
                                textAlign: 'center',
                                border: '1px solid #cbd5e1',
                                borderRadius: '4px',
                                fontSize: '0.74rem',
                                padding: '2px',
                                background: '#ffffff',
                              }}
                            />
                          ) : (
                            g.days[d.day] || ''
                          )}
                        </td>
                      ))}
                      <td style={{ textAlign: 'center', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                        {g.total}
                      </td>
                      <td colSpan={6} />
                    </tr>
                  ))}

                  {/* Dòng TỔNG */}
                  <tr style={{ background: '#dcfce7', fontWeight: 700 }}>
                    <td
                      colSpan={3}
                      style={{
                        textAlign: 'right',
                        paddingRight: '12px',
                        position: 'sticky',
                        left: 0,
                        background: '#dcfce7',
                        borderRight: '2px solid #86efac',
                        zIndex: 2,
                        color: '#14532d',
                      }}
                    >
                      TỔNG SUẤT ĂN TRONG NGÀY
                    </td>
                    <td style={{ background: '#dcfce7' }} />
                    {(report?.daysMeta || []).map((d) => (
                      <td
                        key={d.day}
                        style={{ textAlign: 'center', color: '#14532d', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {report?.dailyTotals?.[d.day] || 0}
                      </td>
                    ))}
                    <td
                      style={{
                        textAlign: 'center',
                        fontSize: '0.9rem',
                        color: '#14532d',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {report?.grandTotalMeals || 0}
                    </td>
                    <td colSpan={6} />
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: COST & SETTINGS */}
      {activeTab === 'cost' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: '20px',
            alignItems: 'start',
          }}
        >
          <div className="panel">
            <div className="panel-title">Cài đặt đơn giá suất ăn (Tháng {month}/{year})</div>
            <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">Đơn giá mỗi suất ăn (VNĐ)</label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  required
                  disabled={!canEdit}
                  className="form-control"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(Number(e.target.value))}
                />
                <small style={{ color: 'var(--text-muted)' }}>
                  Có thể cài thủ công theo từng tháng (VD: 25.000đ hoặc 30.000đ).
                </small>
              </div>
              <div className="form-group">
                <label className="form-label">Thuế GTGT (VAT %)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  required
                  disabled={!canEdit}
                  className="form-control"
                  value={vatPercent}
                  onChange={(e) => setVatPercent(Number(e.target.value))}
                />
              </div>
              {canEdit && (
                <button type="submit" className="btn btn-primary" disabled={savingSettings}>
                  <Save size={15} aria-hidden="true" />
                  <span>{savingSettings ? 'Đang lưu...' : 'Lưu đơn giá tháng'}</span>
                </button>
              )}
            </form>
          </div>

          <div className="panel">
            <div className="panel-title">
              BẢNG KÊ CHI TIẾT TIỀN ĂN THÁNG {String(month).padStart(2, '0')} NĂM {year}
            </div>
            {cost ? (
              <div className="table-responsive-box">
                <table className="mini-table">
                  <thead>
                    <tr>
                      <th>Đơn vị / Nhóm</th>
                      <th>Đơn vị tính</th>
                      <th style={{ textAlign: 'right' }}>Số suất ăn trưa</th>
                      <th style={{ textAlign: 'right' }}>Đơn giá (đ)</th>
                      <th style={{ textAlign: 'right' }}>Thành tiền (đ)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <strong>DKP</strong> (Nhân viên chính thức)
                      </td>
                      <td>Suất</td>
                      <td style={{ textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVnd(cost.dkpMeals)}
                      </td>
                      <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVnd(cost.unitPrice)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVnd(cost.dkpSubtotal)}
                      </td>
                    </tr>
                    <tr>
                      <td>Khách / Sinh viên / Thời vụ</td>
                      <td>Suất</td>
                      <td style={{ textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVnd(cost.guestMeals)}
                      </td>
                      <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVnd(cost.unitPrice)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVnd(cost.guestSubtotal)}
                      </td>
                    </tr>
                    <tr style={{ background: '#f8fafc', fontWeight: 700 }}>
                      <td colSpan={2}>Tổng tiền hàng</td>
                      <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVnd(cost.totalMeals)}
                      </td>
                      <td />
                      <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVnd(cost.totalSubtotal)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={4}>Thuế GTGT (VAT {cost.vatPercent}%)</td>
                      <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVnd(cost.vatAmount)}
                      </td>
                    </tr>
                    <tr style={{ background: '#dcfce7', fontWeight: 800, fontSize: '0.98rem' }}>
                      <td colSpan={4} style={{ color: '#14532d' }}>
                        TỔNG THANH TOÁN
                      </td>
                      <td style={{ textAlign: 'right', color: '#14532d', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtVnd(cost.totalPayment)} đ
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={5} style={{ fontStyle: 'italic', color: '#334155', background: '#f8fafc' }}>
                        <strong>Bằng chữ:</strong> {cost.amountInWords}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="panel-empty">Chưa có dữ liệu bảng kê</div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CUT REGIMES */}
      {activeTab === 'regimes' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: '20px',
            alignItems: 'start',
          }}
        >
          {canEdit && (
            <div className="panel">
              <div className="panel-title">Thêm nhân viên hưởng chế độ cắt cơm (CĐ)</div>
              <form onSubmit={handleSaveRegime} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Mã nhân viên</label>
                  <input
                    type="text"
                    required
                    list="meal-employee-options"
                    placeholder="Nhập hoặc chọn mã NV (VD: 0733)"
                    className="form-control"
                    value={regimeForm.employeeCode}
                    onChange={(e) => setRegimeForm({ ...regimeForm, employeeCode: e.target.value })}
                  />
                  <datalist id="meal-employee-options">
                    {(report?.records || []).map((emp) => (
                      <option key={emp.employeeCode} value={emp.employeeCode}>
                        {emp.employeeName} — {emp.departmentName}
                      </option>
                    ))}
                  </datalist>
                </div>
                <div className="form-group">
                  <label className="form-label">Lý do được cắt cơm</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Giai đoạn thai sản / Chế độ con nhỏ"
                    className="form-control"
                    value={regimeForm.reason}
                    onChange={(e) => setRegimeForm({ ...regimeForm, reason: e.target.value })}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Từ ngày</label>
                    <input
                      type="date"
                      required
                      className="form-control"
                      value={regimeForm.startDate}
                      onChange={(e) => setRegimeForm({ ...regimeForm, startDate: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Đến ngày</label>
                    <input
                      type="date"
                      required
                      className="form-control"
                      value={regimeForm.endDate}
                      onChange={(e) => setRegimeForm({ ...regimeForm, endDate: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Ghi chú</label>
                  <input
                    type="text"
                    placeholder="VD: Nghỉ thai sản từ..."
                    className="form-control"
                    value={regimeForm.note}
                    onChange={(e) => setRegimeForm({ ...regimeForm, note: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={savingRegime}>
                  <Plus size={15} aria-hidden="true" />
                  <span>{savingRegime ? 'Đang lưu...' : 'Thêm chế độ cắt cơm'}</span>
                </button>
              </form>
            </div>
          )}

          <div className="panel">
            <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={17} style={{ color: '#16a34a' }} aria-hidden="true" />
              <span>Đang hưởng chế độ cắt cơm ({activeRegimes.length})</span>
            </div>
            <div className="table-responsive-box" style={{ marginBottom: expiredRegimes.length > 0 ? '20px' : 0 }}>
              <table className="mini-table">
                <thead>
                  <tr>
                    <th>Mã NV</th>
                    <th>Họ tên</th>
                    <th>Bộ phận</th>
                    <th>Lý do</th>
                    <th>Từ ngày</th>
                    <th>Đến ngày</th>
                    <th>Ghi chú</th>
                    {canEdit && <th style={{ width: '48px' }}></th>}
                  </tr>
                </thead>
                <tbody>
                  {activeRegimes.length === 0 ? (
                    <tr>
                      <td
                        colSpan={canEdit ? 8 : 7}
                        style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 12px' }}
                      >
                        Không có nhân viên nào đang hưởng chế độ cắt cơm.
                      </td>
                    </tr>
                  ) : (
                    activeRegimes.map((rg) => (
                      <tr key={rg.id}>
                        <td style={{ fontWeight: 600 }}>{rg.employeeCode}</td>
                        <td>{rg.employeeName || '—'}</td>
                        <td>{rg.departmentName || '—'}</td>
                        <td>{rg.reason}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{rg.startDate}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{rg.endDate}</td>
                        <td>{rg.note}</td>
                        {canEdit && (
                          <td>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ color: 'var(--danger)' }}
                              onClick={() => handleDeleteRegime(rg.id)}
                              title="Xóa chế độ cắt cơm"
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {expiredRegimes.length > 0 && (
              <>
                <div className="panel-title" style={{ color: 'var(--text-muted)' }}>
                  Đã hết thời gian hưởng ({expiredRegimes.length})
                </div>
                <div className="table-responsive-box">
                  <table className="mini-table" style={{ opacity: 0.85 }}>
                    <thead>
                      <tr>
                        <th>Mã NV</th>
                        <th>Họ tên</th>
                        <th>Bộ phận</th>
                        <th>Lý do</th>
                        <th>Từ ngày</th>
                        <th>Đến ngày</th>
                        {canEdit && <th style={{ width: '48px' }}></th>}
                      </tr>
                    </thead>
                    <tbody>
                      {expiredRegimes.map((rg) => (
                        <tr key={rg.id}>
                          <td>{rg.employeeCode}</td>
                          <td>{rg.employeeName || '—'}</td>
                          <td>{rg.departmentName || '—'}</td>
                          <td>{rg.reason}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>{rg.startDate}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>{rg.endDate}</td>
                          {canEdit && (
                            <td>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ color: 'var(--danger)' }}
                                onClick={() => handleDeleteRegime(rg.id)}
                                title="Xóa"
                              >
                                <Trash2 size={13} aria-hidden="true" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
