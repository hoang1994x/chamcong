import React, { useState, useMemo } from 'react';
import {
  FileCheck,
  Calendar,
  Clock,
  UserCheck,
  Briefcase,
  ShieldCheck,
  RefreshCw,
  DownloadCloud,
  Settings,
  X,
  Link,
  CheckCircle2,
  Palmtree,
  Zap,
  Star,
  UtensilsCrossed,
} from 'lucide-react';
import { apiPost, todayStr } from '../api';
import { useAuth } from '../context/AuthContext';

export default function ApprovedRequestsView({
  requests,
  isLoading,
  month,
  onRefresh,
  onPullRequests,
  isPulling,
}) {
  const { user } = useAuth();
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [customToken, setCustomToken] = useState('');
  const [showMealCutModal, setShowMealCutModal] = useState(false);
  const [mealCutForm, setMealCutForm] = useState({
    employeeCode: user?.employeeCode || '',
    date: todayStr(),
    note: '',
  });
  const [savingMealCut, setSavingMealCut] = useState(false);

  const filteredRequests = useMemo(() => {
    if (!requests) return [];
    if (typeFilter === 'ALL') return requests;
    if (typeFilter === 'WORK_CONFIRM') {
      return requests.filter(
        (r) =>
          r.requestType === 'WORK_CONFIRM' ||
          r.requestType === 'BUSINESS_TRIP',
      );
    }
    return requests.filter((r) => r.requestType === typeFilter);
  }, [requests, typeFilter]);

  const stats = useMemo(() => {
    if (!requests)
      return { total: 0, leave: 0, otHours: 0, confirm: 0, workConfirm: 0, mealCut: 0 };
    let leave = 0;
    let otHours = 0;
    let confirm = 0;
    let workConfirm = 0;
    let mealCut = 0;
    requests.forEach((r) => {
      if (r.requestType === 'LEAVE') leave += 1;
      else if (r.requestType === 'OT')
        otHours += Number(r.approvedOtHours || 0);
      else if (r.requestType === 'ATTENDANCE_CONFIRM') confirm += 1;
      else if (r.requestType === 'MEAL_CUT') mealCut += 1;
      else if (
        r.requestType === 'WORK_CONFIRM' ||
        r.requestType === 'BUSINESS_TRIP'
      )
        workConfirm += 1;
    });
    return {
      total: requests.length,
      leave,
      otHours: Math.round(otHours * 10) / 10,
      confirm,
      workConfirm,
      mealCut,
    };
  }, [requests]);

  const renderTypeBadge = (type) => {
    switch (type) {
      case 'WORK_CONFIRM':
      case 'BUSINESS_TRIP':
        return (
          <span className="badge-request-type badge-work-confirm">
            <Briefcase size={13} aria-hidden="true" /> Công Tác / CV
          </span>
        );
      case 'LEAVE':
        return (
          <span className="badge-request-type badge-leave">
            <Palmtree size={13} aria-hidden="true" /> Nghỉ Phép
          </span>
        );
      case 'OT':
        return (
          <span className="badge-request-type badge-ot">
            <Zap size={13} aria-hidden="true" /> Làm Thêm OT
          </span>
        );
      case 'ATTENDANCE_CONFIRM':
        return (
          <span className="badge-request-type badge-confirm">
            <Star size={13} aria-hidden="true" /> Bù Chấm Công
          </span>
        );
      case 'MEAL_CUT':
        return (
          <span className="badge-request-type" style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' }}>
            <UtensilsCrossed size={13} aria-hidden="true" /> Cắt cơm
          </span>
        );
      default:
        return <span>{type}</span>;
    }
  };

  const renderDetails = (r) => {
    if (r.requestType === 'WORK_CONFIRM' || r.requestType === 'BUSINESS_TRIP') {
      const rangeStr =
        r.timeRange === 'MORNING'
          ? 'Buổi sáng (4.0 giờ / 0.5 công)'
          : r.timeRange === 'AFTERNOON'
          ? 'Buổi chiều (4.0 giờ / 0.5 công)'
          : 'Cả ngày (8.0 giờ / 1.0 công)';
      return `Xác nhận công tác bên ngoài - ${rangeStr}`;
    }
    if (r.requestType === 'LEAVE') {
      const typeStr =
        r.leaveType === 'UNPAID'
          ? 'Nghỉ không lương (KP)'
          : r.leaveType === 'SICK'
          ? 'Nghỉ ốm (O)'
          : r.leaveType === 'MATERNITY'
          ? 'Thai sản (TS)'
          : 'Phép năm (P)';
      const rangeStr =
        r.timeRange === 'MORNING'
          ? 'Buổi sáng (0.5 ngày)'
          : r.timeRange === 'AFTERNOON'
          ? 'Buổi chiều (0.5 ngày)'
          : 'Cả ngày (1.0 ngày)';
      return `${typeStr} - ${rangeStr}`;
    }
    if (r.requestType === 'OT') {
      return `${r.approvedOtHours || 0} giờ làm thêm (Hệ số x${r.otRate || 1.5})`;
    }
    if (r.requestType === 'ATTENDANCE_CONFIRM') {
      return `Giờ vào: ${r.confirmedCheckIn || '--'} | Giờ ra: ${r.confirmedCheckOut || '--'}`;
    }
    if (r.requestType === 'MEAL_CUT') {
      return 'Xin cắt cơm trưa (tự động cập nhật vào Bảng công ăn)';
    }
    return '--';
  };

  const handlePullClick = () => {
    if (onPullRequests) {
      onPullRequests({
        customUrl: customUrl.trim() || undefined,
        customToken: customToken.trim() || undefined,
      });
    }
  };

  return (
    <div className="card table-card">
      <div className="card-header">
        <div className="table-title">
          <h3>Đơn Từ Đã Phê Duyệt Đồng Bộ Từ App Request (Tháng {month})</h3>
          <span className="badge-count">{filteredRequests.length} đơn</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            className="btn btn-secondary btn-sm"
            style={{ background: '#fffbeb', color: '#b45309', borderColor: '#fcd34d', fontWeight: 600 }}
            onClick={() => {
              setMealCutForm({
                employeeCode: user?.employeeCode || '',
                date: todayStr(),
                note: '',
              });
              setShowMealCutModal(true);
            }}
          >
            <UtensilsCrossed size={14} />
            <span>Xin cắt cơm</span>
          </button>

          {/* Nút Chủ động gọi API sang App Request kéo dữ liệu (chỉ hiện với vai trò được phép) */}
          {onPullRequests && (
          <button
            className="btn btn-primary btn-sm"
            onClick={handlePullClick}
            disabled={isPulling}
            style={{
              background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
              fontWeight: 700,
              boxShadow: '0 2px 8px rgba(99, 102, 241, 0.3)',
            }}
            title="Chủ động gọi API sang App Request để kéo danh sách đơn đã duyệt về"
          >
            <DownloadCloud size={16} className={isPulling ? 'spin' : ''} />
            <span>{isPulling ? 'Đang kéo dữ liệu...' : 'Kéo Đơn Từ App Request'}</span>
          </button>
          )}

          {/* Type Filter */}
          <div className="filter-group">
            <select
              className="form-control"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              style={{ fontSize: '0.85rem', padding: '6px 12px' }}
            >
              <option value="ALL">Tất cả loại đơn ({requests?.length || 0})</option>
              <option value="WORK_CONFIRM">
                Công tác / Xác nhận việc ({stats.workConfirm})
              </option>
              <option value="LEAVE">Nghỉ phép ({stats.leave})</option>
              <option value="OT">
                Làm thêm OT (
                {requests?.filter((r) => r.requestType === 'OT').length || 0})
              </option>
              <option value="ATTENDANCE_CONFIRM">Bù chấm công ({stats.confirm})</option>
              <option value="MEAL_CUT">Xin cắt cơm ({stats.mealCut || 0})</option>
            </select>
          </div>

          <button
            className="btn btn-secondary btn-sm"
            onClick={onRefresh}
            disabled={isLoading}
            title="Tải lại danh sách đơn đã lưu trong cơ sở dữ liệu"
          >
            <RefreshCw size={14} className={isLoading ? 'spin' : ''} />
            <span>Làm mới</span>
          </button>

          {onPullRequests && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setShowConfigModal(true)}
            title="Cài đặt địa chỉ API App Request"
          >
            <Settings size={14} />
          </button>
          )}
        </div>
      </div>

      {/* Mini KPI row for requests */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '12px',
          padding: '16px 24px',
          background: '#f8fafc',
          borderBottom: '1px solid var(--border-color)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: '#e0e7ff',
              color: '#4338ca',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <FileCheck size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Tổng đơn đã duyệt
            </div>
            <div
              style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1e293b' }}
            >
              {stats.total}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: '#dbeafe',
              color: '#1d4ed8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Briefcase size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Công tác / CV (CT)
            </div>
            <div
              style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1d4ed8' }}
            >
              {stats.workConfirm}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: '#fef3c7',
              color: '#b45309',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Calendar size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Đơn nghỉ phép
            </div>
            <div
              style={{ fontSize: '1.1rem', fontWeight: 700, color: '#b45309' }}
            >
              {stats.leave}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: '#ede9fe',
              color: '#6d28d9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Clock size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Tổng giờ tăng ca OT
            </div>
            <div
              style={{ fontSize: '1.1rem', fontWeight: 700, color: '#6d28d9' }}
            >
              {stats.otHours}h
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: '#e0f2fe',
              color: '#0284c7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <UserCheck size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Xác nhận bù công
            </div>
            <div
              style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0284c7' }}
            >
              {stats.confirm}
            </div>
          </div>
        </div>
      </div>

      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: '50px' }}>STT</th>
              <th style={{ width: '110px' }}>Mã Đơn</th>
              <th style={{ width: '150px' }}>Loại Đề Xuất</th>
              <th style={{ width: '90px' }}>Mã NV</th>
              <th>Họ và Tên</th>
              <th>Phòng Ban</th>
              <th style={{ width: '110px' }}>Ngày Áp Dụng</th>
              <th>Nội Dung Chi Tiết Được Duyệt</th>
              <th style={{ width: '120px' }}>Người Duyệt</th>
              <th style={{ width: '140px' }}>Thời Gian Duyệt</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan="10" className="text-center py-8">
                  Đang tải danh sách đơn từ đã duyệt...
                </td>
              </tr>
            ) : filteredRequests.length === 0 ? (
              <tr>
                <td colSpan="10" className="text-center py-8 text-muted">
                  <div>
                    Chưa có đơn từ nào trong tháng này.
                  </div>
                  <div style={{ marginTop: '8px' }}>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={handlePullClick}
                      disabled={isPulling}
                    >
                      <DownloadCloud size={14} />
                      <span>Bấm vào đây để Kéo đơn từ App Request</span>
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              filteredRequests.map((r, idx) => (
                <tr key={r.requestId || idx}>
                  <td
                    className="text-center"
                    style={{ fontWeight: 500, color: 'var(--text-muted)' }}
                  >
                    {idx + 1}
                  </td>
                  <td>
                    <code>{r.requestId}</code>
                  </td>
                  <td>{renderTypeBadge(r.requestType)}</td>
                  <td>
                    <strong>{r.employeeCode}</strong>
                  </td>
                  <td>
                    <strong>
                      {r.employeeName || `Mã máy ${r.machineUserId}`}
                    </strong>
                  </td>
                  <td>
                    <span
                      style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}
                    >
                      {r.departmentName || '--'}
                    </span>
                  </td>
                  <td>
                    <strong style={{ color: 'var(--primary)' }}>
                      {String(r.requestDate).slice(0, 10)}
                    </strong>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, color: '#1e293b' }}>
                      {renderDetails(r)}
                    </div>
                    {r.note && (
                      <div
                        style={{
                          fontSize: '0.78rem',
                          color: 'var(--text-muted)',
                          marginTop: 2,
                        }}
                      >
                        Lý do: {r.note}
                      </div>
                    )}
                  </td>
                  <td>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: '0.85rem',
                        color: '#059669',
                        fontWeight: 600,
                      }}
                    >
                      <ShieldCheck size={14} /> {r.approvedBy || 'Quản lý'}
                    </span>
                  </td>
                  <td>
                    <span
                      style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}
                    >
                      {r.approvedAt
                        ? r.approvedAt.slice(0, 16).replace('T', ' ')
                        : String(r.createdAt || '').slice(0, 16)}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Cấu hình kết nối App Request */}
      {showConfigModal && (
        <div className="modal-backdrop" onClick={() => setShowConfigModal(false)}>
          <div
            className="modal-card"
            style={{ maxWidth: '540px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Link size={18} /> Cấu Hình API App Request (Kéo Dữ Liệu)
              </h3>
              <button
                className="btn-close"
                onClick={() => setShowConfigModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: '20px' }}>
              <p
                style={{
                  fontSize: '0.88rem',
                  color: 'var(--text-muted)',
                  marginBottom: '16px',
                  lineHeight: '1.5',
                }}
              >
                Hệ thống Chấm Công sẽ chủ động gọi HTTP GET sang App Request để
                kéo các đơn xin nghỉ, tăng ca và xác nhận công tác đã duyệt về đối
                soát tự động.
              </p>

              <div style={{ marginBottom: '14px' }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    marginBottom: '6px',
                  }}
                >
                  Địa chỉ API App Request (Base URL):
                </label>
                <input
                  type="text"
                  className="form-control"
                  style={{ width: '100%' }}
                  placeholder="Ví dụ: http://192.168.1.100:5000/api/v1"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                />
                <span
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text-light)',
                    display: 'block',
                    marginTop: '4px',
                  }}
                >
                  Nếu để trống, hệ thống sẽ sử dụng <code>REQUEST_APP_API_BASE_URL</code> trong file <code>.env</code>.
                </span>
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    marginBottom: '6px',
                  }}
                >
                  API Token / Khóa xác thực (Nếu có):
                </label>
                <input
                  type="password"
                  className="form-control"
                  style={{ width: '100%' }}
                  placeholder="Bearer token hoặc API Key"
                  value={customToken}
                  onChange={(e) => setCustomToken(e.target.value)}
                />
              </div>

              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  padding: '12px',
                  fontSize: '0.8rem',
                  color: '#475569',
                }}
              >
                <strong>Quy chuẩn API trả về từ App Request:</strong>
                <pre
                  style={{
                    background: '#ffffff',
                    padding: '8px',
                    borderRadius: '4px',
                    marginTop: '6px',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  {`GET /requests/approved?month=YYYY-MM
Response: [
  {
    "requestId": "REQ-01",
    "type": "LEAVE" | "OT" | "WORK_CONFIRM",
    "employeeCode": "0493",
    "machineUserId": 171,
    "date": "2026-10-25",
    "details": { ... }
  }
]`}
                </pre>
              </div>
            </div>
            <div
              className="modal-footer"
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                padding: '14px 20px',
                borderTop: '1px solid var(--border-color)',
              }}
            >
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowConfigModal(false)}
              >
                Đóng
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setShowConfigModal(false);
                  handlePullClick();
                }}
              >
                <DownloadCloud size={14} />
                <span>Lưu & Kéo Dữ Liệu Ngay</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showMealCutModal && (
        <div className="modal-backdrop" onClick={() => setShowMealCutModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <UtensilsCrossed size={18} style={{ color: '#d97706' }} />
                Gửi đơn xin cắt cơm
              </h3>
              <button className="btn-icon" onClick={() => setShowMealCutModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  setSavingMealCut(true);
                  await apiPost('/api/v1/requests', {
                    requestId: `MC-${mealCutForm.employeeCode}-${mealCutForm.date}-${Date.now()}`,
                    type: 'MEAL_CUT',
                    employeeCode: mealCutForm.employeeCode.trim(),
                    date: mealCutForm.date,
                    note: mealCutForm.note.trim() || 'Xin cắt cơm trưa',
                    approvedBy: user?.employeeName || user?.employeeCode || 'NV',
                  });
                  setShowMealCutModal(false);
                  if (onRefresh) onRefresh();
                } catch (err) {
                  alert(`Lỗi gửi đơn cắt cơm: ${err.message}`);
                } finally {
                  setSavingMealCut(false);
                }
              }}
              style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              <div className="form-group">
                <label className="form-label">Mã nhân viên</label>
                <input
                  type="text"
                  required
                  className="form-control"
                  value={mealCutForm.employeeCode}
                  onChange={(e) => setMealCutForm({ ...mealCutForm, employeeCode: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Ngày cắt cơm</label>
                <input
                  type="date"
                  required
                  className="form-control"
                  value={mealCutForm.date}
                  onChange={(e) => setMealCutForm({ ...mealCutForm, date: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Lý do / Ghi chú</label>
                <input
                  type="text"
                  placeholder="VD: Xin nghỉ ăn trưa, đi công tác..."
                  className="form-control"
                  value={mealCutForm.note}
                  onChange={(e) => setMealCutForm({ ...mealCutForm, note: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowMealCutModal(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={savingMealCut}>
                  {savingMealCut ? 'Đang gửi...' : 'Xác nhận cắt cơm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
