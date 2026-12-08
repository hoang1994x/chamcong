import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Cake,
  CalendarCheck,
  CheckCircle2,
  Clock,
  DollarSign,
  Fingerprint,
  Gift,
  Plane,
  Settings,
  Timer,
  TrendingUp,
  UserCheck,
  UserMinus,
  UserX,
  Users,
  Wallet,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import KpiCard from '../components/KpiCard';
import MiniPetCard from '../components/MiniPetCard';
import { useAuth } from '../context/AuthContext';
import { apiGet, formatDateTime, thisMonthStr, todayStr } from '../api';
import { useMyMonthly } from './MyAttendancePage';
import { formatMoney, formatVND } from '../utils/format';

const ATTENDED = ['present', 'confirmed', 'work_confirm'];

function useDaily(date) {
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  useEffect(() => {
    let alive = true;
    apiGet(`/api/v1/attendance-records/daily-summary?date=${date}`)
      .then((data) => alive && setState({ loading: false, data, error: '' }))
      .catch((err) => alive && setState({ loading: false, data: null, error: err.message }));
    return () => {
      alive = false;
    };
  }, [date]);
  return state;
}

function useDeviceStatus() {
  const [status, setStatus] = useState({});
  useEffect(() => {
    Promise.allSettled([
      apiGet('/api/v1/devices/status'),
      apiGet('/api/v1/devices/realtime-sync/status'),
      apiGet('/api/v1/devices/daily-full-sync/status'),
    ]).then(([device, realtime, daily]) =>
      setStatus({
        device: device.value,
        realtime: realtime.value,
        daily: daily.value,
      }),
    );
  }, []);
  return status;
}

function StatusList({ rows }) {
  return (
    <div className="status-list">
      {rows.map(([label, value, tone]) => (
        <div key={label} className="status-row">
          <span>{label}</span>
          <strong className={tone ? `text-${tone}` : ''}>{value}</strong>
        </div>
      ))}
    </div>
  );
}

function PersonTable({ rows, empty, columns }) {
  if (!rows.length) return <div className="panel-empty">{empty}</div>;
  return (
    <div className="mini-table-wrap">
      <table className="mini-table">
        <thead>
          <tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.machineUserId}-${i}`}>
              {columns.map((c) => <td key={c.key}>{c.render ? c.render(r) : r[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Nhân viên
// ---------------------------------------------------------------------------
function EmployeeDashboard() {
  const { user } = useAuth();
  const month = thisMonthStr();
  const { record, data, loading } = useMyMonthly(month);
  const today = todayStr();
  const todayMeta = data?.daysMeta?.find((d) => d.date === today);
  const todayInfo = todayMeta && record ? record.days?.[todayMeta.day] : null;

  const recentDays = useMemo(() => {
    if (!record || !data?.daysMeta) return [];
    return data.daysMeta
      .filter((d) => d.date <= today)
      .slice(-7)
      .reverse()
      .map((d) => ({ ...d, info: record.days?.[d.day] }));
  }, [record, data, today]);

  const lateOrMissing = recentDays.filter((d) => d.info?.punchCount === 1).length;

  return (
    <>
      <div className="kpi-grid">
        <KpiCard label="Ngày công tháng này" value={record?.totalDaysWorked ?? '--'} hint={`Tháng ${month}`} icon={CalendarCheck} tone="blue" />
        <KpiCard label="Tổng giờ làm" value={record ? `${record.totalWorkHours}h` : '--'} hint={`TB ${record?.averageHoursPerDay ?? 0}h/ngày`} icon={Clock} tone="green" />
        <KpiCard label="Ngày nghỉ phép" value={record?.totalLeaveDays ?? '--'} hint="Theo đơn đã duyệt" icon={Plane} tone="orange" />
        <KpiCard label="Giờ OT được duyệt" value={record ? `${record.totalApprovedOtHours}h` : '--'} hint="Theo đơn OT" icon={Timer} tone="teal" />
      </div>
      <div className="panel-grid three">
        <div className="panel">
          <div className="panel-title">Hôm nay ({today})</div>
          {loading ? (
            <div className="panel-empty">Đang tải...</div>
          ) : (
            <StatusList
              rows={[
                ['Giờ vào', todayInfo?.checkIn || 'Chưa chấm', todayInfo?.checkIn ? 'green' : 'red'],
                ['Giờ ra', todayInfo?.checkOut || '--'],
                ['Số lần quẹt', todayInfo?.punchCount ?? 0],
                ['Trạng thái', todayInfo?.code || '--'],
              ]}
            />
          )}
        </div>
        <div className="panel">
          <div className="panel-title">7 ngày gần đây</div>
          <PersonTable
            rows={recentDays}
            empty="Chưa có dữ liệu"
            columns={[
              { key: 'date', label: 'Ngày', render: (r) => `${r.dayOfWeek} ${r.date.slice(8)}/${r.date.slice(5, 7)}` },
              { key: 'in', label: 'Vào', render: (r) => r.info?.checkIn?.slice(0, 5) || '--' },
              { key: 'out', label: 'Ra', render: (r) => r.info?.checkOut?.slice(0, 5) || '--' },
              { key: 'code', label: 'Công', render: (r) => r.info?.code || '' },
            ]}
          />
        </div>
        <div className="panel">
          <div className="panel-title">Thông báo</div>
          <div className="notice-list">
            {lateOrMissing > 0 && (
              <div className="notice warn">
                <strong>Thiếu giờ chấm</strong>
                Có {lateOrMissing} ngày gần đây chỉ quẹt 1 lần. Tạo đơn bù công trên App Request nếu cần.
              </div>
            )}
            <div className="notice info">
              <strong>Đơn từ</strong>
              Tạo đơn nghỉ phép / OT / bù công trên App Request. <Link to="/don-tu">Xem đơn đã duyệt</Link>
            </div>
            <div className="notice">
              <strong>Xin chào {user?.employeeName}</strong>
              Xem lịch công chi tiết tại <Link to="/cong-cua-toi">Công của tôi</Link>.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Quản lý / HR / Ban giám đốc (cùng khung, khác phạm vi)
// ---------------------------------------------------------------------------
function TeamDashboard({ scopeDepartments, showDevice, showDeptBreakdown }) {
  const today = todayStr();
  const { data, loading, error } = useDaily(today);
  const device = useDeviceStatus();

  const scopeDeptSet = useMemo(() => {
    if (!Array.isArray(scopeDepartments) || scopeDepartments.length === 0) return null;
    return new Set(scopeDepartments.map((d) => String(d || '').trim().toLowerCase()));
  }, [scopeDepartments]);

  const records = useMemo(() => {
    const all = data?.records || [];
    return scopeDeptSet
      ? all.filter((r) => !r.isSupport && scopeDeptSet.has(String(r.departmentName || '').trim().toLowerCase()))
      : all;
  }, [data, scopeDeptSet]);

  const attended = records.filter((r) => ATTENDED.includes(r.status));
  const leave = records.filter((r) => r.status === 'leave');
  const absent = records.filter((r) => r.status === 'absent');
  const missingOut = records.filter((r) => r.punchCount === 1);
  const rate = records.length ? Math.round((attended.length / records.length) * 100) : 0;

  const deptRows = useMemo(() => {
    const map = new Map();
    for (const r of records) {
      const cur = map.get(r.departmentName) || { departmentName: r.departmentName, total: 0, attended: 0, machineUserId: r.departmentName };
      cur.total += 1;
      if (ATTENDED.includes(r.status)) cur.attended += 1;
      map.set(r.departmentName, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.departmentName.localeCompare(b.departmentName));
  }, [records]);

  return (
    <>
      {error && <div className="form-error">Lỗi tải dữ liệu: {error}</div>}
      <div className="kpi-grid">
        <KpiCard label={scopeDeptSet ? 'Nhân sự phòng' : 'Tổng nhân sự'} value={loading ? '--' : records.length} hint={scopeDeptSet ? scopeDepartments.join(', ') : 'Toàn công ty'} icon={Users} tone="blue" />
        <KpiCard label="Có mặt hôm nay" value={loading ? '--' : attended.length} hint={`Tỷ lệ ${rate}%`} icon={CheckCircle2} tone="green" />
        <KpiCard label="Vắng chưa có đơn" value={loading ? '--' : absent.length} hint={`${leave.length} nghỉ phép có đơn`} icon={UserX} tone="red" />
        <KpiCard label="Thiếu giờ ra / quẹt 1 lần" value={loading ? '--' : missingOut.length} hint="Cần kiểm tra cuối ngày" icon={AlertTriangle} tone="orange" />
      </div>

      <div className="panel-grid three">
        <div className="panel">
          <div className="panel-title">Tình hình hôm nay</div>
          <div className="big-rate">
            <span>{rate}%</span> có mặt
          </div>
          <StatusList
            rows={[
              ['Có mặt', attended.length],
              ['Nghỉ phép (có đơn)', leave.length, 'orange'],
              ['Vắng', absent.length, 'red'],
              ['Quẹt 1 lần', missingOut.length, 'orange'],
            ]}
          />
        </div>

        {showDevice ? (
          <div className="panel">
            <div className="panel-title">Máy chấm công & đồng bộ</div>
            <StatusList
              rows={[
                ['Máy chấm công', device.device?.online ? 'Đang kết nối' : 'Mất kết nối', device.device?.online ? 'green' : 'red'],
                ['Đồng bộ realtime', device.realtime?.connected ? 'Đang chạy' : device.realtime?.enabled ? 'Đang kết nối lại' : 'Tắt', device.realtime?.connected ? 'green' : 'orange'],
                ['Sự kiện gần nhất', formatDateTime(device.realtime?.lastEventAt)],
                ['Đồng bộ full gần nhất', formatDateTime(device.daily?.lastSuccessAt)],
              ]}
            />
            <p className="panel-note">
              {device.device?.online ? <Wifi size={14} /> : <WifiOff size={14} />} Trạng thái kết nối máy chấm công
            </p>
          </div>
        ) : (
          <div className="panel">
            <div className="panel-title">Vắng mặt hôm nay</div>
            <PersonTable
              rows={absent.slice(0, 8)}
              empty="Không có ai vắng hôm nay"
              columns={[
                { key: 'employeeCode', label: 'Mã NV' },
                { key: 'employeeName', label: 'Họ tên' },
              ]}
            />
          </div>
        )}

        <div className="panel">
          <div className="panel-title">Thông báo</div>
          <div className="notice-list">
            {device.device && !device.device.online && showDevice && (
              <div className="notice danger">
                <strong>Mất kết nối máy chấm công!</strong>
                {device.device.message || 'Kiểm tra mạng / nguồn máy chấm công.'}
              </div>
            )}
            {missingOut.length > 0 && (
              <div className="notice warn">
                <strong>Quẹt thiếu</strong>
                {missingOut.length} nhân sự mới quẹt 1 lần hôm nay.
              </div>
            )}
            {absent.length > 0 && (
              <div className="notice info">
                <strong>Vắng mặt</strong>
                {absent.length} nhân sự chưa chấm công và chưa có đơn.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="panel-grid two">
        <div className="panel">
          <div className="panel-header-row">
            <div className="panel-title">Nhân sự quẹt thiếu hôm nay</div>
            <Link className="btn btn-secondary btn-sm" to="/cham-cong">Xem bảng công</Link>
          </div>
          <PersonTable
            rows={missingOut.slice(0, 10)}
            empty="Không có trường hợp nào"
            columns={[
              { key: 'employeeName', label: 'Họ tên' },
              { key: 'departmentName', label: 'Phòng ban' },
              { key: 'checkIn', label: 'Giờ quẹt' },
            ]}
          />
        </div>
        {showDeptBreakdown ? (
          <div className="panel">
            <div className="panel-title">Tỷ lệ có mặt theo phòng ban</div>
            <PersonTable
              rows={deptRows}
              empty="Chưa có dữ liệu"
              columns={[
                { key: 'departmentName', label: 'Phòng ban' },
                { key: 'att', label: 'Có mặt', render: (r) => `${r.attended}/${r.total}` },
                {
                  key: 'rate',
                  label: 'Tỷ lệ',
                  render: (r) => {
                    const p = r.total ? Math.round((r.attended / r.total) * 100) : 0;
                    return (
                      <div className="rate-bar"><div style={{ width: `${p}%` }} /><span>{p}%</span></div>
                    );
                  },
                },
              ]}
            />
          </div>
        ) : (
          <div className="panel">
            <div className="panel-title">Nghỉ phép hôm nay</div>
            <PersonTable
              rows={leave}
              empty="Không có ai nghỉ phép"
              columns={[
                { key: 'employeeName', label: 'Họ tên' },
                { key: 'statusCode', label: 'Loại' },
                { key: 'requestNote', label: 'Ghi chú' },
              ]}
            />
          </div>
        )}
      </div>

      {showDeptBreakdown && <PayrollAnalyticsSection />}
    </>
  );
}

// ---------------------------------------------------------------------------
// Báo cáo Phân tích Lương & Chi phí (Từ Cham_cong_va_Tinh_luong.html)
// ---------------------------------------------------------------------------
function PayrollAnalyticsSection() {
  const [targetMonth, setTargetMonth] = useState(thisMonthStr());
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    apiGet(`/api/v1/payroll/analytics?month=${targetMonth}`)
      .then((res) => {
        if (alive) {
          setData(res);
          setLoading(false);
          setError('');
        }
      })
      .catch((err) => {
        if (alive) {
          setError(err.message || 'Không thể tải phân tích lương');
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [targetMonth]);

  const totalGross = useMemo(() => {
    return data?.departmentStats?.reduce((s, d) => s + (d.gross || 0), 0) || 0;
  }, [data]);

  const totalChiPhi = useMemo(() => {
    return data?.departmentStats?.reduce((s, d) => s + (d.chiPhiDN || 0), 0) || 0;
  }, [data]);

  const totalThucLinh = useMemo(() => {
    return data?.departmentStats?.reduce((s, d) => s + (d.thucLinh || 0), 0) || 0;
  }, [data]);

  return (
    <div className="analytics-section" style={{ marginTop: 32 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <BarChart3 size={20} style={{ color: 'var(--primary)' }} aria-hidden="true" />
            <span>Phân tích Quỹ lương &amp; Chi phí Doanh nghiệp ({targetMonth})</span>
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#64748b' }}>
            Cơ cấu chi phí bảo hiểm, thuế TNCN, top thu nhập và chế độ phúc lợi nhân sự
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <input
            type="month"
            className="form-input"
            value={targetMonth}
            onChange={(e) => setTargetMonth(e.target.value)}
            style={{ padding: '6px 12px', fontSize: '0.85rem' }}
          />
          <Link to="/bang-luong" className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <span>Bảng lương</span>
            <ArrowRight size={14} />
          </Link>
          <Link to="/bao-cao-thue" className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <span>Quyết toán thuế</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {loading && <div className="panel" style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>Đang tổng hợp báo cáo phân tích...</div>}
      {error && <div className="notice danger" style={{ marginBottom: 16 }}>{error}</div>}

      {!loading && data && (
        <>
          <div className="kpi-grid">
            <KpiCard
              label="Tổng quỹ Gross tháng"
              value={formatVND(totalGross)}
              hint={`Thực lĩnh: ${formatVND(totalThucLinh)}`}
              icon={Wallet}
              tone="blue"
            />
            <KpiCard
              label="Chi phí DN phải trả"
              value={formatVND(totalChiPhi)}
              hint="Gross + BH DN 23.5%"
              icon={DollarSign}
              tone="green"
            />
            <KpiCard
              label="Top nhân sự nghỉ"
              value={data.topAbsentees?.length || 0}
              hint="Có nghỉ phép hoặc không lương"
              icon={UserMinus}
              tone="orange"
            />
            <KpiCard
              label="Sinh nhật tháng này"
              value={`${data.birthdays?.length || 0} nhân sự`}
              hint={`Tháng ${targetMonth.slice(5)}`}
              icon={Gift}
              tone="teal"
            />
          </div>

          <div className="panel-grid two" style={{ marginTop: 16 }}>
            {/* Cơ cấu chi phí theo phòng ban */}
            <div className="panel">
              <div className="panel-header-row">
                <div className="panel-title">Quỹ lương & Chi phí theo Phòng ban</div>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{data.departmentStats?.length || 0} đơn vị</span>
              </div>
              <div className="table-responsive-box">
                <table className="mini-table">
                  <thead>
                    <tr>
                      <th>Phòng ban</th>
                      <th style={{ textAlign: 'center' }}>NS</th>
                      <th style={{ textAlign: 'right' }}>Tổng Gross</th>
                      <th style={{ textAlign: 'right' }}>Chi phí DN</th>
                      <th style={{ minWidth: 90 }}>Tỷ trọng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.departmentStats?.map((d) => {
                      const pct = totalChiPhi ? Math.round((d.chiPhiDN / totalChiPhi) * 100) : 0;
                      return (
                        <tr key={d.department}>
                          <td style={{ fontWeight: 600 }}>{d.department}</td>
                          <td style={{ textAlign: 'center' }}>{d.count}</td>
                          <td style={{ textAlign: 'right' }}>{formatVND(d.gross)}</td>
                          <td style={{ textAlign: 'right', fontWeight: 600, color: '#059669' }}>{formatVND(d.chiPhiDN)}</td>
                          <td>
                            <div className="rate-bar" title={`${pct}% chi phí DN`}>
                              <div style={{ width: `${Math.min(100, pct)}%` }} />
                              <span>{pct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Cột phải: Top thu nhập & Top nghỉ việc */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Top 5 Thu nhập Gross cao nhất */}
              <div className="panel">
                <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <TrendingUp size={16} className="text-green" />
                  <span>Top 5 Thu nhập Gross cao nhất</span>
                </div>
                <PersonTable
                  rows={data.topEarners || []}
                  empty="Không có dữ liệu"
                  columns={[
                    { key: 'employeeCode', label: 'Mã' },
                    { key: 'employeeName', label: 'Họ tên', render: (r) => <strong>{r.employeeName}</strong> },
                    { key: 'departmentName', label: 'Phòng ban' },
                    { key: 'gross', label: 'Gross', render: (r) => formatVND(r.gross) },
                    { key: 'thucLinh', label: 'Thực lĩnh', render: (r) => <span style={{ color: '#059669', fontWeight: 600 }}>{formatVND(r.thucLinh)}</span> },
                  ]}
                />
              </div>

              {/* Top nghỉ nhiều nhất */}
              <div className="panel">
                <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <UserMinus size={16} className="text-orange" />
                  <span>Top nhân sự nghỉ nhiều nhất tháng</span>
                </div>
                <PersonTable
                  rows={data.topAbsentees || []}
                  empty="Không có nhân sự nghỉ nhiều trong tháng"
                  columns={[
                    { key: 'employeeCode', label: 'Mã' },
                    { key: 'employeeName', label: 'Họ tên' },
                    { key: 'departmentName', label: 'Phòng ban' },
                    { key: 'congNghiPhep', label: 'Phép', render: (r) => `${r.congNghiPhep}d` },
                    { key: 'congKhongLuong', label: 'K.Lương', render: (r) => <span style={{ color: r.congKhongLuong >= 14 ? '#dc2626' : 'inherit', fontWeight: r.congKhongLuong >= 14 ? 600 : 400 }}>{r.congKhongLuong}d</span> },
                    { key: 'leaveDays', label: 'Tổng nghỉ', render: (r) => <strong>{r.leaveDays} ngày</strong> },
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Hàng sinh nhật nhân viên trong tháng */}
          <div className="panel" style={{ marginTop: 16 }}>
            <div className="panel-header-row">
              <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Gift size={18} style={{ color: '#ec4899' }} aria-hidden="true" />
                <span>Sinh nhật nhân viên trong tháng {targetMonth.slice(5)}</span>
              </div>
              <span className="badge" style={{ background: '#fdf2f8', color: '#db2777', border: '1px solid #fbcfe8' }}>
                {data.birthdays?.length || 0} thành viên
              </span>
            </div>
            {(!data.birthdays || data.birthdays.length === 0) ? (
              <div className="panel-empty">Không có nhân sự nào sinh nhật trong tháng {targetMonth.slice(5)}</div>
            ) : (
              <div className="table-responsive-box">
                <table className="mini-table">
                  <thead>
                    <tr>
                      <th style={{ width: 120 }}>Ngày sinh</th>
                      <th>Mã NV</th>
                      <th>Họ và tên</th>
                      <th>Chức vụ</th>
                      <th>Phòng ban</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.birthdays.map((b) => (
                      <tr key={b.employeeCode}>
                        <td>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 8px', borderRadius: 6, background: '#fdf2f8', color: '#db2777', fontWeight: 600, fontSize: '0.8rem' }}>
                            <Cake size={13} aria-hidden="true" /> {b.birthDate || `${b.birthDay}/${targetMonth.slice(5)}`}
                          </span>
                        </td>
                        <td><code>{b.employeeCode}</code></td>
                        <td><strong>{b.employeeName}</strong></td>
                        <td>{b.positionName || '--'}</td>
                        <td>{b.departmentName || 'Chưa phân bổ'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------
function AdminDashboard() {
  const device = useDeviceStatus();
  const realtime = device.realtime || {};
  return (
    <>
      <div className="kpi-grid">
        <KpiCard label="Máy chấm công" value={device.device?.online ? 'Online' : 'Offline'} hint={device.device?.message || ''} icon={Fingerprint} tone={device.device?.online ? 'green' : 'red'} />
        <KpiCard label="Realtime nhận" value={realtime.received ?? '--'} hint={`Ghi mới ${realtime.inserted ?? 0}`} icon={Wifi} tone="blue" />
        <KpiCard label="Đồng bộ full" value={device.daily?.syncTime || '--'} hint={`Gần nhất: ${formatDateTime(device.daily?.lastSuccessAt)}`} icon={Clock} tone="teal" />
        <KpiCard label="Lỗi gần nhất" value={realtime.lastError || device.daily?.lastError ? 'Có' : 'Không'} hint={realtime.lastError || device.daily?.lastError || 'Hệ thống ổn định'} icon={AlertTriangle} tone="orange" />
      </div>
      <div className="panel-grid two">
        <div className="panel">
          <div className="panel-title">Đồng bộ realtime</div>
          <StatusList
            rows={[
              ['Bật', realtime.enabled ? 'Có' : 'Không'],
              ['Đang kết nối', realtime.connected ? 'Có' : 'Không', realtime.connected ? 'green' : 'red'],
              ['Kết nối gần nhất', formatDateTime(realtime.lastConnectedAt)],
              ['Sự kiện gần nhất', formatDateTime(realtime.lastEventAt)],
            ]}
          />
        </div>
        <div className="panel">
          <div className="panel-title">Việc cần làm</div>
          <div className="notice-list">
            <div className="notice info">
              <strong>Xác thực HRM (JWT Cookie)</strong>
              Hệ thống đang sử dụng đăng nhập chính thống và phân quyền theo vai trò tài khoản HRM.
            </div>
            <div className="notice info">
              <strong>Phân quyền & Cấu hình</strong>
              Mọi thiết lập cấu hình và phân quyền hệ thống được quản lý tập trung tại mục Cài đặt hệ thống.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function AdminComprehensiveDashboard() {
  const [activeTab, setActiveTab] = useState('system'); // 'system' | 'company' | 'personal'

  return (
    <>
      <div style={{ display: 'flex', gap: 8, marginBottom: 18, background: '#f1f5f9', padding: '4px', borderRadius: 8, width: 'fit-content', flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'system' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('system')}
        >
          <Settings size={15} aria-hidden="true" /> Trạng thái Máy &amp; Kết nối
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'company' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('company')}
        >
          <BarChart3 size={15} aria-hidden="true" /> Tổng quan Vận hành &amp; Quỹ lương
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'personal' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('personal')}
        >
          <UserCheck size={15} aria-hidden="true" /> Chấm công cá nhân
        </button>
      </div>

      {activeTab === 'system' && <AdminDashboard />}
      {activeTab === 'company' && <TeamDashboard showDevice showDeptBreakdown />}
      {activeTab === 'personal' && <EmployeeDashboard />}
    </>
  );
}

export default function DashboardPage() {
  const { user, getAllowedDepartments } = useAuth();
  const role = user?.role;
  const managerDepts = getAllowedDepartments();

  const subtitle = {
    employee: 'Theo dõi công và giờ làm của bạn',
    manager: `Tình hình chấm công phòng ${managerDepts.join(', ') || user?.departmentName}`,
    hr: 'Tình hình chấm công toàn công ty và trạng thái đồng bộ',
    director: 'Tổng hợp chấm công toàn công ty',
    admin: 'Trung tâm quản trị & kiểm tra toàn diện hệ thống',
  }[role];

  return (
    <div className="page">
      <PageHeader title="Tổng quan" subtitle={subtitle} />
      {user?.machineUserId && <MiniPetCard machineUserId={user.machineUserId} />}
      {role === 'employee' && <EmployeeDashboard />}
      {role === 'manager' && <TeamDashboard scopeDepartments={managerDepts} showDeptBreakdown={managerDepts.length > 1} />}
      {role === 'hr' && <TeamDashboard showDevice showDeptBreakdown />}
      {role === 'director' && <TeamDashboard showDeptBreakdown />}
      {role === 'admin' && <AdminComprehensiveDashboard />}
    </div>
  );
}

