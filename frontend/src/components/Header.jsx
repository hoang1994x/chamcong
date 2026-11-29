import React from 'react';
import { Fingerprint, RefreshCw, Users } from 'lucide-react';

export default function Header({
  deviceStatus,
  isSyncing,
  onSyncNow,
  onPullHrm,
  isPullingHrm,
}) {
  const isOnline = deviceStatus?.online;

  return (
    <header className="app-header">
      <div className="header-left">
        <div className="brand-logo">
          <Fingerprint size={28} />
        </div>
        <div className="brand-info">
          <h1>Máy chấm công & đồng bộ dữ liệu</h1>
          <p className="subtitle">
            {deviceStatus?.device?.name || 'Ronald Jack 9300 Pro Wifi'} &bull; TCP/IP{' '}
            {deviceStatus?.device?.ip || '192.168.100.201'}:{deviceStatus?.device?.port || 5005}
          </p>
        </div>
      </div>

      <div className="header-right">
        <div className={`device-badge ${isOnline ? 'online' : deviceStatus ? 'offline' : 'checking'}`}>
          <span className="status-dot"></span>
          <span>
            {isOnline
              ? `Máy Hoạt Động (Port ${deviceStatus?.device?.port || 5005})`
              : deviceStatus
              ? `Mất Kết Nối (${deviceStatus?.message || 'Offline'})`
              : 'Đang kiểm tra máy...'}
          </span>
        </div>

        {onPullHrm && (
          <button
            className="btn btn-secondary"
            onClick={onPullHrm}
            disabled={isPullingHrm}
            title="Gọi API sang App HRM để cập nhật danh sách nhân viên mới nhất"
          >
            <Users size={16} className={isPullingHrm ? 'spin' : ''} />
            <span>{isPullingHrm ? 'Đang kéo HRM...' : 'Đồng Bộ HRM'}</span>
          </button>
        )}

        <button
          className="btn btn-primary"
          onClick={onSyncNow}
          disabled={isSyncing}
          title="Kéo dữ liệu quẹt thẻ mới nhất từ máy Ronald Jack 9300 Pro Wifi"
        >
          <RefreshCw size={18} className={isSyncing ? 'spin' : ''} />
          <span>{isSyncing ? 'Đang Đồng Bộ...' : 'Đồng Bộ Ngay'}</span>
        </button>
      </div>
    </header>
  );
}
