import React from 'react';

export default function MonthlyMatrixView({
  monthlyData,
  records,
  isLoading,
  onOpenModal,
}) {
  const daysMeta = monthlyData?.daysMeta || [];

  return (
    <div className="card table-card">
      <div className="card-header">
        <div className="table-title">
          <h3>
            Bảng chấm công tổng hợp tháng {monthlyData?.month || '--'}{' '}
            {monthlyData ? `(1 -> ${monthlyData.daysInMonth})` : ''}
          </h3>
          <span className="badge-count">{records.length} nhân sự</span>
        </div>
        <div className="table-legend">
          <span className="legend-item">
            <span className="legend-tag tag-present">X</span> Đi làm
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-work-confirm">CT</span> Công tác / CV
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-leave">P</span> Phép năm
          </span>
          <span className="legend-item">
            <span className="legend-tag" style={{ background: '#e2e8f0', color: '#475569' }}>KP</span> Không lương
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-confirmed">*</span> Bù công
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-ot">OT</span> Tăng ca
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-absent">V</span> Vắng
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-weekend">N</span> Cuối tuần
          </span>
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

                    let tooltip = `${d.date}: `;
                    if (ds.punchCount > 0) {
                      tooltip += `Vào ${ds.checkIn || '--'}, Ra ${ds.checkOut || '--'} (${ds.punchCount} lần quẹt)`;
                    } else if (ds.status === 'work_confirm') {
                      tooltip += `Công tác / Xác nhận việc: ${ds.code}`;
                    } else if (ds.status === 'leave') {
                      tooltip += `Nghỉ phép: ${ds.code}`;
                    } else if (ds.status === 'weekend') {
                      tooltip += 'Nghỉ cuối tuần';
                    } else if (ds.status === 'future') {
                      tooltip += 'Chưa tới';
                    } else {
                      tooltip += 'Vắng mặt';
                    }

                    if (ds.requestNote) {
                      tooltip += ` | Đơn duyệt: ${ds.requestNote}`;
                    }
                    if (ds.approvedOtHours) {
                      tooltip += ` | Tăng ca duyệt: ${ds.approvedOtHours}h`;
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
    </div>
  );
}
