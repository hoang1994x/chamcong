import React from 'react';
import { Briefcase, Check, Palmtree, Star, X } from 'lucide-react';

export default function DailyTableView({
  date,
  records,
  isLoading,
  onOpenModal,
}) {
  const formatDateVn = (dStr) => {
    if (!dStr) return '';
    const [y, m, d] = dStr.split('-');
    return `${d}/${m}/${y}`;
  };

  const renderStatus = (r) => {
    if (r.status === 'present') {
      return (
        <span className="status-badge present">
          <Check size={13} aria-hidden="true" /> Đã chấm
        </span>
      );
    }
    if (r.status === 'work_confirm') {
      return (
        <span className="status-badge" style={{ background: '#dbeafe', color: '#1d4ed8', border: '1px solid #bfdbfe' }}>
          <Briefcase size={13} aria-hidden="true" /> Công tác ({r.statusCode})
        </span>
      );
    }
    if (r.status === 'leave') {
      return (
        <span className="status-badge" style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' }}>
          <Palmtree size={13} aria-hidden="true" /> Phép ({r.statusCode})
        </span>
      );
    }
    if (r.status === 'confirmed') {
      return (
        <span className="status-badge" style={{ background: '#e0f2fe', color: '#0284c7', border: '1px solid #bae6fd' }}>
          <Star size={13} aria-hidden="true" /> Bù công (1)
        </span>
      );
    }
    return (
      <span className="status-badge absent">
        <X size={13} aria-hidden="true" /> Chưa chấm
      </span>
    );
  };

  return (
    <div className="card table-card">
      <div className="card-header">
        <div className="table-title">
          <h3>Danh sách chấm công ngày {formatDateVn(date)}</h3>
          <span className="badge-count">{records.length} nhân sự</span>
        </div>
        <div className="table-legend">
          <span className="legend-item">
            <span className="legend-dot green"></span> Đã chấm (1)
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-work-confirm">CT/HN/TX</span> Công tác / Từ xa
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-leave">P/Ro/Ô</span> Nghỉ / Chế độ
          </span>
          <span className="legend-item">
            <span className="legend-tag tag-confirmed">1</span> Bù công
          </span>
          <span className="legend-item">
            <span className="legend-dot red"></span> Chưa chấm
          </span>
        </div>
      </div>

      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: '50px' }}>STT</th>
              <th style={{ width: '100px' }}>Mã NV</th>
              <th style={{ width: '90px' }}>Mã Máy</th>
              <th>Họ và Tên</th>
              <th>Phòng Ban</th>
              <th style={{ width: '105px' }}>Giờ Vào Đầu</th>
              <th style={{ width: '105px' }}>Giờ Ra Cuối</th>
              <th style={{ width: '80px', textAlign: 'center' }}>Số Lần</th>
              <th style={{ width: '130px', textAlign: 'center' }}>Trạng Thái</th>
              <th style={{ minWidth: '150px' }}>Ghi Chú Đơn Từ</th>
              <th style={{ width: '95px', textAlign: 'center' }}>Hành Động</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan="11" className="text-center py-8">
                  Đang tải dữ liệu chấm công ngày...
                </td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan="11" className="text-center py-8 text-muted">
                  Không tìm thấy nhân viên phù hợp với bộ lọc.
                </td>
              </tr>
            ) : (
              records.map((r, idx) => (
                <tr key={`${r.machineUserId}-${idx}`}>
                  <td className="text-center" style={{ fontWeight: 500, color: 'var(--text-muted)' }}>
                    {idx + 1}
                  </td>
                  <td><strong>{r.employeeCode}</strong></td>
                  <td><code>{r.machineUserId}</code></td>
                  <td><strong>{r.employeeName}</strong></td>
                  <td>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      {r.departmentName}
                    </span>
                  </td>
                  <td><strong style={{ color: 'var(--primary)' }}>{r.checkIn || '--:--'}</strong></td>
                  <td><strong style={{ color: 'var(--primary)' }}>{r.checkOut || '--:--'}</strong></td>
                  <td className="text-center">
                    <span
                      className="badge-count"
                      style={{
                        background: r.punchCount > 0 ? 'var(--primary-light)' : '#f1f5f9',
                        color: r.punchCount > 0 ? 'var(--primary)' : 'var(--text-light)',
                      }}
                    >
                      {r.punchCount}
                    </span>
                  </td>
                  <td className="text-center">
                    {renderStatus(r)}
                    {r.approvedOtHours > 0 && (
                      <div style={{ marginTop: 4 }}>
                        <span className="badge-request-type badge-ot" style={{ fontSize: '0.72rem', padding: '2px 6px' }}>
                          +{r.approvedOtHours}h OT
                        </span>
                      </div>
                    )}
                  </td>
                  <td>
                    {r.requestNote ? (
                      <span style={{ fontSize: '0.82rem', color: '#1e293b', fontWeight: 500 }}>
                        {r.requestNote}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-light)', fontSize: '0.8rem' }}>--</span>
                    )}
                  </td>
                  <td className="text-center">
                    {r.punchCount > 0 ? (
                      <button
                        className="btn-detail"
                        onClick={() =>
                          onOpenModal(r.employeeName, r.employeeCode, date, r.punchTimes)
                        }
                      >
                        Chi tiết
                      </button>
                    ) : (
                      <span style={{ color: 'var(--text-light)', fontSize: '0.8rem' }}>-</span>
                    )}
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
