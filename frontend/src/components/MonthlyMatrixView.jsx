import React, { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import {
  ATTENDANCE_SYMBOL_GROUPS,
  ATTENDANCE_ERROR_RULES,
} from '../constants/attendanceSymbols';

export default function MonthlyMatrixView({
  monthlyData,
  records,
  isLoading,
  onOpenModal,
}) {
  const [showSymbolModal, setShowSymbolModal] = useState(false);
  const daysMeta = monthlyData?.daysMeta || [];

  return (
    <div className="card table-card">
      <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
        <div className="table-title">
          <h3>
            Bảng chấm công tổng hợp tháng {monthlyData?.month || '--'}{' '}
            {monthlyData ? `(1 -> ${monthlyData.daysInMonth})` : ''}
          </h3>
          <span className="badge-count">{records.length} nhân sự</span>
        </div>
        <div className="table-legend" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <span className="legend-item">
            <span className="legend-tag tag-present">1</span> Đủ công
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-present">0.5</span> Nửa công
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-work-confirm">CT/HN/TX</span> Công tác / Từ xa
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-leave">P / 1/2P</span> Phép
          </span>
          <span className="legend-item">
            <span className="legend-tag" style={{ background: '#dcfce7', color: '#15803d' }}>NL</span> Lễ
          </span>
          <span className="legend-item">
            <span className="legend-tag" style={{ background: '#e2e8f0', color: '#475569' }}>Ro</span> Không lương
          </span>
          <span className="legend-item">
            <span className="legend-tag" style={{ background: '#fef3c7', color: '#92400e' }}>Ô / TS / CĐ / NB</span> Chế độ & BHXH
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-absent">V</span> Vắng không đơn
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-weekend">CN</span> Chủ nhật
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowSymbolModal(true)}
            title="Xem đầy đủ bảng ký hiệu chuẩn và 3 lỗi chấm công"
          >
            <BookOpen size={14} />
            <span>Quy định ký hiệu</span>
          </button>
        </div>
      </div>

      <div className="table-responsive matrix-container">
        <table className="data-table matrix-table">
          <thead>
            {/* Header Row 1: Day numbers */}
            <tr>
              <th rowSpan={2} className="col-sticky-1" style={{ width: '48px' }}>STT</th>
              <th rowSpan={2} className="col-sticky-2" style={{ width: '90px' }}>Mã NV</th>
              <th rowSpan={2} className="col-sticky-3" style={{ width: '170px' }}>Họ và Tên</th>
              <th rowSpan={2} style={{ minWidth: '130px' }}>Phòng Ban</th>
              {daysMeta.map((d) => (
                <th
                  key={d.day}
                  className={d.isWeekend ? 'weekend-header' : ''}
                  style={{ minWidth: '38px' }}
                >
                  {d.day}
                </th>
              ))}
              <th rowSpan={2} style={{ minWidth: '80px', textAlign: 'center' }}>Tổng Công</th>
              <th rowSpan={2} style={{ minWidth: '80px', textAlign: 'center' }}>Nghỉ Phép</th>
              <th rowSpan={2} style={{ minWidth: '80px', textAlign: 'center' }}>Tăng Ca OT</th>
              <th rowSpan={2} style={{ minWidth: '80px', textAlign: 'center' }}>Tổng Quẹt</th>
            </tr>
            {/* Header Row 2: Day of Week (T2..CN) */}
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
                <td colSpan={daysMeta.length + 8} className="text-center py-8">
                  Đang tính toán bảng công tháng và đối soát đơn từ...
                </td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={daysMeta.length + 8} className="text-center py-8 text-muted">
                  Không tìm thấy nhân viên phù hợp.
                </td>
              </tr>
            ) : (
              records.map((r, idx) => (
                <tr key={`${r.machineUserId}-${idx}`}>
                  <td className="col-sticky-1 text-center" style={{ fontWeight: 500, color: 'var(--text-muted)' }}>
                    {idx + 1}
                  </td>
                  <td className="col-sticky-2"><strong>{r.employeeCode}</strong></td>
                  <td className="col-sticky-3"><strong>{r.employeeName}</strong></td>
                  <td>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      {r.departmentName}
                    </span>
                  </td>
                  {daysMeta.map((d) => {
                    const ds = r.days[d.day] || {
                      status: 'absent',
                      code: '-',
                      punchCount: 0,
                      punchTimes: [],
                    };

                    let cellClass = ds.status;
                    if (ds.approvedOtHours) cellClass += ' has-ot';
                    if (ds.attendanceError) cellClass += ' has-att-error';

                    let tooltip = `${d.date}: `;
                    if (ds.punchCount > 0) {
                      tooltip += `Vào ${ds.checkIn || '--'}, Ra ${ds.checkOut || '--'} (${ds.punchCount} lần quẹt)`;
                    } else if (ds.status === 'work_confirm') {
                      tooltip += `Công tác / Làm việc: ${ds.code}`;
                    } else if (ds.status === 'leave' || ds.status === 'leave_half') {
                      tooltip += `Nghỉ / Chế độ: ${ds.code}`;
                    } else if (ds.status === 'weekend') {
                      tooltip += ds.code === 'NL' ? 'Nghỉ lễ (NL)' : 'Nghỉ cuối tuần';
                    } else if (ds.status === 'future') {
                      tooltip += 'Chưa tới';
                    } else {
                      tooltip += 'Vắng mặt không đề nghị (V)';
                    }

                    if (ds.requestNote) {
                      tooltip += ` | Đơn duyệt: ${ds.requestNote}`;
                    }
                    if (ds.approvedOtHours) {
                      tooltip += ` | Tăng ca duyệt: ${ds.approvedOtHours}h`;
                    }
                    if (ds.attendanceError) {
                      tooltip += ` | ⚠ ${ds.attendanceError}`;
                    }

                    return (
                      <td
                        key={d.day}
                        className={`matrix-day-cell ${cellClass}`}
                        title={tooltip}
                        onClick={() => {
                          if (ds.punchCount > 0) {
                            onOpenModal(r.employeeName, r.employeeCode, d.date, ds.punchTimes);
                          }
                        }}
                      >
                        {ds.code}
                      </td>
                    );
                  })}
                  <td className="matrix-total-cell">{r.totalDaysWorked}</td>
                  <td className="matrix-total-cell" style={{ color: '#b45309', background: '#fffbeb' }}>
                    {r.totalLeaveDays > 0 ? `${r.totalLeaveDays}d` : '-'}
                  </td>
                  <td className="matrix-total-cell" style={{ color: '#6d28d9', background: '#f5f3ff' }}>
                    {r.totalApprovedOtHours > 0 ? `${r.totalApprovedOtHours}h` : '-'}
                  </td>
                  <td className="matrix-total-cell" style={{ color: 'var(--text-main)' }}>
                    {r.totalPunches}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showSymbolModal && (
        <div className="modal-backdrop" onClick={() => setShowSymbolModal(false)}>
          <div
            className="modal-card"
            style={{ maxWidth: '760px', width: '92vw', maxHeight: '85vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <BookOpen size={18} /> Quy định Ký hiệu & Lỗi chấm công Công ty
              </h3>
              <button className="btn-close" onClick={() => setShowSymbolModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {ATTENDANCE_SYMBOL_GROUPS.map((grp) => (
                <div key={grp.title}>
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '8px', color: '#1e293b' }}>
                    {grp.title}
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '8px' }}>
                    {grp.items.map((item) => (
                      <div
                        key={item.code}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          padding: '6px 10px',
                          borderRadius: '6px',
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          fontSize: '0.82rem',
                        }}
                      >
                        <span>{item.label}</span>
                        <span style={{ fontWeight: 700, color: '#0f766e', whiteSpace: 'nowrap' }}>
                          {item.code}
                          {item.halfCode ? ` / ${item.halfCode}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '12px 14px' }}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: '#991b1b', marginBottom: '6px' }}>
                  Các lỗi chấm công (Viền đỏ trên ô ngày công)
                </h4>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.83rem', color: '#7f1d1d', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {ATTENDANCE_ERROR_RULES.map((rule) => (
                    <li key={rule.code}>
                      <strong>{rule.title}:</strong> {rule.description}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
