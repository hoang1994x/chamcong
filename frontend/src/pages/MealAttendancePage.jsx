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
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Toast from '../components/Toast';
import useToast from '../hooks/useToast';
import { apiDelete, apiGet, apiPost, apiPut, thisMonthStr, todayStr } from '../api';
import { useAuth } from '../context/AuthContext';

const MEAL_SYMBOLS = [
  { value: '', label: 'Trống', desc: 'Chưa chấm' },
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
  '1': { bg: '#dcfce7', color: '#166534', fontWeight: 700 },
  CC: { bg: '#fef3c7', color: '#92400e', fontWeight: 700 },
  CĐ: { bg: '#e0e7ff', color: '#3730a3', fontWeight: 700 },
  N: { bg: '#f1f5f9', color: '#475569' },
  TS: { bg: '#fce7f3', color: '#9d174d', fontWeight: 600 },
  DS: { bg: '#fae8ff', color: '#86198f' },
  Ô: { bg: '#fee2e2', color: '#991b1b' },
  NG: { bg: '#fecaca', color: '#7f1d1d', fontWeight: 700 },
  C: { bg: '#dbeafe', color: '#1e40af', fontWeight: 600 },
};

function fmtVnd(n) {
  return Number(n || 0).toLocaleString('vi-VN');
}

export default function MealAttendancePage() {
  const { user, hasPermission } = useAuth();
  const { toasts, showToast } = useToast();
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
  const [departmentFilter, setDepartmentFilter] = useState('');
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
    if (activeTab === 'regimes') loadRegimes();
  }, [activeTab, loadRegimes]);

  const filteredRecords = useMemo(() => {
    const list = report?.records || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.employeeCode.toLowerCase().includes(q) ||
        r.employeeName.toLowerCase().includes(q) ||
        r.departmentName.toLowerCase().includes(q),
    );
  }, [report?.records, search]);

  const handleCellChange = async (employeeCode, day, symbol) => {
    if (!canEdit) return;
    try {
      await apiPut('/api/v1/meal/cell', {
        year,
        month,
        employeeCode,
        day,
        symbol,
        updatedBy: user?.employeeCode || user?.username || 'USER',
      });
      await loadReport();
    } catch (err) {
      showToast(`Lỗi lưu ô: ${err.message}`, 'error');
    }
  };

  const handleExtraCellChange = async (rowType, label, day, value) => {
    if (!canEdit) return;
    try {
      await apiPut('/api/v1/meal/extra-row', {
        year,
        month,
        rowType,
        label,
        day,
        value: String(value ?? ''),
      });
      await loadReport();
    } catch (err) {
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

  return (
    <div className="page">
      <Toast toasts={toasts} />
      <PageHeader
        title="Báo công ăn & Tiền ăn trưa"
        subtitle={`Tháng ${month}/${year} • Đồng bộ từ Chấm công, Đơn xin cắt cơm & Chế độ cắt cơm`}
        actions={
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="month"
              className="form-control"
              style={{ width: '160px' }}
              value={monthValue}
              onChange={(e) => setMonthValue(e.target.value)}
            />
            {canEdit && (
              <button
                className="btn btn-primary btn-sm"
                onClick={() => handleSyncFromAttendance(false)}
                disabled={syncing}
                title="Tự động điền từ Bảng chấm công, Đơn xin cắt cơm & Chế độ CĐ (giữ nguyên ô đã sửa tay)"
              >
                <RefreshCw size={14} className={syncing ? 'spin' : ''} />
                <span>{syncing ? 'Đang đồng bộ...' : 'Đồng bộ từ Chấm công'}</span>
              </button>
            )}
            <a href={exportUrl} className="btn btn-secondary btn-sm" download>
              <Download size={14} />
              <span>Xuất Excel</span>
            </a>
          </div>
        }
      />

      {/* Tabs */}
      <div className="nav-tabs" style={{ marginBottom: '16px' }}>
        <button
          className={`nav-tab ${activeTab === 'matrix' ? 'active' : ''}`}
          onClick={() => setActiveTab('matrix')}
        >
          <Utensils size={15} /> Bảng công ăn tháng
        </button>
        <button
          className={`nav-tab ${activeTab === 'cost' ? 'active' : ''}`}
          onClick={() => setActiveTab('cost')}
        >
          <Receipt size={15} /> Bảng kê tiền ăn & Đơn giá
        </button>
        <button
          className={`nav-tab ${activeTab === 'regimes' ? 'active' : ''}`}
          onClick={() => setActiveTab('regimes')}
        >
          <CalendarOff size={15} /> Chế độ cắt cơm ({activeRegimes.length})
        </button>
      </div>

      {activeTab === 'matrix' && (
        <div className="panel" style={{ padding: '16px' }}>
          {/* Filters & Legend */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              marginBottom: '12px',
            }}
          >
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                className="form-control"
                style={{ width: '200px' }}
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
              >
                <option value="">Tất cả phòng ban ({report?.departments?.length || 0})</option>
                {(report?.departments || []).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <div style={{ position: 'relative' }}>
                <Search
                  size={14}
                  style={{ position: 'absolute', left: '10px', top: '10px', color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  className="form-control"
                  style={{ paddingLeft: '30px', width: '220px' }}
                  placeholder="Tìm mã NV, họ tên..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', fontSize: '0.75rem' }}>
              {MEAL_SYMBOLS.filter((s) => s.value).map((s) => (
                <span
                  key={s.value}
                  style={{
                    padding: '2px 7px',
                    borderRadius: '4px',
                    background: SYMBOL_STYLE[s.value]?.bg || '#f1f5f9',
                    color: SYMBOL_STYLE[s.value]?.color || '#334155',
                    fontWeight: 600,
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
            <div className="table-responsive-box" style={{ maxHeight: '68vh', overflow: 'auto' }}>
              <table className="mini-table" style={{ fontSize: '0.78rem', borderCollapse: 'collapse' }}>
                <thead style={{ position: 'sticky', top: 0, zIndex: 3, background: '#f8fafc' }}>
                  <tr>
                    <th style={{ minWidth: '38px' }}>STT</th>
                    <th style={{ minWidth: '64px' }}>Mã NV</th>
                    <th style={{ minWidth: '165px', textAlign: 'left' }}>Họ và tên</th>
                    <th style={{ minWidth: '90px', textAlign: 'left' }}>Phòng ban</th>
                    {(report?.daysMeta || []).map((d) => (
                      <th
                        key={d.day}
                        style={{
                          minWidth: '38px',
                          textAlign: 'center',
                          background: d.isSunday ? '#fef2f2' : undefined,
                          color: d.isSunday ? '#b91c1c' : undefined,
                        }}
                      >
                        <div>{d.day}</div>
                        <div style={{ fontSize: '0.68rem', fontWeight: 400 }}>{d.weekday}</div>
                      </th>
                    ))}
                    <th style={{ minWidth: '58px', background: '#dcfce7' }}>Công ăn</th>
                    <th style={{ minWidth: '52px' }}>Nghỉ</th>
                    <th style={{ minWidth: '52px' }}>TS/DS</th>
                    <th style={{ minWidth: '46px' }}>Ốm</th>
                    <th style={{ minWidth: '46px' }}>NG</th>
                    <th style={{ minWidth: '50px' }}>Khác</th>
                    <th style={{ minWidth: '50px', background: '#fef3c7' }}>CC</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((r) => (
                    <tr key={r.employeeCode}>
                      <td style={{ textAlign: 'center' }}>{r.stt}</td>
                      <td style={{ fontWeight: 600 }}>{r.employeeCode}</td>
                      <td style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>{r.employeeName}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{r.departmentName}</td>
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
                                style={{
                                  width: '100%',
                                  border: 'none',
                                  background: 'transparent',
                                  textAlign: 'center',
                                  fontSize: '0.75rem',
                                  fontWeight: st.fontWeight || 500,
                                  color: st.color || 'inherit',
                                  cursor: 'pointer',
                                  padding: '2px 0',
                                }}
                              >
                                {MEAL_SYMBOLS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label || '-'}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              val
                            )}
                          </td>
                        );
                      })}
                      <td style={{ textAlign: 'center', fontWeight: 700, background: '#f0fdf4', color: '#166534' }}>
                        {r.mealCount}
                      </td>
                      <td style={{ textAlign: 'center' }}>{r.totalLeaveCount}</td>
                      <td style={{ textAlign: 'center' }}>{r.tsDsCount}</td>
                      <td style={{ textAlign: 'center' }}>{r.sickCount}</td>
                      <td style={{ textAlign: 'center' }}>{r.stopWorkCount}</td>
                      <td style={{ textAlign: 'center' }}>{r.otherLeaveCount}</td>
                      <td style={{ textAlign: 'center', background: '#fffbeb', fontWeight: 600 }}>
                        {r.cutMealCount}
                      </td>
                    </tr>
                  ))}

                  {/* Dòng ngoài biên chế: Thời vụ, Sinh viên, Khách */}
                  {(report?.guestRows || []).map((g) => (
                    <tr key={g.label} style={{ background: '#f8fafc' }}>
                      <td></td>
                      <td></td>
                      <td style={{ fontWeight: 700, fontStyle: 'italic' }}>{g.label}</td>
                      <td>Ngoài BC</td>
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
                                width: '34px',
                                textAlign: 'center',
                                border: '1px solid #e2e8f0',
                                borderRadius: '3px',
                                fontSize: '0.74rem',
                                padding: '1px',
                              }}
                            />
                          ) : (
                            g.days[d.day] || ''
                          )}
                        </td>
                      ))}
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>{g.total}</td>
                      <td colSpan={6}></td>
                    </tr>
                  ))}

                  {/* Dòng TỔNG */}
                  <tr style={{ background: '#dcfce7', fontWeight: 700 }}>
                    <td colSpan={4} style={{ textAlign: 'right', paddingRight: '10px' }}>
                      TỔNG SUẤT ĂN TRONG NGÀY
                    </td>
                    {(report?.daysMeta || []).map((d) => (
                      <td key={d.day} style={{ textAlign: 'center', color: '#166534' }}>
                        {report?.dailyTotals?.[d.day] || 0}
                      </td>
                    ))}
                    <td style={{ textAlign: 'center', fontSize: '0.88rem', color: '#14532d' }}>
                      {report?.grandTotalMeals || 0}
                    </td>
                    <td colSpan={6}></td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'cost' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px' }}>
          {/* Form cấu hình đơn giá thủ công */}
          <div className="panel">
            <div className="panel-title">Cài đặt đơn giá suất ăn (Tháng {month}/{year})</div>
            <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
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
                  Có thể thay đổi thủ công theo từng tháng (VD: 25.000đ hoặc 30.000đ).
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
                  <Save size={15} /> {savingSettings ? 'Đang lưu...' : 'Lưu đơn giá tháng'}
                </button>
              )}
            </form>
          </div>

          {/* Bảng kê chi tiết tiền ăn */}
          <div className="panel" style={{ gridColumn: 'span 2' }}>
            <div className="panel-title">
              BẢNG KÊ CHI TIẾT TIỀN ĂN THÁNG {String(month).padStart(2, '0')} NĂM {year}
            </div>
            {report?.costSummary ? (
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
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {fmtVnd(report.costSummary.dkpMeals)}
                      </td>
                      <td style={{ textAlign: 'right' }}>{fmtVnd(report.costSummary.unitPrice)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {fmtVnd(report.costSummary.dkpSubtotal)}
                      </td>
                    </tr>
                    <tr>
                      <td>Khách / Sinh viên / Thời vụ</td>
                      <td>Suất</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {fmtVnd(report.costSummary.guestMeals)}
                      </td>
                      <td style={{ textAlign: 'right' }}>{fmtVnd(report.costSummary.unitPrice)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {fmtVnd(report.costSummary.guestSubtotal)}
                      </td>
                    </tr>
                    <tr style={{ background: '#f8fafc', fontWeight: 700 }}>
                      <td colSpan={2}>Tổng tiền hàng</td>
                      <td style={{ textAlign: 'right' }}>{fmtVnd(report.costSummary.totalMeals)}</td>
                      <td></td>
                      <td style={{ textAlign: 'right' }}>{fmtVnd(report.costSummary.totalSubtotal)}</td>
                    </tr>
                    <tr>
                      <td colSpan={4}>Thuế GTGT (VAT {report.costSummary.vatPercent}%)</td>
                      <td style={{ textAlign: 'right' }}>{fmtVnd(report.costSummary.vatAmount)}</td>
                    </tr>
                    <tr style={{ background: '#dcfce7', fontWeight: 800, fontSize: '1rem' }}>
                      <td colSpan={4}>TỔNG THANH TOÁN</td>
                      <td style={{ textAlign: 'right', color: '#166534' }}>
                        {fmtVnd(report.costSummary.totalPayment)} đ
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={5} style={{ fontStyle: 'italic', color: '#334155' }}>
                        <strong>Bằng chữ:</strong> {report.costSummary.amountInWords}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="panel-empty">Chưa có dữ liệu</div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'regimes' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px' }}>
          {canEdit && (
            <div className="panel">
              <div className="panel-title">Thêm nhân viên hưởng chế độ cắt cơm (CĐ)</div>
              <form onSubmit={handleSaveRegime} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">Mã nhân viên</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: 0733"
                    className="form-control"
                    value={regimeForm.employeeCode}
                    onChange={(e) => setRegimeForm({ ...regimeForm, employeeCode: e.target.value })}
                  />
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
                    className="form-control"
                    value={regimeForm.note}
                    onChange={(e) => setRegimeForm({ ...regimeForm, note: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={savingRegime}>
                  <Plus size={15} /> {savingRegime ? 'Đang lưu...' : 'Thêm chế độ cắt cơm'}
                </button>
              </form>
            </div>
          )}

          <div className="panel" style={{ gridColumn: 'span 2' }}>
            <div className="panel-title">Đang hưởng chế độ cắt cơm ({activeRegimes.length})</div>
            <div className="table-responsive-box" style={{ marginBottom: '20px' }}>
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
                    {canEdit && <th></th>}
                  </tr>
                </thead>
                <tbody>
                  {activeRegimes.length === 0 ? (
                    <tr>
                      <td colSpan={canEdit ? 8 : 7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                        Không có nhân viên nào đang hưởng chế độ cắt cơm.
                      </td>
                    </tr>
                  ) : (
                    activeRegimes.map((rg) => (
                      <tr key={rg.id}>
                        <td style={{ fontWeight: 600 }}>{rg.employeeCode}</td>
                        <td>{rg.employeeName}</td>
                        <td>{rg.departmentName}</td>
                        <td>{rg.reason}</td>
                        <td>{rg.startDate}</td>
                        <td>{rg.endDate}</td>
                        <td>{rg.note}</td>
                        {canEdit && (
                          <td>
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ color: 'var(--danger)' }}
                              onClick={() => handleDeleteRegime(rg.id)}
                              title="Xóa"
                            >
                              <Trash2 size={13} />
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
                  <table className="mini-table" style={{ opacity: 0.8 }}>
                    <thead>
                      <tr>
                        <th>Mã NV</th>
                        <th>Họ tên</th>
                        <th>Bộ phận</th>
                        <th>Lý do</th>
                        <th>Từ ngày</th>
                        <th>Đến ngày</th>
                        {canEdit && <th></th>}
                      </tr>
                    </thead>
                    <tbody>
                      {expiredRegimes.map((rg) => (
                        <tr key={rg.id}>
                          <td>{rg.employeeCode}</td>
                          <td>{rg.employeeName}</td>
                          <td>{rg.departmentName}</td>
                          <td>{rg.reason}</td>
                          <td>{rg.startDate}</td>
                          <td>{rg.endDate}</td>
                          {canEdit && (
                            <td>
                              <button
                                className="btn btn-secondary btn-sm"
                                style={{ color: 'var(--danger)' }}
                                onClick={() => handleDeleteRegime(rg.id)}
                              >
                                <Trash2 size={13} />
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
