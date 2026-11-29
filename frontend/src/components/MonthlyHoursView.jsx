import React from 'react';

export default function MonthlyHoursView({
  monthlyData,
  records,
  isLoading,
  onOpenModal,
}) {
  const daysMeta = monthlyData?.daysMeta || [];

  // Calculate company total hours per day
  const dayTotals = {};
  daysMeta.forEach((d) => {
    dayTotals[d.day] = 0;
  });

  if (records && records.length > 0) {
    records.forEach((r) => {
      daysMeta.forEach((d) => {
        const ds = r.days?.[d.day];
        if (ds && ds.workHours) {
          dayTotals[d.day] += ds.workHours;
        }
      });
    });
  }

  return (
    <div className="card table-card">
      <div className="card-header">
        <div className="table-title">
          <h3>
            Báo Cáo Bảng Số Giờ Làm Việc Tháng {monthlyData?.month || '--'}{' '}
            {monthlyData ? `(1 -> ${monthlyData.daysInMonth})` : ''}
          </h3>
          <span className="badge-count">{records.length} nhân sự</span>
        </div>
        <div className="table-legend">
          <span className="legend-item">
            <span className="legend-tag tag-present" style={{ minWidth: '32px' }}>&ge;8h</span> Đủ tiêu chuẩn
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-work-confirm" style={{ minWidth: '32px' }}>CT</span> Công tác (8h)
          </span>
          <span className="legend-item">
            <span className="legend-tag" style={{ background: '#fef3c7', color: '#b45309', minWidth: '32px' }}>&lt;8h</span> Thiếu giờ
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-ot" style={{ minWidth: '32px' }}>+OT</span> Tăng ca (Công nhân: Tự động ngoài 8h)
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-leave" style={{ minWidth: '32px' }}>P</span> Nghỉ phép
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-weekend">N</span> Cuối tuần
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
          }}
        >
          <span style={{ fontSize: '1rem' }}>🏭</span>
          <span>
            <strong>Quy chế tăng ca:</strong> Đối với <strong>Công nhân các phân xưởng (PX1,3; PX2,4; PX5)</strong>, không cần làm đề nghị tăng ca vì Quản đốc trực tiếp điều phối và kiểm soát (giờ dôi dư sau ca tự động tính +OT theo block 15p). Đối với <strong>Khối Cơ điện, Kỹ thuật và Văn phòng</strong> (CĐ, ĐBCL, KTCL, KHKV...), giờ tăng ca bắt buộc kiểm soát theo <strong>Đơn đề nghị tăng ca duyệt (Request)</strong>.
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
                  style={{ minWidth: '44px' }}
                >
                  {d.day}
                </th>
              ))}
              <th rowSpan={2} style={{ minWidth: '80px', textAlign: 'center' }}>Tổng Giờ</th>
              <th rowSpan={2} style={{ minWidth: '75px', textAlign: 'center' }}>Tăng Ca OT</th>
              <th rowSpan={2} style={{ minWidth: '78px', textAlign: 'center', background: '#fff7ed', color: '#c2410c' }}>Làm thêm CN</th>
              <th rowSpan={2} style={{ minWidth: '78px', textAlign: 'center', background: '#fef2f2', color: '#dc2626' }}>Làm thêm Lễ</th>
              <th rowSpan={2} style={{ minWidth: '72px', textAlign: 'center', background: '#f0fdfa', color: '#0f766e' }}>Giờ HC</th>
              <th rowSpan={2} style={{ minWidth: '72px', textAlign: 'center', background: '#ecfdf5', color: '#047857' }}>Giờ SP</th>
              <th rowSpan={2} style={{ minWidth: '75px', textAlign: 'center' }}>Ngày Công</th>
              <th rowSpan={2} style={{ minWidth: '85px', textAlign: 'center' }}>Giờ TB/Ngày</th>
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
                  Đang tính toán bảng số giờ làm việc theo từng ngày...
                </td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={daysMeta.length + 8} className="text-center py-8 text-muted">
                  Không tìm thấy nhân viên phù hợp.
                </td>
              </tr>
            ) : (
              <>
                {records.map((r, idx) => (
                  <tr key={`${r.machineUserId}-${idx}`}>
                    <td className="col-sticky-1 text-center" style={{ fontWeight: 500, color: 'var(--text-muted)' }}>
                      {idx + 1}
                    </td>
                    <td className="col-sticky-2"><strong>{r.employeeCode}</strong></td>
                    <td className="col-sticky-3">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <strong>{r.employeeName}</strong>
                        {r.isWorker && (
                          <span
                            style={{
                              fontSize: '0.65rem',
                              fontWeight: 700,
                              background: '#e0f2fe',
                              color: '#0369a1',
                              padding: '1px 5px',
                              borderRadius: '4px',
                              whiteSpace: 'nowrap',
                            }}
                            title="Công nhân: Tăng ca ngoài 8h tự động tính (Quản đốc kiểm soát, không cần làm đơn)"
                          >
                            Công nhân
                          </span>
                        )}
                        {r.isSupportRow && (
                          <span
                            style={{
                              fontSize: '0.65rem',
                              fontWeight: 700,
                              background: '#ffedd5',
                              color: '#c2410c',
                              padding: '1px 5px',
                              borderRadius: '4px',
                              whiteSpace: 'nowrap',
                            }}
                            title={`Nhân sự bộ phận ${r.originalDepartment} được điều động sang hỗ trợ`}
                          >
                            HT từ {r.originalDepartment}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                        {r.departmentName}
                      </span>
                    </td>
                    {daysMeta.map((d) => {
                      const ds = r.days[d.day] || {
                        status: 'absent',
                        workHours: 0,
                        workHoursFormatted: '0h',
                        punchCount: 0,
                        punchTimes: [],
                      };

                      let cellText = '0';
                      let cellClass = 'absent';
                      let subOtText = null;
                      const otValue = ds.otHours ?? ds.approvedOtHours ?? 0;

                      if (ds.status === 'weekend') {
                        if (ds.workHours > 0) {
                          cellText = `${ds.workHours}`;
                          cellClass = 'present';
                          subOtText = `+${otValue || ds.workHours}h`;
                        } else {
                          cellText = 'N';
                          cellClass = 'weekend';
                        }
                      } else if (ds.status === 'future') {
                        cellText = '-';
                        cellClass = 'future';
                      } else if (ds.status === 'work_confirm') {
                        cellText = ds.workHours > 0 ? `${ds.workHours}` : ds.code;
                        cellClass = 'work_confirm';
                      } else if (ds.status === 'leave') {
                        cellText = ds.code;
                        cellClass = 'leave';
                      } else if (ds.workHours > 0) {
                        if (otValue > 0 && ds.regularHours != null) {
                          cellText = `${ds.regularHours}`;
                          subOtText = `+${otValue}h`;
                        } else {
                          cellText = `${ds.workHours}`;
                        }
                        cellClass = ds.workHours >= 8 ? 'present' : 'tag-partial';
                      } else if (ds.punchCount === 1) {
                        cellText = '1 lần';
                        cellClass = 'tag-partial';
                      }

                      if (otValue > 0 && !subOtText) {
                        subOtText = `+${otValue}h`;
                      }

                      let tooltip = `${d.date}: `;
                      if (ds.punchCount >= 2) {
                        tooltip += `Vào ${ds.checkIn || '--'}, Ra ${ds.checkOut || '--'} (Làm tròn 15p: ${ds.workHours}h${otValue > 0 ? ` [${ds.regularHours ?? Math.min(8, ds.workHours)}h chuẩn + ${otValue}h OT]` : ''})`;
                      } else if (ds.punchCount === 1) {
                        tooltip += `Vào ${ds.checkIn} (Chưa quẹt ra)`;
                      } else if (ds.status === 'work_confirm') {
                        tooltip += `Công tác / Xác nhận CV (${ds.workHours}h)`;
                      } else if (ds.status === 'leave') {
                        tooltip += `Nghỉ phép: ${ds.code}`;
                      } else {
                        tooltip += `0 giờ làm`;
                      }

                      if (ds.requestNote) {
                        tooltip += ` | ${ds.requestNote}`;
                      }

                      return (
                        <td
                          key={d.day}
                          className={`matrix-day-cell ${cellClass}`}
                          style={{
                            minWidth: '44px',
                            fontWeight: ds.workHours > 0 ? '700' : '500',
                            color:
                              ds.workHours >= 8
                                ? '#059669'
                                : ds.workHours > 0
                                ? '#b45309'
                                : ds.status === 'leave'
                                ? '#b45309'
                                : undefined,
                            background:
                              ds.status === 'leave'
                                ? '#fef3c7'
                                : ds.workHours > 0 && ds.workHours < 8
                                ? '#fffbeb'
                                : undefined,
                          }}
                          title={tooltip}
                          onClick={() => {
                            if (ds.punchCount > 0) {
                              onOpenModal(r.employeeName, r.employeeCode, d.date, ds.punchTimes);
                            }
                          }}
                        >
                          <div>{cellText}</div>
                          {subOtText && (
                            <div style={{ fontSize: '0.68rem', color: '#6d28d9', fontWeight: 800 }}>
                              {subOtText}
                            </div>
                          )}
                        </td>
                      );
                    })}
                    <td
                      className="matrix-total-cell"
                      style={{ color: 'var(--primary)', fontWeight: 800 }}
                    >
                      {r.totalWorkHours}h
                    </td>
                    <td
                      className="matrix-total-cell"
                      style={{ color: '#6d28d9', fontWeight: 700, background: '#f5f3ff' }}
                    >
                      {r.totalApprovedOtHours > 0 ? `${r.totalApprovedOtHours}h` : '-'}
                    </td>
                    <td
                      className="matrix-total-cell"
                      style={{ color: '#c2410c', fontWeight: 700, background: '#fff7ed' }}
                    >
                      {r.totalSundayHours > 0 ? `${r.totalSundayHours}h` : '-'}
                    </td>
                    <td
                      className="matrix-total-cell"
                      style={{ color: '#dc2626', fontWeight: 700, background: '#fef2f2' }}
                    >
                      {r.totalHolidayHours > 0 ? `${r.totalHolidayHours}h` : '-'}
                    </td>
                    <td
                      className="matrix-total-cell"
                      style={{ color: '#0f766e', fontWeight: 700, background: '#f0fdfa' }}
                    >
                      {r.totalAdminHours > 0 ? `${r.totalAdminHours}h` : '-'}
                    </td>
                    <td
                      className="matrix-total-cell"
                      style={{ color: '#047857', fontWeight: 700, background: '#ecfdf5' }}
                    >
                      {r.isWorker ? `${r.totalPieceworkHours ?? r.totalWorkHours}h` : '-'}
                    </td>
                    <td className="matrix-total-cell" style={{ color: 'var(--text-main)' }}>
                      {r.totalDaysWorked}
                    </td>
                    <td className="matrix-total-cell" style={{ color: '#059669', fontWeight: 600 }}>
                      {r.averageHoursPerDay}h
                    </td>
                  </tr>
                ))}

                {/* Company Total Summary Row at bottom */}
                <tr style={{ background: '#f8fafc', borderTop: '2px solid #cbd5e1' }}>
                  <td colSpan={4} className="col-sticky-1 text-center" style={{ fontWeight: 800, background: '#f8fafc', color: 'var(--primary)' }}>
                    TỔNG GIỜ CÔNG TY
                  </td>
                  {daysMeta.map((d) => (
                    <td
                      key={d.day}
                      className="text-center"
                      style={{
                        padding: '8px 2px',
                        fontWeight: 700,
                        fontSize: '0.78rem',
                        color: d.isWeekend ? '#991b1b' : '#1e293b',
                        background: d.isWeekend ? 'var(--weekend-bg)' : '#f8fafc',
                      }}
                    >
                      {d.isWeekend ? 'N' : Math.round(dayTotals[d.day] * 10) / 10}
                    </td>
                  ))}
                  <td className="matrix-total-cell" style={{ fontWeight: 800, color: 'var(--primary)' }}>
                    {monthlyData?.summary?.totalCompanyWorkHours ?? '--'}h
                  </td>
                  <td className="matrix-total-cell" style={{ fontWeight: 800, color: '#6d28d9', background: '#f5f3ff' }}>
                    {monthlyData?.summary?.totalCompanyOtHours ?? 0}h
                  </td>
                  <td className="matrix-total-cell" style={{ fontWeight: 800, color: '#c2410c', background: '#fff7ed' }}>
                    --
                  </td>
                  <td className="matrix-total-cell" style={{ fontWeight: 800, color: '#dc2626', background: '#fef2f2' }}>
                    --
                  </td>
                  <td className="matrix-total-cell" style={{ fontWeight: 800, color: '#0f766e', background: '#f0fdfa' }}>
                    --
                  </td>
                  <td className="matrix-total-cell" style={{ fontWeight: 800, color: '#047857', background: '#ecfdf5' }}>
                    --
                  </td>
                  <td className="matrix-total-cell" style={{ fontWeight: 800 }}>
                    {monthlyData?.summary?.totalCompanyWorkDays ?? '--'}
                  </td>
                  <td className="matrix-total-cell" style={{ fontWeight: 800, color: '#059669' }}>
                    {monthlyData?.summary?.averageHoursPerEmployee ?? '--'}h
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
