import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Clock, Plane, Timer } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import KpiCard from '../components/KpiCard';
import { useAuth } from '../context/AuthContext';
import { apiGet, thisMonthStr, todayStr } from '../api';

const STATUS_CLASS = {
  present: 'day-present',
  absent: 'day-absent',
  weekend: 'day-weekend',
  future: 'day-future',
  leave: 'day-leave',
  leave_half: 'day-leave',
  work_confirm: 'day-work',
};

const LEGEND = [
  ['day-present', 'Đi làm'],
  ['day-absent', 'Vắng'],
  ['day-leave', 'Nghỉ phép'],
  ['day-work', 'Công tác'],
  ['day-weekend', 'Nghỉ / Lễ'],
];

/** Lấy bản ghi công tháng của 1 nhân viên (dùng chung cho Dashboard nhân viên) */
export function useMyMonthly(month) {
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: '', data: null, record: null });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await apiGet(`/api/v1/attendance-records/monthly-summary?month=${month}`);
      const record = (data?.records || []).find((r) => Number(r.machineUserId) === Number(user?.machineUserId)) || null;
      setState({ loading: false, error: '', data, record });
    } catch (err) {
      setState({ loading: false, error: err.message, data: null, record: null });
    }
  }, [month, user?.machineUserId]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}

export default function MyAttendancePage() {
  const { user } = useAuth();
  const [month, setMonth] = useState(thisMonthStr());
  const { loading, error, data, record } = useMyMonthly(month);
  const [selectedDay, setSelectedDay] = useState(null);

  const today = todayStr();
  const days = data?.daysMeta || [];

  // Ô trống đầu tháng để lịch bắt đầu từ Thứ 2
  const leadingBlanks = useMemo(() => {
    if (!days.length) return 0;
    const first = new Date(`${days[0].date}T00:00:00`).getDay(); // 0 = CN
    return (first + 6) % 7;
  }, [days]);

  const detail = selectedDay && record ? record.days?.[selectedDay.day] : null;

  return (
    <div className="page">
      <PageHeader
        title="Công của tôi"
        subtitle={`${user?.employeeName} • ${user?.employeeCode} • ${user?.departmentName}`}
        actions={
          <input type="month" className="form-control" value={month} onChange={(e) => setMonth(e.target.value)} />
        }
      />

      {error && <div className="form-error">Lỗi tải dữ liệu: {error}</div>}

      <div className="kpi-grid">
        <KpiCard label="Ngày công" value={record?.totalDaysWorked ?? '--'} hint={`Tháng ${month}`} icon={CalendarCheck} tone="blue" />
        <KpiCard label="Tổng giờ làm" value={record ? `${record.totalWorkHours}h` : '--'} hint={`TB ${record?.averageHoursPerDay ?? 0}h/ngày`} icon={Clock} tone="green" />
        <KpiCard label="Ngày nghỉ phép" value={record?.totalLeaveDays ?? '--'} hint="Theo đơn đã duyệt" icon={Plane} tone="orange" />
        <KpiCard label="Giờ OT được duyệt" value={record ? `${record.totalApprovedOtHours}h` : '--'} hint="Theo đơn OT" icon={Timer} tone="teal" />
      </div>

      <div className="panel-grid two">
        <div className="panel">
          <div className="panel-title">Lịch chấm công tháng {month}</div>
          {loading ? (
            <div className="panel-empty">Đang tải...</div>
          ) : !record ? (
            <div className="panel-empty">Không tìm thấy dữ liệu chấm công của bạn (mã chấm công {user?.machineUserId}).</div>
          ) : (
            <>
              <div className="cal-grid">
                {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => (
                  <div key={d} className="cal-head">{d}</div>
                ))}
                {Array.from({ length: leadingBlanks }).map((_, i) => (
                  <div key={`b${i}`} className="cal-cell blank" />
                ))}
                {days.map((d) => {
                  const info = record.days?.[d.day];
                  const cls = STATUS_CLASS[info?.status] || '';
                  return (
                    <button
                      key={d.day}
                      className={`cal-cell ${cls} ${d.date === today ? 'today' : ''} ${selectedDay?.day === d.day ? 'selected' : ''}`}
                      onClick={() => setSelectedDay(d)}
                      title={d.holidayName || ''}
                    >
                      <span className="cal-day">{d.day}</span>
                      <span className="cal-code">{info?.code || ''}</span>
                      {info?.checkIn && <span className="cal-time">{info.checkIn.slice(0, 5)}</span>}
                    </button>
                  );
                })}
              </div>
              <div className="cal-legend">
                {LEGEND.map(([cls, label]) => (
                  <span key={cls}><i className={`legend-dot ${cls}`} />{label}</span>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="panel">
          <div className="panel-title">Chi tiết ngày</div>
          {!detail ? (
            <div className="panel-empty">Chọn một ngày trên lịch để xem chi tiết.</div>
          ) : (
            <div className="detail-list">
              <div><span>Ngày</span><strong>{selectedDay.date} ({selectedDay.dayOfWeek})</strong></div>
              <div><span>Ký hiệu</span><strong>{detail.code || '--'}</strong></div>
              <div><span>Giờ vào</span><strong>{detail.checkIn || '--'}</strong></div>
              <div><span>Giờ ra</span><strong>{detail.checkOut || '--'}</strong></div>
              <div><span>Số giờ</span><strong>{detail.workHoursFormatted || '--'}</strong></div>
              <div><span>Số lần quẹt</span><strong>{detail.punchCount ?? 0}</strong></div>
              {detail.punchTimes?.length > 0 && (
                <div><span>Các lần quẹt</span><strong>{detail.punchTimes.join(', ')}</strong></div>
              )}
              {detail.approvedOtHours > 0 && <div><span>OT duyệt</span><strong>{detail.approvedOtHours}h</strong></div>}
              {detail.requestNote && <div><span>Ghi chú</span><strong>{detail.requestNote}</strong></div>}
            </div>
          )}
          <p className="panel-note">
            Quên chấm công / cần bù công? Vui lòng tạo đơn trên <strong>App Request</strong>. Đơn sau khi duyệt sẽ tự cập nhật vào bảng công.
          </p>
        </div>
      </div>
    </div>
  );
}
