import React, { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import { Lock, Unlock } from 'lucide-react';
import useToast from '../hooks/useToast';
import Toast from '../components/Toast';
import { apiGet, apiPost, thisMonthStr } from '../api';

export default function PeriodLockPage({ embedded = false }) {
  const { toasts, showToast } = useToast();
  const [selectedMonth, setSelectedMonth] = useState(thisMonthStr());
  const [lockedMonths, setLockedMonths] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadLocks = async () => {
    try {
      const rows = await apiGet('/api/v1/settings/period-locks');
      const locked = (rows || []).filter((r) => r.isLocked).map((r) => r.monthPeriod);
      setLockedMonths(locked);
    } catch (err) {
      showToast(`Lỗi tải trạng thái chốt công: ${err.message}`, 'error');
    }
  };

  useEffect(() => {
    loadLocks();
  }, []);

  const isLocked = lockedMonths.includes(selectedMonth);

  const handleToggleLock = async () => {
    if (isLocked) {
      if (!window.confirm(`Bạn có chắc muốn MỞ KHÓA công tháng ${selectedMonth}? Dữ liệu có thể bị tính toán lại khi có lượt quẹt mới.`)) return;
    } else {
      if (!window.confirm(`Xác nhận KHÓA CÔNG tháng ${selectedMonth}? Sau khi khóa, dữ liệu công tháng này sẽ cố định để chuyển cho kế toán tính lương.`)) return;
    }
    try {
      setLoading(true);
      await apiPost('/api/v1/settings/period-locks', {
        monthPeriod: selectedMonth,
        isLocked: !isLocked,
      });
      showToast(
        isLocked
          ? `Đã mở khóa dữ liệu công tháng ${selectedMonth}`
          : `Đã chốt và khóa công tháng ${selectedMonth} thành công!`,
        isLocked ? 'info' : 'success',
      );
      await loadLocks();
    } catch (err) {
      showToast(`Lỗi cập nhật chốt công: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={embedded ? '' : 'page'}>
      {!embedded && (
        <PageHeader
          title="Chốt công tháng"
          subtitle="Khóa dữ liệu chấm công sau khi kiểm tra xong để chuyển bộ phận kế toán tính lương"
        />
      )}

      <div className="panel" style={{ maxWidth: '650px' }}>
        <div className="panel-title">Chọn kỳ công cần chốt</div>

        <div style={{ display: 'flex', gap: '16px', alignItems: 'center', marginBottom: '20px' }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Tháng công:</label>
            <input
              type="month"
              className="form-control"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            />
          </div>

          <div style={{ marginTop: '24px' }}>
            <span
              className={`badge-status ${isLocked ? 'status-present' : 'status-leave'}`}
              style={{ fontSize: '0.9rem', padding: '6px 14px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              {isLocked ? <Lock size={15} aria-hidden="true" /> : <Unlock size={15} aria-hidden="true" />}
              {isLocked ? 'ĐÃ KHÓA CÔNG' : 'ĐANG MỞ (CHO PHÉP TÍNH LẠI)'}
            </span>
          </div>
        </div>

        <div className={`notice ${isLocked ? 'info' : 'warn'}`} style={{ marginBottom: '20px' }}>
          {isLocked ? (
            <div>
              <strong>Kỳ công đã được chốt và lưu trữ.</strong> Dữ liệu đã an toàn và sẵn sàng xuất báo cáo Excel cho bảng lương.
            </div>
          ) : (
            <div>
              <strong>Kỳ công chưa khóa.</strong> Các lượt chấm công mới hoặc đơn từ được duyệt thêm từ App Request sẽ tiếp tục tự động cập nhật vào bảng công tháng này.
            </div>
          )}
        </div>

        <button
          className={`btn ${isLocked ? 'btn-secondary' : 'btn-primary'}`}
          onClick={handleToggleLock}
        >
          {isLocked ? <Unlock size={16} /> : <Lock size={16} />}
          <span>{isLocked ? 'Mở khóa kỳ công' : 'Chốt & Khóa công tháng'}</span>
        </button>
      </div>

      <Toast toasts={toasts} />
    </div>
  );
}

