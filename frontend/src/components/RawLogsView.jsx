import React from 'react';
import { Check, Smartphone } from 'lucide-react';

export default function RawLogsView({ logs, isLoading }) {
  const formatDateTime = (dtStr) => {
    if (!dtStr) return '--';
    const clean = String(dtStr).replace('T', ' ');
    const [datePart, timePart] = clean.split(' ');
    if (datePart && timePart) {
      const [y, m, d] = datePart.split('-');
      const time = timePart.slice(0, 8);
      return `${time} (${d}/${m}/${y})`;
    }
    return dtStr;
  };

  return (
    <div className="card table-card">
      <div className="card-header">
        <div className="table-title">
          <h3>Nhật Ký Quẹt Thẻ Chi Tiết</h3>
          <span className="badge-count">{logs.length} lượt quẹt</span>
        </div>
        <div className="table-legend">
          <span className="legend-item">
            <span className="legend-dot green"></span> Thiết bị: Ronald Jack 9300 Pro Wifi (Port 5005)
          </span>
        </div>
      </div>

      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: '50px' }}>STT</th>
              <th style={{ width: '110px' }}>Mã Chấm Công</th>
              <th style={{ width: '100px' }}>Mã NV</th>
              <th>Họ và Tên</th>
              <th>Phòng Ban</th>
              <th style={{ width: '220px' }}>Thời Gian Quẹt Thẻ</th>
              <th style={{ width: '180px' }}>Máy Chấm Công</th>
              <th style={{ width: '120px', textAlign: 'center' }}>Trạng Thái</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan="8" className="text-center py-8">
                  Đang tải nhật ký quẹt thẻ mới nhất...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan="8" className="text-center py-8 text-muted">
                  Không tìm thấy lượt quẹt thẻ nào phù hợp với bộ lọc.
                </td>
              </tr>
            ) : (
              logs.map((item, idx) => (
                <tr key={`${item.uniqueKey || item.id || idx}`}>
                  <td className="text-center" style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                    {idx + 1}
                  </td>
                  <td><code>{item.machineUserId || item.employeeCode}</code></td>
                  <td><strong>{item.employeeCode || '--'}</strong></td>
                  <td>
                    <strong>
                      {item.employeeName && item.employeeName.trim() !== ''
                        ? item.employeeName
                        : `Mã ${item.machineUserId || item.employeeCode}`}
                    </strong>
                  </td>
                  <td>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      {item.departmentName || 'Chưa phân bổ'}
                    </span>
                  </td>
                  <td>
                    <strong style={{ color: 'var(--primary)' }}>
                      {formatDateTime(item.recordedAt || item.timestamp || item.recordedAtRaw)}
                    </strong>
                  </td>
                  <td>
                    {item.deviceName?.includes('App') ? (
                      <span className="badge-count" style={{ background: '#ecfdf5', color: '#059669', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Smartphone size={13} aria-hidden="true" /> App Mobile GPS
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                        {item.deviceName || 'Ronald Jack 9300 Pro'}
                      </span>
                    )}
                  </td>
                  <td className="text-center">
                    <span className="status-badge present">
                      <Check size={13} aria-hidden="true" /> Hợp lệ
                    </span>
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
