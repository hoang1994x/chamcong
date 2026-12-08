import React, { useEffect, useRef, useState, useCallback } from 'react';
import PageHeader from '../components/PageHeader';
import { apiGet, apiPost, thisMonthStr, todayStr } from '../api';
import { PetArtwork } from '../components/PetArtwork';
import { getVerifiedGpsPosition, isNativeApp, getNativePlatform } from '../utils/nativeGps';
import { useAuth } from '../context/AuthContext';
import useToast from '../hooks/useToast';
import Toast from '../components/Toast';
import {
  Camera,
  MapPin,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
  Eye,
  X,
  User,
  ArrowRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';

// Công thức Haversine tính khoảng cách (mét)
function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

export default function MobilePunchPage() {
  const { user } = useAuth();
  const { toasts, showToast } = useToast();

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  // Time clock
  const [currentTime, setCurrentTime] = useState(new Date());

  // Camera & GPS state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [coords, setCoords] = useState(null);
  const [gpsError, setGpsError] = useState('');
  const [isGettingGps, setIsGettingGps] = useState(false);

  // Locations & Geofence
  const [locations, setLocations] = useState([]);
  const [nearestLocation, setNearestLocation] = useState(null);
  const [distance, setDistance] = useState(null);
  const [isInsideGeofence, setIsInsideGeofence] = useState(false);

  // Cấu hình xác minh GPS từ Cài đặt hệ thống
  const [requireGpsVerification, setRequireGpsVerification] = useState(true);
  const [requireNativeAppForGps, setRequireNativeAppForGps] = useState(false);
  const [mockInfo, setMockInfo] = useState({ isMock: false, reason: '' });

  // Punching state
  const [isPunching, setIsPunching] = useState(false);
  const [lastPunchResult, setLastPunchResult] = useState(null);
  const [petRewardInfo, setPetRewardInfo] = useState(null);
  const [todayPunches, setTodayPunches] = useState([]);

  // Preview photo modal
  const [viewPhotoUrl, setViewPhotoUrl] = useState(null);

  // 1. Clock interval
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // 2. Fetch locations, GPS verification setting & Today punches
  const loadLocations = useCallback(async () => {
    try {
      const [locRes, genRes] = await Promise.all([
        apiGet('/api/v1/locations'),
        apiGet('/api/v1/settings/general').catch(() => null),
      ]);
      setLocations(locRes || []);
      if (genRes && typeof genRes.requireGpsVerification === 'boolean') {
        setRequireGpsVerification(genRes.requireGpsVerification);
      }
      if (genRes && typeof genRes.requireNativeAppForGps === 'boolean') {
        setRequireNativeAppForGps(genRes.requireNativeAppForGps);
      }
    } catch (err) {
      console.warn('Lỗi tải danh sách địa điểm:', err);
    }
  }, []);

  const loadTodayPunches = useCallback(async () => {
    if (!user?.machineUserId) return;
    try {
      const res = await apiGet(
        `/api/v1/attendance-records/mobile-punches?machineUserId=${user.machineUserId}&date=${todayStr()}`,
      );
      setTodayPunches(res || []);
    } catch {
      // Ignore
    }
  }, [user?.machineUserId]);

  useEffect(() => {
    loadLocations();
    loadTodayPunches();
  }, [loadLocations, loadTodayPunches]);

  // 3. Start Camera (luôn cố gắng mở camera trước)
  const startCamera = useCallback(async () => {
    setCameraError('');
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraActive(false);
        setCameraError('Trình duyệt không hỗ trợ mở Camera trực tiếp qua HTTP. Chế độ ảnh chụp tự động sẽ được kích hoạt thay thế.');
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 640 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play().catch(() => {});
          setCameraActive(true);
        };
      }
    } catch (err) {
      setCameraActive(false);
      setCameraError('Chưa cấp quyền truy cập Camera hoặc thiết bị không có Camera. Hệ thống sẽ tự động tạo ảnh chụp bằng chứng xác thực.');
    }
  }, []);

  // 4. Request GPS Location (ưu tiên Native Anti-Fake-GPS nếu chạy trên App Mobile)
  const requestLocation = useCallback(async () => {
    setIsGettingGps(true);
    setGpsError('');
    setMockInfo({ isMock: false, reason: '' });

    try {
      const pos = await getVerifiedGpsPosition();
      setIsGettingGps(false);

      if (pos.isMockLocation) {
        const reasonText = pos.mockReason ? ` (${pos.mockReason})` : '';
        setMockInfo({ isMock: true, reason: pos.mockReason || 'Mock location detected' });
        setCoords(null);
        setDistance(null);
        setIsInsideGeofence(false);
        setGpsError(`Phát hiện giả lập vị trí (Fake GPS)${reasonText}! Vui lòng tắt Fake GPS để chấm công.`);
        return;
      }

      const lat = pos.latitude;
      const lng = pos.longitude;
      setCoords({ lat, lng, accuracy: pos.accuracy, provider: pos.provider || '' });

      if (locations.length > 0) {
        let nearest = locations[0];
        let minDist = calculateDistanceMeters(lat, lng, nearest.latitude, nearest.longitude);

        for (let i = 1; i < locations.length; i++) {
          const d = calculateDistanceMeters(lat, lng, locations[i].latitude, locations[i].longitude);
          if (d < minDist) {
            minDist = d;
            nearest = locations[i];
          }
        }

        setNearestLocation(nearest);
        setDistance(minDist);
        setIsInsideGeofence(minDist <= nearest.radiusMeters);
      }
    } catch (err) {
      setIsGettingGps(false);
      let msg = err?.message || 'Lỗi không xác định khi lấy GPS';
      if (err?.code === 1) msg = 'Bạn đã từ chối cấp quyền vị trí GPS!';
      else if (err?.code === 2) msg = 'Không bắt được tín hiệu vệ tinh GPS!';
      else if (err?.code === 3) msg = 'Quá thời gian lấy vị trí GPS!';
      setGpsError(msg);
    }
  }, [locations]);

  useEffect(() => {
    startCamera();
    requestLocation();

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [startCamera, requestLocation]);

  useEffect(() => {
    if (coords && locations.length > 0 && !nearestLocation) {
      let nearest = locations[0];
      let minDist = calculateDistanceMeters(coords.lat, coords.lng, nearest.latitude, nearest.longitude);

      for (let i = 1; i < locations.length; i++) {
        const d = calculateDistanceMeters(coords.lat, coords.lng, locations[i].latitude, locations[i].longitude);
        if (d < minDist) {
          minDist = d;
          nearest = locations[i];
        }
      }

      setNearestLocation(nearest);
      setDistance(minDist);
      setIsInsideGeofence(minDist <= nearest.radiusMeters);
    }
  }, [coords, locations, nearestLocation]);

  // 5. Chụp ảnh & Chấm công
  const handlePunch = async (punchType) => {
    if (!user || !user.machineUserId) {
      showToast('Chưa có thông tin nhân viên đăng nhập! Vui lòng chọn tài khoản nhân viên trước.', 'error');
      return;
    }

    if (requireNativeAppForGps && !isNativeApp()) {
      showToast('Hệ thống đang bật chế độ chỉ cho phép chấm công GPS trên App Mobile DKPharma.', 'error');
      return;
    }

    if (mockInfo.isMock) {
      showToast('Phát hiện giả lập vị trí (Fake GPS)! Vui lòng tắt Fake GPS để chấm công.', 'error');
      return;
    }

    if (requireGpsVerification && !coords) {
      showToast('Đang chờ lấy vị trí GPS, vui lòng thử lại sau vài giây!', 'error');
      requestLocation();
      return;
    }

    if (requireGpsVerification && !isInsideGeofence) {
      showToast(
        `Vị trí không hợp lệ! Bạn đang cách ${nearestLocation?.name || 'công ty'} ${distance}m (bán kính cho phép: ${nearestLocation?.radiusMeters}m).`,
        'error',
      );
      return;
    }

    try {
      setIsPunching(true);
      showToast(`Đang ghi nhận chấm công ${punchType === 'in' ? 'VÀO' : 'RA'}...`, 'info');

      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');

      const video = videoRef.current;
      const hasLiveVideo = cameraActive && video && video.videoWidth > 0;

      if (hasLiveVideo) {
        // Chụp khung hình từ Video thực tế
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      } else {
        // Fallback tạo ảnh xác thực có nền và thông tin nhân viên
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        grad.addColorStop(0, '#065f46');
        grad.addColorStop(1, '#0f172a');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Vẽ biểu tượng avatar
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(canvas.width / 2, 170, 70, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 36px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText((user.employeeName || 'NV').slice(0, 2).toUpperCase(), canvas.width / 2, 182);

        // Tên nhân viên
        ctx.font = 'bold 24px Inter, sans-serif';
        ctx.fillText(user.employeeName, canvas.width / 2, 280);

        ctx.font = '16px Inter, sans-serif';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`Mã NV: ${user.employeeCode} | Mã máy #${user.machineUserId} | ${user.departmentName || 'DK Pharma'}`, canvas.width / 2, 310);
      }

      // Thêm dải Watermark đóng dấu ngày giờ & vị trí
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(0, canvas.height - 50, canvas.width, 50);
      ctx.fillStyle = '#10b981';
      ctx.font = 'bold 15px Inter, sans-serif';
      ctx.textAlign = 'left';
      const watermarkText = `[${punchType === 'in' ? 'CHECK-IN' : 'CHECK-OUT'}] ${user.employeeName} (${user.employeeCode}) • ${currentTime.toLocaleString('vi-VN')} • GPS: ${coords ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : 'Không bắt buộc GPS'}`;
      ctx.fillText(watermarkText, 14, canvas.height - 20);

      const photoBase64 = canvas.toDataURL('image/jpeg', 0.85);

      const payload = {
        employeeCode: user.employeeCode,
        machineUserId: Number(user.machineUserId),
        latitude: coords ? coords.lat : (nearestLocation?.latitude || 21.028511),
        longitude: coords ? coords.lng : (nearestLocation?.longitude || 105.854444),
        photoBase64,
        punchType,
        deviceInfo: navigator.userAgent.slice(0, 100),
        isNativeApp: isNativeApp(),
        nativePlatform: getNativePlatform(),
        isMockLocation: Boolean(mockInfo.isMock),
        mockReason: mockInfo.reason || undefined,
      };

      const res = await apiPost('/api/v1/attendance-records/mobile-punch', payload);

      setLastPunchResult(res);
      setPetRewardInfo(null);
      showToast(res.message || `Đã ghi nhận chấm công ${punchType === 'in' ? 'VÀO' : 'RA'} thành công!`, 'success');
      loadTodayPunches();

      // Đồng bộ thưởng Linh Thú ngay sau khi chấm công thành công
      apiGet(`/api/v1/gamification/me?machineUserId=${user.machineUserId}&month=${thisMonthStr()}&forceSync=1`)
        .then((g) => setPetRewardInfo(g))
        .catch(() => {});
    } catch (err) {
      showToast(`Chấm công thất bại: ${err.message}`, 'error');
    } finally {
      setIsPunching(false);
    }
  };

  const timeFormatted = currentTime.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const dateFormatted = currentTime.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  return (
    <div className="page" style={{ maxWidth: '850px', margin: '0 auto' }}>
      <PageHeader
        title="Chấm công GPS & Chụp ảnh khuôn mặt"
        subtitle={`Nhân viên: ${user?.employeeName || 'Chưa đăng nhập'} • Mã NV: ${user?.employeeCode || '--'} • Mã máy #${user?.machineUserId || '--'}`}
      />

      {/* Cảnh báo nếu chưa có tài khoản nhân viên */}
      {!user && (
        <div className="notice danger" style={{ marginBottom: '16px' }}>
          <strong>Chưa chọn tài khoản nhân viên!</strong> Vui lòng vào trang{' '}
          <Link to="/login" style={{ fontWeight: 700, textDecoration: 'underline' }}>
            Đăng nhập / Chọn nhân viên
          </Link>{' '}
          để hệ thống biết bạn là ai trước khi chấm công.
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
        {/* Khung Camera & Thao tác bấm công */}
        <div className="panel" style={{ textAlign: 'center' }}>
          {/* Đồng hồ số thời gian thực */}
          <div style={{ marginBottom: '16px' }}>
            <div style={{ fontSize: '2.4rem', fontWeight: 800, color: '#059669', letterSpacing: '1px', lineHeight: 1.1 }}>
              {timeFormatted}
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '4px', textTransform: 'capitalize' }}>
              {dateFormatted}
            </div>
          </div>

          {/* Khung Camera Selfie */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: '340px',
              height: '340px',
              margin: '0 auto 16px',
              borderRadius: '24px',
              overflow: 'hidden',
              background: '#0f172a',
              boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
              border: '3px solid',
              borderColor: !requireGpsVerification || isInsideGeofence ? '#10b981' : '#f59e0b',
            }}
          >
            {/* Luôn giữ thẻ video trong DOM để không bị mất ref */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transform: 'scaleX(-1)',
                display: cameraActive ? 'block' : 'none',
              }}
            />

            {!cameraActive && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  color: '#94a3b8',
                  padding: '24px',
                  background: 'linear-gradient(135deg, #064e3b 0%, #0f172a 100%)',
                }}
              >
                <div
                  style={{
                    width: '80px',
                    height: '80px',
                    borderRadius: '50%',
                    background: 'rgba(16, 185, 129, 0.2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '12px',
                    color: '#10b981',
                  }}
                >
                  <User size={40} />
                </div>
                <div style={{ color: '#ffffff', fontWeight: 700, fontSize: '1.1rem', marginBottom: '4px' }}>
                  {user?.employeeName || 'Chưa đăng nhập'}
                </div>
                <p style={{ fontSize: '0.78rem', color: '#a7f3d0', margin: '0 0 12px', lineHeight: 1.4 }}>
                  {cameraError || 'Đang mở Camera...'}
                </p>
                <button className="btn btn-secondary btn-sm" onClick={startCamera}>
                  <RefreshCw size={13} /> Thử mở lại Camera
                </button>
              </div>
            )}

            {/* Khung hướng dẫn khuôn mặt (Oval overlay) */}
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: '180px',
                height: '240px',
                border: '2px dashed rgba(255, 255, 255, 0.6)',
                borderRadius: '50%',
                pointerEvents: 'none',
              }}
            />
          </div>

          <canvas ref={canvasRef} style={{ display: 'none' }} />

          {/* 2 Nút Bấm Chấm Công Vào / Ra */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <button
              className="btn btn-primary"
              style={{
                padding: '14px',
                fontSize: '1rem',
                fontWeight: 700,
                background: '#059669',
                borderColor: '#059669',
                borderRadius: '12px',
                boxShadow: '0 4px 12px rgba(5, 150, 105, 0.25)',
              }}
              onClick={() => handlePunch('in')}
              disabled={isPunching}
            >
              <Camera size={18} /> {isPunching ? 'Đang gửi...' : 'Chấm CÔNG VÀO'}
            </button>

            <button
              className="btn btn-primary"
              style={{
                padding: '14px',
                fontSize: '1rem',
                fontWeight: 700,
                background: '#2563eb',
                borderColor: '#2563eb',
                borderRadius: '12px',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
              }}
              onClick={() => handlePunch('out')}
              disabled={isPunching}
            >
              <Camera size={18} /> {isPunching ? 'Đang gửi...' : 'Chấm CÔNG RA'}
            </button>
          </div>
        </div>

        {/* Trạng thái GPS & Lịch sử trong ngày */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Card trạng thái GPS */}
          <div className="panel">
            <div className="panel-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={18} /> Vị trí chấm công (GPS)
              </span>
              <button
                className="btn btn-secondary btn-sm"
                onClick={requestLocation}
                disabled={isGettingGps}
                title="Lấy lại tọa độ GPS hiện tại"
              >
                <RefreshCw size={13} className={isGettingGps ? 'spin' : ''} /> {isGettingGps ? 'Đang lấy...' : 'Lấy lại vị trí'}
              </button>
            </div>

            {gpsError ? (
              <div className="notice danger" style={{ margin: 0 }}>
                <strong>Lỗi vị trí:</strong> {gpsError}
              </div>
            ) : coords ? (
              <div className="detail-list">
                <div>
                  <span>Tọa độ thiết bị hiện tại</span>
                  <strong>{coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}</strong>
                </div>
                <div>
                  <span>Sai số bắt sóng (Accuracy)</span>
                  <strong>
                    &plusmn;{Math.round(coords.accuracy)} mét
                    {coords.provider ? ` (${coords.provider})` : ''}
                  </strong>
                </div>
                <div>
                  <span>Địa điểm chấm công so khớp</span>
                  <strong>{nearestLocation?.name || 'Trụ sở DK Pharma'}</strong>
                </div>
                <div>
                  <span>Tọa độ tâm địa điểm</span>
                  <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
                    {nearestLocation?.latitude?.toFixed(6)}, {nearestLocation?.longitude?.toFixed(6)}
                  </span>
                </div>
                <div>
                  <span>Khoảng cách đo được</span>
                  <strong style={{ color: isInsideGeofence ? 'var(--success)' : 'var(--danger)', fontSize: '1.05rem' }}>
                    {distance !== null ? (distance >= 1000 ? `${(distance / 1000).toFixed(2)} km` : `${distance} mét`) : '--'}
                  </strong>
                </div>
                <div>
                  <span>Bán kính cho phép</span>
                  <strong>{nearestLocation?.radiusMeters || 100} mét</strong>
                </div>
                <div>
                  <span>Trạng thái kiểm tra</span>
                  <span
                    className={`badge-status ${!requireGpsVerification || isInsideGeofence ? 'status-present' : 'status-absent'}`}
                    style={{ fontWeight: 700 }}
                  >
                    {isInsideGeofence
                      ? '✅ ĐÃ Ở TRONG VÙNG HỢP LỆ'
                      : !requireGpsVerification
                      ? '🔓 KHÔNG BẮT BUỘC GPS (THEO CÀI ĐẶT)'
                      : '❌ NGOÀI BÁN KÍNH CHO PHÉP'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="panel-empty">Đang kết nối vệ tinh GPS để lấy vị trí...</div>
            )}
          </div>

          {/* Lịch sử chấm công di động trong ngày */}
          <div className="panel" style={{ flex: 1 }}>
            <div className="panel-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Lịch sử chấm hôm nay ({todayPunches.length} lần)</span>
              <Link to="/cham-cong" style={{ fontSize: '0.82rem', color: '#059669', display: 'flex', alignItems: 'center', gap: '4px' }}>
                Xem Bảng Công <ArrowRight size={13} />
              </Link>
            </div>

            {todayPunches.length === 0 ? (
              <div className="panel-empty" style={{ padding: '24px 16px' }}>
                Hôm nay bạn chưa thực hiện lần chấm công di động nào. Nhấn nút <strong>"Chấm CÔNG VÀO"</strong> ở khung bên trái để chấm công!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {todayPunches.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      background: '#f8fafc',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <img
                        src={p.photoUrl}
                        alt="Selfie"
                        style={{
                          width: '46px',
                          height: '46px',
                          borderRadius: '50%',
                          objectFit: 'cover',
                          border: '2px solid #10b981',
                          cursor: 'pointer',
                        }}
                        onClick={() => setViewPhotoUrl(p.photoUrl)}
                        title="Click để xem ảnh lớn"
                      />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                          <span
                            className={`badge-status ${p.punchType === 'in' ? 'status-present' : 'status-work'}`}
                            style={{ marginRight: '6px', fontSize: '0.75rem', padding: '3px 8px' }}
                          >
                            {p.punchType === 'in' ? 'VÀO' : 'RA'}
                          </span>
                          {p.punchTime?.slice(11, 19)}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {p.locationName || 'Công ty'} • Cách {p.distanceMeters}m
                        </div>
                      </div>
                    </div>

                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => setViewPhotoUrl(p.photoUrl)}
                      title="Xem ảnh bằng chứng"
                    >
                      <Eye size={14} /> Xem ảnh
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal phóng to ảnh selfie đã chụp */}
      {viewPhotoUrl && (
        <div className="modal-backdrop" onClick={() => setViewPhotoUrl(null)}>
          <div className="modal-card" style={{ maxWidth: '440px', padding: '16px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Ảnh bằng chứng chấm công</h3>
              <button className="icon-btn" onClick={() => setViewPhotoUrl(null)}>
                <X size={18} />
              </button>
            </div>
            <img
              src={viewPhotoUrl}
              alt="Ảnh chụp chấm công"
              style={{ width: '100%', borderRadius: '12px', border: '1px solid var(--border-color)', display: 'block' }}
            />
          </div>
        </div>
      )}

      {/* Popup thông báo kết quả sau khi bấm */}
      {lastPunchResult && (
        <div className="modal-backdrop" onClick={() => setLastPunchResult(null)}>
          <div className="modal-card" style={{ maxWidth: '420px', textAlign: 'center', padding: '24px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <CheckCircle2 size={32} />
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 8px' }}>Chấm công thành công!</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: '0 0 16px', lineHeight: 1.5 }}>
              {lastPunchResult.message}
            </p>
            {lastPunchResult.photoUrl && (
              <img
                src={lastPunchResult.photoUrl}
                alt="Selfie vừa chụp"
                style={{ width: '150px', height: '150px', borderRadius: '50%', objectFit: 'cover', margin: '0 auto 16px', border: '3px solid #10b981', display: 'block' }}
              />
            )}
            {petRewardInfo?.activePet && (
              <div
                style={{
                  background: 'linear-gradient(135deg, #ecfdf5 0%, #fffbeb 100%)',
                  border: '1px solid #a7f3d0',
                  borderRadius: '14px',
                  padding: '12px',
                  marginBottom: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  textAlign: 'left',
                }}
              >
                <PetArtwork
                  species={petRewardInfo.activePet.species}
                  variant={petRewardInfo.activePet.variant}
                  rarity={petRewardInfo.activePet.rarity}
                  stage={petRewardInfo.activePet.stage}
                  status={petRewardInfo.activePet.status}
                  isHatched={petRewardInfo.activePet.isHatched}
                  size={74}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#065f46' }}>
                    🎉 {petRewardInfo.activePet.customName} đã được ăn!
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#334155', marginTop: '2px' }}>
                    {petRewardInfo.todayEvent
                      ? `+${petRewardInfo.todayEvent.expDelta} EXP • +${petRewardInfo.todayEvent.coinsDelta} Xu${petRewardInfo.todayEvent.earlyChestAvailable && !petRewardInfo.todayEvent.earlyChestOpened ? ' • 🎁 Mở khóa Rương Sáng Sớm!' : ''}`
                      : `Tổng Xu hiện có: ${petRewardInfo.profile?.coins || 0} Xu`}
                  </div>
                  <Link
                    to="/vuon-thu"
                    style={{ fontSize: '0.78rem', fontWeight: 700, color: '#059669', display: 'inline-block', marginTop: '4px' }}
                    onClick={() => setLastPunchResult(null)}
                  >
                    Vào Vườn Thú xem ngay →
                  </Link>
                </div>
              </div>
            )}
            <button className="btn btn-primary" style={{ width: '100%', padding: '12px', fontWeight: 700 }} onClick={() => setLastPunchResult(null)}>
              Đóng
            </button>
          </div>
        </div>
      )}

      <Toast toasts={toasts} />
    </div>
  );
}
