import React, { useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Factory, Lock, Save, Unlock, X, Zap } from 'lucide-react';
import { apiPost, apiPut } from '../api';

export default function MonthlyOtView({
  monthlyData,
  records,
  isLoading,
  onOpenModal,
  canEditOt = false,
  canLockOt = false,
  canUnlockOt = false,
  activeDepartment = '',
  onRefreshMonthly,
  onNotify,
}) {
  const [onlyWithOt, setOnlyWithOt] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ otHours: 0, sundayHours: 0, holidayHours: 0, note: '' });
  const [saving, setSaving] = useState(false);
  const [locking, setLocking] = useState(false);

  const daysMeta = monthlyData?.daysMeta || [];
  const otLocks = monthlyData?.otLocks || {};

  const lockKey = activeDepartment || 'ALL';
  const currentLock = otLocks[lockKey] || otLocks.ALL || { isLocked: false };
  const isMonthLocked = Boolean(currentLock?.isLocked);

  const rowsToShow = useMemo(() => {
    if (!records) return [];
    if (!onlyWithOt) return records;
    return records.filter((r) => {
      const total =
        Number(r.totalApprovedOtHours || 0) +
        Number(r.totalSundayHours || 0) +
        Number(r.totalHolidayHours || 0);
      return total > 0;
    });
  }, [records, onlyWithOt]);

  const { dayOtTotals, summaryStats } = useMemo(() => {
    const totals = {};
    daysMeta.forEach((d) => {
      totals[d.day] = 0;
    });

    let totalOt = 0;
    let totalSun = 0;
    let totalHol = 0;
    let otEmployeesCount = 0;

    rowsToShow.forEach((r) => {
      const empOt = Number(r.totalApprovedOtHours || 0);
      const empSun = Number(r.totalSundayHours || 0);
      const empHol = Number(r.totalHolidayHours || 0);
      totalOt += empOt;
      totalSun += empSun;
      totalHol += empHol;
      if (empOt + empSun + empHol > 0) otEmployeesCount++;

      daysMeta.forEach((d) => {
        const ds = r.days?.[d.day];
        if (!ds) return;
        const dayVal =
          Number(ds.otHours || 0) +
          Number(ds.sundayHours || 0) +
          Number(ds.holidayHours || 0);
        if (dayVal > 0) {
          totals[d.day] += dayVal;
        }
      });
    });

    return {
      dayOtTotals: totals,
      summaryStats: {
        totalOt: Number(totalOt.toFixed(2)),
        totalSun: Number(totalSun.toFixed(2)),
        totalHol: Number(totalHol.toFixed(2)),
        grandTotal: Number((totalOt + totalSun + totalHol).toFixed(2)),
        otEmployeesCount,
      },
    };
  }, [rowsToShow, daysMeta]);

  const isRowLocked = (deptName) => {
    if (otLocks.ALL?.isLocked) return true;
    if (deptName && otLocks[deptName]?.isLocked) return true;
    return false;
  };

  const handleCellClick = (emp, ds, dateStr) => {
    const targetDate = ds.date || dateStr;
    const rowLocked = isRowLocked(emp.departmentName);
    if (canEditOt && emp.isWorker && !rowLocked) {
      setEditTarget({ emp, ds: { ...ds, date: targetDate } });
      setEditForm({
        otHours: Number(ds.otHours || 0),
        sundayHours: Number(ds.sundayHours || 0),
        holidayHours: Number(ds.holidayHours || 0),
        note: ds.otNote || '',
      });
      return;
    }
    onOpenModal(emp.employeeName, emp.employeeCode, targetDate, ds.punchTimes || []);
  };

  const handleSaveOverride = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    try {
      setSaving(true);
      await apiPut('/api/v1/attendance-records/monthly-ot/override', {
        employeeCode: editTarget.emp.employeeCode,
        workDate: editTarget.ds.date,
        otHours: Number(editForm.otHours || 0),
        sundayHours: Number(editForm.sundayHours || 0),
        holidayHours: Number(editForm.holidayHours || 0),
        note: editForm.note,
      });
      onNotify?.(
        `Đã lưu giờ tăng ca ngày ${editTarget.ds.date} cho ${editTarget.emp.employeeName}`,
        'success',
      );
      setEditTarget(null);
      if (onRefreshMonthly) await onRefreshMonthly();
    } catch (err) {
      onNotify?.(`Lỗi lưu giờ OT: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLock = async (lock) => {
    if (!monthlyData?.month) return;
    try {
      setLocking(true);
      await apiPost('/api/v1/attendance-records/monthly-ot/lock', {
        month: monthlyData.month,
        departmentName: lockKey,
        lock,
      });
      onNotify?.(
        lock
          ? `Đã khóa chốt bảng tăng ca tháng ${monthlyData.month} (${lockKey === 'ALL' ? 'Toàn công ty' : lockKey})`
          : `Đã mở khóa bảng tăng ca tháng ${monthlyData.month}`,
        'success',
      );
      if (onRefreshMonthly) await onRefreshMonthly();
    } catch (err) {
      onNotify?.(`Lỗi cập nhật trạng thái khóa: ${err.message}`, 'error');
    } finally {
      setLocking(false);
    }
  };

  return (
    <div className="card table-card">
      <div className="card-header">
        <div className="table-title">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap size={18} style={{ color: '#6d28d9' }} aria-hidden="true" />
            <span>
              Báo Cáo Tăng Ca Theo Giờ Tháng {monthlyData?.month || '--'}{' '}
              {monthlyData ? `(1 -> ${monthlyData.daysInMonth})` : ''}
            </span>
          </h3>
          <span className="badge-count">{rowsToShow.length} nhân sự</span>
          <span
            className="badge"
            style={{ background: '#ede9fe', color: '#6d28d9', border: '1px solid #ddd6fe' }}
          >
            {summaryStats.otEmployeesCount} người có tăng ca · Tổng {summaryStats.grandTotal}h
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span
            className="badge"
            style={{
              padding: '5px 10px',
              background: isMonthLocked ? '#fef2f2' : '#ecfdf5',
              color: isMonthLocked ? '#b91c1c' : '#047857',
              border: isMonthLocked ? '1px solid #fecaca' : '1px solid #a7f3d0',
            }}
          >
            {isMonthLocked ? (
              <>
                <Lock size={13} aria-hidden="true" /> ĐÃ KHÓA CHỐT
                {currentLock.lockedBy ? ` (${currentLock.lockedBy})` : ''}
              </>
            ) : (
              <>
                <CheckCircle2 size={13} aria-hidden="true" /> Đang mở (Quản đốc có thể sửa OT)
              </>
            )}
          </span>

          {!isMonthLocked && canLockOt && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={locking || !monthlyData?.month}
              onClick={() => handleToggleLock(true)}
            >
              <Lock size={14} aria-hidden="true" />
              {locking ? 'Đang khóa...' : `Khóa chốt OT${activeDepartment ? ` (${activeDepartment})` : ''}`}
            </button>
          )}

          {isMonthLocked && canUnlockOt && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={locking}
              onClick={() => handleToggleLock(false)}
            >
              <Unlock size={14} aria-hidden="true" />
              {locking ? 'Đang mở...' : 'Mở khóa OT'}
            </button>
          )}
        </div>

        <div className="table-legend" style={{ flexWrap: 'wrap', width: '100%', marginTop: 8 }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
              fontSize: '0.82rem',
              fontWeight: 600,
              color: '#4c1d95',
              background: '#f5f3ff',
              padding: '4px 10px',
              borderRadius: 6,
              border: '1px solid #ddd6fe',
            }}
          >
            <input
              type="checkbox"
              checked={onlyWithOt}
              onChange={(e) => setOnlyWithOt(e.target.checked)}
            />
            Chỉ hiện nhân viên có tăng ca
          </label>
          <span className="legend-item">
            <span className="legend-tag tag-ot" style={{ minWidth: '30px' }}>OT</span> OT ngày thường
          </span>
          <span className="legend-item">
            <span
              className="legend-tag"
              style={{ background: '#ffedd5', color: '#c2410c', minWidth: '30px' }}
            >
              CN
            </span>{' '}
            Làm thêm Chủ Nhật
          </span>
          <span className="legend-item">
            <span
              className="legend-tag"
              style={{ background: '#fee2e2', color: '#dc2626', minWidth: '30px' }}
            >
              Lễ
            </span>{' '}
            Làm thêm Lễ
          </span>
          <span className="legend-item" style={{ fontSize: '0.78rem', color: '#6d28d9' }}>
            * Có dấu chấm = Quản đốc đã chỉnh sửa
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 12px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '6px',
            fontSize: '0.82rem',
            color: '#334155',
            marginTop: '10px',
            width: '100%',
          }}
        >
          <Factory size={16} style={{ color: '#4f46e5', flexShrink: 0 }} aria-hidden="true" />
          <span>
            {canEditOt && !isMonthLocked
              ? 'Quản đốc / Quản lý: Bấm trực tiếp vào ô ngày của công nhân / nhân viên xưởng / nhóm lương khoán để chỉnh sửa giờ tăng ca. Khi Quản lý bấm "Khóa chốt OT", dữ liệu sẽ được chốt cố định.'
              : 'Bấm trực tiếp vào từng ô giờ tăng ca để xem chi tiết giờ vào/ra và lịch sử quẹt thẻ của ngày đó.'}
          </span>
        </div>
      </div>

      <div className="table-responsive matrix-container">
        <table className="data-table matrix-table">
          <thead>
            <tr>
              <th rowSpan={2} className="col-sticky-1" style={{ width: '48px' }}>STT</th>
              <th rowSpan={2} className="col-sticky-2" style={{ width: '90px' }}>Mã NV</th>
              <th rowSpan={2} className="col-sticky-3" style={{ width: '170px' }}>Họ và Tên</th>
              <th rowSpan={2} style={{ minWidth: '130px' }}>Phòng Ban</th>
              {daysMeta.map((d) => (
                <th
                  key={d.day}
                  className={d.isWeekend ? 'weekend-header' : ''}
                  style={{ minWidth: '44px' }}
                >
                  {d.day}
                </th>
              ))}
              <th rowSpan={2} style={{ minWidth: '80px', textAlign: 'center', background: '#ede9fe', color: '#5b21b6' }}>
                OT Thường
              </th>
              <th rowSpan={2} style={{ minWidth: '78px', textAlign: 'center', background: '#fff7ed', color: '#c2410c' }}>
                OT CN
              </th>
              <th rowSpan={2} style={{ minWidth: '78px', textAlign: 'center', background: '#fef2f2', color: '#dc2626' }}>
                OT Lễ
              </th>
              <th rowSpan={2} style={{ minWidth: '90px', textAlign: 'center', background: '#f5f3ff', color: '#4c1d95' }}>
                Tổng Tăng Ca
              </th>
              <th rowSpan={2} style={{ minWidth: '75px', textAlign: 'center' }}>
                Số Ngày OT
              </th>
            </tr>
            <tr>
              {daysMeta.map((d) => (
                <th key={d.day} className={d.isWeekend ? 'weekend-header' : ''}>
                  {d.dayOfWeek}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={daysMeta.length + 9} className="text-center py-8">
                  Đang tải báo cáo tăng ca theo giờ...
                </td>
              </tr>
            ) : rowsToShow.length === 0 ? (
              <tr>
                <td colSpan={daysMeta.length + 9} className="text-center py-8">
                  {onlyWithOt
                    ? 'Không có nhân sự nào phát sinh tăng ca trong tháng này.'
                    : 'Không tìm thấy dữ liệu nhân viên phù hợp.'}
                </td>
              </tr>
            ) : (
              rowsToShow.map((emp, idx) => {
                const empOt = Number(emp.totalApprovedOtHours || 0);
                const empSun = Number(emp.totalSundayHours || 0);
                const empHol = Number(emp.totalHolidayHours || 0);
                const empGrand = Number((empOt + empSun + empHol).toFixed(2));
                const rowLocked = isRowLocked(emp.departmentName);
                const editableRow = canEditOt && emp.isWorker && !rowLocked;
                let otDaysCount = 0;

                const cells = daysMeta.map((d) => {
                  const ds = emp.days?.[d.day];
                  if (!ds) {
                    return <td key={d.day} className="matrix-day-cell future">-</td>;
                  }

                  const dOt = Number(ds.otHours || 0);
                  const dSun = Number(ds.sundayHours || 0);
                  const dHol = Number(ds.holidayHours || 0);
                  const dTotal = Number((dOt + dSun + dHol).toFixed(2));
                  if (dTotal > 0) otDaysCount++;

                  let cellStyle = {};
                  if (dHol > 0) {
                    cellStyle = { background: '#fee2e2', color: '#dc2626', fontWeight: 700 };
                  } else if (dSun > 0) {
                    cellStyle = { background: '#ffedd5', color: '#c2410c', fontWeight: 700 };
                  } else if (dOt > 0) {
                    cellStyle = { background: '#ede9fe', color: '#6d28d9', fontWeight: 700 };
                  }

                  const tooltipParts = [`${emp.employeeName} (${ds.date || d.date})`];
                  if (ds.checkIn || ds.checkOut) {
                    tooltipParts.push(`Vào: ${ds.checkIn || '--'} | Ra: ${ds.checkOut || '--'}`);
                  }
                  if (dOt > 0) tooltipParts.push(`OT thường: +${dOt}h`);
                  if (dSun > 0) tooltipParts.push(`Làm thêm CN: +${dSun}h`);
                  if (dHol > 0) tooltipParts.push(`Làm thêm Lễ: +${dHol}h`);
                  if (ds.isOtEdited) tooltipParts.push(`Đã chỉnh sửa${ds.otNote ? `: ${ds.otNote}` : ''}`);
                  if (editableRow) tooltipParts.push('Bấm để sửa giờ OT');

                  return (
                    <td
                      key={d.day}
                      className={`matrix-day-cell ${d.isWeekend ? 'weekend' : ''}`}
                      style={{ ...cellStyle, position: 'relative' }}
                      title={tooltipParts.join(' | ')}
                      onClick={() => handleCellClick(emp, ds, d.date)}
                    >
                      {dTotal > 0 ? `${dTotal}h` : '-'}
                      {ds.isOtEdited && (
                        <span
                          style={{
                            position: 'absolute',
                            top: 2,
                            right: 3,
                            width: 5,
                            height: 5,
                            borderRadius: '50%',
                            background: '#4f46e5',
                          }}
                        />
                      )}
                    </td>
                  );
                });

                return (
                  <tr key={`${emp.employeeCode}-${idx}`}>
                    <td className="col-sticky-1">{idx + 1}</td>
                    <td className="col-sticky-2">
                      <strong>{emp.employeeCode}</strong>
                    </td>
                    <td className="col-sticky-3">
                      <span>{emp.employeeName}</span>
                      {emp.isWorker && (
                        <span
                          style={{
                            marginLeft: 6,
                            fontSize: '0.68rem',
                            padding: '1px 5px',
                            borderRadius: 4,
                            background: '#dcfce7',
                            color: '#15803d',
                            fontWeight: 700,
                          }}
                        >
                          Khoán
                        </span>
                      )}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {emp.departmentName || '-'}
                    </td>
                    {cells}
                    <td className="matrix-total-cell" style={{ color: '#6d28d9', background: '#f5f3ff' }}>
                      {empOt > 0 ? `${empOt}h` : '0h'}
                    </td>
                    <td className="matrix-total-cell" style={{ color: '#c2410c', background: '#fff7ed' }}>
                      {empSun > 0 ? `${empSun}h` : '0h'}
                    </td>
                    <td className="matrix-total-cell" style={{ color: '#dc2626', background: '#fef2f2' }}>
                      {empHol > 0 ? `${empHol}h` : '0h'}
                    </td>
                    <td className="matrix-total-cell" style={{ color: '#4c1d95', fontWeight: 800 }}>
                      {empGrand}h
                    </td>
                    <td className="matrix-total-cell" style={{ color: '#0f172a' }}>
                      {otDaysCount}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {!isLoading && rowsToShow.length > 0 && (
            <tfoot>
              <tr style={{ backgroundColor: '#f5f3ff', fontWeight: 700, borderTop: '2px solid #cbd5e1' }}>
                <td colSpan={4} className="col-sticky-1" style={{ textAlign: 'right', paddingRight: 16 }}>
                  Tổng Giờ Tăng Ca Toàn Bộ:
                </td>
                {daysMeta.map((d) => (
                  <td
                    key={d.day}
                    style={{
                      textAlign: 'center',
                      fontSize: '0.75rem',
                      color: dayOtTotals[d.day] > 0 ? '#5b21b6' : '#94a3b8',
                    }}
                  >
                    {dayOtTotals[d.day] > 0 ? `${Number(dayOtTotals[d.day].toFixed(2))}h` : '-'}
                  </td>
                ))}
                <td style={{ textAlign: 'center', color: '#6d28d9' }}>{summaryStats.totalOt}h</td>
                <td style={{ textAlign: 'center', color: '#c2410c' }}>{summaryStats.totalSun}h</td>
                <td style={{ textAlign: 'center', color: '#dc2626' }}>{summaryStats.totalHol}h</td>
                <td style={{ textAlign: 'center', color: '#4c1d95' }}>{summaryStats.grandTotal}h</td>
                <td style={{ textAlign: 'center' }}>{summaryStats.otEmployeesCount} NV</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Modal Chỉnh sửa giờ OT cho Quản đốc */}
      {editTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditTarget(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Edit3 size={18} style={{ color: 'var(--primary)' }} />
                  Chỉnh sửa Giờ Tăng Ca (OT)
                </h3>
                <p className="modal-sub">
                  {editTarget.emp.employeeCode} – {editTarget.emp.employeeName} ({editTarget.emp.departmentName}) · Ngày {editTarget.ds.date}
                </p>
              </div>
              <button type="button" className="btn-close" onClick={() => setEditTarget(null)} aria-label="Đóng">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveOverride}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    background: '#f8fafc',
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid #e2e8f0',
                    fontSize: '0.82rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>
                    Quẹt thẻ thực tế: <strong>{editTarget.ds.checkIn || '--'}</strong> →{' '}
                    <strong>{editTarget.ds.checkOut || '--'}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn-detail"
                    onClick={() => {
                      const { emp, ds } = editTarget;
                      setEditTarget(null);
                      onOpenModal(emp.employeeName, emp.employeeCode, ds.date, ds.punchTimes || []);
                    }}
                  >
                    Xem log quẹt
                  </button>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="ot-normal">OT ngày thường (giờ)</label>
                  <input
                    id="ot-normal"
                    type="number"
                    step="0.25"
                    min="0"
                    max="24"
                    className="form-control"
                    value={editForm.otHours}
                    onChange={(e) => setEditForm((f) => ({ ...f, otHours: e.target.value }))}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="ot-sunday">Làm thêm Chủ Nhật (giờ)</label>
                    <input
                      id="ot-sunday"
                      type="number"
                      step="0.25"
                      min="0"
                      max="24"
                      className="form-control"
                      value={editForm.sundayHours}
                      onChange={(e) => setEditForm((f) => ({ ...f, sundayHours: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="ot-holiday">Làm thêm Ngày Lễ (giờ)</label>
                    <input
                      id="ot-holiday"
                      type="number"
                      step="0.25"
                      min="0"
                      max="24"
                      className="form-control"
                      value={editForm.holidayHours}
                      onChange={(e) => setEditForm((f) => ({ ...f, holidayHours: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="ot-note">Ghi chú lý do điều chỉnh</label>
                  <input
                    id="ot-note"
                    type="text"
                    className="form-control"
                    placeholder="Ví dụ: Tăng ca đóng hàng lô 05..."
                    value={editForm.note}
                    onChange={(e) => setEditForm((f) => ({ ...f, note: e.target.value }))}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditTarget(null)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  <Save size={14} aria-hidden="true" />
                  {saving ? 'Đang lưu...' : 'Lưu điều chỉnh'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
