import React, { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import { apiGet, apiPost } from '../api';
import useToast from '../hooks/useToast';
import Toast from '../components/Toast';
import { Fingerprint, RefreshCw, Wifi, WifiOff, Activity, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isReadOnly } from '../config/roles';

export default function DeviceManagerPage({ embedded = false }) {
  const { user } = useAuth();
  const readOnly = isReadOnly(user?.role, '/may-cham-cong');
  const { toasts, showToast } = useToast();

  const [deviceStatus, setDeviceStatus] = useState(null);
  const [realtimeStatus, setRealtimeStatus] = useState(null);
  const [dailyStatus, setDailyStatus] = useState(null);
  const [autoStatus, setAutoStatus] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadAll = async () => {
    try {
      const [dev, rt, daily, auto] = await Promise.all([
        apiGet('/api/v1/devices/status').catch((e) => ({ online: false, message: e.message })),
        apiGet('/api/v1/devices/realtime-sync/status').catch(() => null),
        apiGet('/api/v1/devices/daily-full-sync/status').catch(() => null),
        apiGet('/api/v1/devices/auto-sync/status').catch(() => null),
      ]);
      setDeviceStatus(dev);
      setRealtimeStatus(rt);
      setDailyStatus(daily);
      setAutoStatus(auto);
    } catch (err) {
      showToast(`Lỗi kiểm tra thiết bị: ${err.message}`, 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSyncNow = async () => {
    if (readOnly) return;
    try {
      setLoading(true);
      showToast('Đang kết nối máy chấm công để kéo bản ghi mới nhất...', 'info');
      const res = await apiPost('/api/v1/devices/sync', {});
      showToast(
        `Đồng bộ thành công! Nhận ${res.fetched || 0} bản ghi (Ghi mới: ${res.inserted || 0}, Bỏ qua: ${res.skipped || 0})`,
        'success',
      );
      loadAll();
    } catch (err) {
      showToast(`Lỗi đồng bộ: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReconnectRealtime = async () => {
    if (readOnly) return;
    try {
      setLoading(true);
      showToast('Đang kết nối lại luồng Realtime TCP...', 'info');
      await apiPost('/api/v1/devices/realtime-sync/reconnect', {});
      showToast('Đã gửi yêu cầu kết nối lại luồng Realtime', 'success');
      loadAll();
    } catch (err) {
      showToast(`Lỗi kết nối lại: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const isOnline = deviceStatus?.online;

  return (
    <div className={embedded ? '' : 'page'}>
      {!embedded && (
        <PageHeader
          title="Quản lý máy chấm công"
          subtitle={
            readOnly
              ? 'Theo dõi trạng thái kết nối mạng & dịch vụ đồng bộ máy Ronald Jack 9300 Pro Wifi'
              : 'Giám sát kết nối TCP/IP, cấu hình đồng bộ thời gian thực và kéo bản ghi thủ công'
          }
          actions={
            !readOnly && (
              <button className="btn btn-primary" onClick={handleSyncNow} disabled={loading}>
                <RefreshCw size={16} className={loading ? 'spin' : ''} /> Đồng bộ ngay
              </button>
            )
          }
        />
      )}

      {embedded && !readOnly && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginBottom: '16px' }}>
          <button className="btn btn-secondary btn-sm" onClick={loadAll} disabled={loading}>
            Làm mới trạng thái
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleSyncNow} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} /> Đồng bộ ngay
          </button>
        </div>
      )}

      <div className="kpi-grid">
        <div className={`kpi-card tone-${isOnline ? 'green' : 'red'}`}>
          <div className="kpi-top">
            <div>
              <div className="kpi-label">Trạng thái máy</div>
              <div className="kpi-value">{isOnline ? 'ONLINE' : 'OFFLINE'}</div>
            </div>
            <div className="kpi-icon">
              {isOnline ? <Wifi size={20} /> : <WifiOff size={20} />}
            </div>
          </div>
          <div className="kpi-hint">
            {deviceStatus?.device?.ip || '192.168.100.201'}:{deviceStatus?.device?.port || 5005} (Driver: {deviceStatus?.driver || 'Timmy'})
          </div>
        </div>

        <div className={`kpi-card tone-${realtimeStatus?.connected ? 'green' : 'orange'}`}>
          <div className="kpi-top">
            <div>
              <div className="kpi-label">Luồng Realtime</div>
              <div className="kpi-value">{realtimeStatus?.connected ? 'Đang chạy' : 'Mất kết nối'}</div>
            </div>
            <div className="kpi-icon">
              <Activity size={20} />
            </div>
          </div>
          <div className="kpi-hint">
            Đã nhận: {realtimeStatus?.received || 0} bản ghi quẹt
          </div>
        </div>

        <div className="kpi-card tone-blue">
          <div className="kpi-top">
            <div>
              <div className="kpi-label">Đồng bộ Full hàng ngày</div>
              <div className="kpi-value">{dailyStatus?.syncTime || '02:00'}</div>
            </div>
            <div className="kpi-icon">
              <CheckCircle2 size={20} />
            </div>
          </div>
          <div className="kpi-hint">
            Trạng thái: {dailyStatus?.enabled ? 'Đã bật' : 'Tắt'}
          </div>
        </div>
      </div>

      <div className="panel-grid two">
        <div className="panel">
          <div className="panel-title">Thông tin thiết bị kết nối</div>
          <div className="detail-list">
            <div><span>Tên thiết bị</span><strong>{deviceStatus?.device?.name || 'Ronald Jack 9300 Pro Wifi'}</strong></div>
            <div><span>Địa chỉ IP</span><strong>{deviceStatus?.device?.ip || '192.168.100.201'}</strong></div>
            <div><span>Cổng kết nối (Port)</span><strong>{deviceStatus?.device?.port || 5005}</strong></div>
            <div><span>Driver kết nối</span><strong>{deviceStatus?.driver || 'timmy'}</strong></div>
            <div><span>Thời gian phản hồi (Timeout)</span><strong>{deviceStatus?.device?.timeout || 8000} ms</strong></div>
            <div><span>Trạng thái ping TCP</span><strong style={{ color: isOnline ? 'var(--success)' : 'var(--danger)' }}>{deviceStatus?.message || (isOnline ? 'Sẵn sàng' : 'Không có phản hồi')}</strong></div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-title">Chi tiết luồng đồng bộ thời gian thực (Realtime)</div>
          <div className="detail-list">
            <div><span>Bật/Tắt tự động</span><strong>{realtimeStatus?.enabled ? 'Đang bật' : 'Tắt'}</strong></div>
            <div><span>Trạng thái socket</span><strong style={{ color: realtimeStatus?.connected ? 'var(--success)' : 'var(--warning)' }}>{realtimeStatus?.connected ? 'Connected' : 'Disconnected'}</strong></div>
            <div><span>Lần nhận log gần nhất</span><strong>{realtimeStatus?.lastEventAt ? new Date(realtimeStatus.lastEventAt).toLocaleString('vi-VN') : '--'}</strong></div>
            <div><span>Số bản ghi ghi mới</span><strong>{realtimeStatus?.inserted || 0}</strong></div>
            <div><span>Lỗi gần nhất</span><strong style={{ color: 'var(--danger)' }}>{realtimeStatus?.lastError || 'Không có lỗi'}</strong></div>
          </div>

          {!readOnly && (
            <div style={{ marginTop: '16px' }}>
              <button className="btn btn-secondary btn-sm" onClick={handleReconnectRealtime} disabled={loading}>
                <RefreshCw size={14} className={loading ? 'spin' : ''} /> Khởi động lại socket Realtime
              </button>
            </div>
          )}
        </div>
      </div>

      <Toast toasts={toasts} />
    </div>
  );
}

