import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Eye,
  MapPin,
  RefreshCw,
  Unlock,
  User,
  XCircle,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import PageHeader from '../components/PageHeader';
import { apiGet, apiPost, todayStr } from '../api';
import {
  getNativePlatform,
  getVerifiedGpsPosition,
  isNativeApp,
} from '../utils/nativeGps';
import { useAuth } from '../context/AuthContext';
import useToast from '../hooks/useToast';

interface AttendanceLocation {
  id?: string | number;
  name?: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

interface GeneralSettingsResponse {
  requireGpsVerification?: boolean;
  requireNativeAppForGps?: boolean;
}

interface GpsCoords {
  lat: number;
  lng: number;
  accuracy: number;
  provider: string;
}

interface MockInfo {
  isMock: boolean;
  reason: string;
}

type PunchType = 'in' | 'out';

interface MobilePunchRecord {
  id: string | number;
  photoUrl?: string;
  punchType: PunchType | (string & {});
  punchTime?: string;
  locationName?: string;
  distanceMeters?: number;
}

interface MobilePunchResponse {
  message?: string;
  photoUrl?: string;
}

interface GpsErrorShape {
  code?: number;
  message?: string;
}

// Công thức Haversine tính khoảng cách (mét)
function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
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

function findNearestLocation(
  lat: number,
  lng: number,
  locations: AttendanceLocation[],
): { nearest: AttendanceLocation; minDist: number } {
  let nearest = locations[0];
  let minDist = calculateDistanceMeters(lat, lng, nearest.latitude, nearest.longitude);

  for (let i = 1; i < locations.length; i++) {
    const d = calculateDistanceMeters(lat, lng, locations[i].latitude, locations[i].longitude);
    if (d < minDist) {
      minDist = d;
      nearest = locations[i];
    }
  }

  return { nearest, minDist };
}

function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-border pb-2 last:border-b-0 last:pb-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold text-foreground">{children}</dd>
    </div>
  );
}

export default function MobilePunchPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Time clock
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  // Camera & GPS state
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string>('');
  const [coords, setCoords] = useState<GpsCoords | null>(null);
  const [gpsError, setGpsError] = useState<string>('');
  const [isGettingGps, setIsGettingGps] = useState<boolean>(false);

  // Locations & Geofence
  const [locations, setLocations] = useState<AttendanceLocation[]>([]);
  const [nearestLocation, setNearestLocation] = useState<AttendanceLocation | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [isInsideGeofence, setIsInsideGeofence] = useState<boolean>(false);

  // Cấu hình xác minh GPS từ Cài đặt hệ thống
  const [requireGpsVerification, setRequireGpsVerification] = useState<boolean>(true);
  const [requireNativeAppForGps, setRequireNativeAppForGps] = useState<boolean>(false);
  const [mockInfo, setMockInfo] = useState<MockInfo>({ isMock: false, reason: '' });

  // Punching state
  const [isPunching, setIsPunching] = useState<boolean>(false);
  const [lastPunchResult, setLastPunchResult] = useState<MobilePunchResponse | null>(null);
  const [todayPunches, setTodayPunches] = useState<MobilePunchRecord[]>([]);

  // Preview photo modal
  const [viewPhotoUrl, setViewPhotoUrl] = useState<string | null>(null);

  // 1. Clock interval
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // 2. Fetch locations, GPS verification setting & Today punches
  const loadLocations = useCallback(async () => {
    try {
      const [locRes, genRes] = await Promise.all([
        apiGet<AttendanceLocation[] | null>('/api/v1/locations'),
        apiGet<GeneralSettingsResponse | null>('/api/v1/settings/general').catch(() => null),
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
      const res = await apiGet<MobilePunchRecord[] | null>(
        `/api/v1/attendance-records/mobile-punches?machineUserId=${user.machineUserId}&date=${todayStr()}`,
      );
      setTodayPunches(res || []);
    } catch {
      // Ignore
    }
  }, [user?.machineUserId]);

  useEffect(() => {
    void loadLocations();
    void loadTodayPunches();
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
        setCameraError(
          'Trình duyệt không hỗ trợ mở Camera trực tiếp qua HTTP. Chế độ ảnh chụp tự động sẽ được kích hoạt thay thế.',
        );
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
          videoRef.current?.play().catch(() => {});
          setCameraActive(true);
        };
      }
    } catch {
      setCameraActive(false);
      setCameraError(
        'Chưa cấp quyền truy cập Camera hoặc thiết bị không có Camera. Hệ thống sẽ tự động tạo ảnh chụp bằng chứng xác thực.',
      );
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
        setGpsError(
          `Phát hiện giả lập vị trí (Fake GPS)${reasonText}! Vui lòng tắt Fake GPS để chấm công.`,
        );
        return;
      }

      const lat = pos.latitude;
      const lng = pos.longitude;
      setCoords({ lat, lng, accuracy: pos.accuracy, provider: pos.provider || '' });

      if (locations.length > 0) {
        const { nearest, minDist } = findNearestLocation(lat, lng, locations);
        setNearestLocation(nearest);
        setDistance(minDist);
        setIsInsideGeofence(minDist <= nearest.radiusMeters);
      }
    } catch (err: unknown) {
      setIsGettingGps(false);
      const gpsErr = err as GpsErrorShape | null | undefined;
      let msg = gpsErr?.message || 'Lỗi không xác định khi lấy GPS';
      if (gpsErr?.code === 1) msg = 'Bạn đã từ chối cấp quyền vị trí GPS!';
      else if (gpsErr?.code === 2) msg = 'Không bắt được tín hiệu vệ tinh GPS!';
      else if (gpsErr?.code === 3) msg = 'Quá thời gian lấy vị trí GPS!';
      setGpsError(msg);
    }
  }, [locations]);

  useEffect(() => {
    void startCamera();
    void requestLocation();

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [startCamera, requestLocation]);

  useEffect(() => {
    if (coords && locations.length > 0 && !nearestLocation) {
      const { nearest, minDist } = findNearestLocation(coords.lat, coords.lng, locations);
      setNearestLocation(nearest);
      setDistance(minDist);
      setIsInsideGeofence(minDist <= nearest.radiusMeters);
    }
  }, [coords, locations, nearestLocation]);

  // 5. Chụp ảnh & Chấm công
  const handlePunch = async (punchType: PunchType) => {
    if (!user || !user.machineUserId) {
      showToast(
        'Chưa có thông tin nhân viên đăng nhập! Vui lòng chọn tài khoản nhân viên trước.',
        'error',
      );
      return;
    }

    if (requireNativeAppForGps && !isNativeApp()) {
      showToast(
        'Hệ thống đang bật chế độ chỉ cho phép chấm công GPS trên App Mobile DKPharma.',
        'error',
      );
      return;
    }

    if (mockInfo.isMock) {
      showToast(
        'Phát hiện giả lập vị trí (Fake GPS)! Vui lòng tắt Fake GPS để chấm công.',
        'error',
      );
      return;
    }

    if (requireGpsVerification && !coords) {
      showToast('Đang chờ lấy vị trí GPS, vui lòng thử lại sau vài giây!', 'error');
      void requestLocation();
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
      if (!ctx) {
        throw new Error('Không thể khởi tạo khung vẽ ảnh.');
      }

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
        ctx.fillText(
          (user.employeeName || 'NV').slice(0, 2).toUpperCase(),
          canvas.width / 2,
          182,
        );

        // Tên nhân viên
        ctx.font = 'bold 24px Inter, sans-serif';
        ctx.fillText(user.employeeName || '', canvas.width / 2, 280);

        ctx.font = '16px Inter, sans-serif';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(
          `Mã NV: ${user.employeeCode || ''} | Mã máy #${user.machineUserId} | ${user.departmentName || 'DK Pharma'}`,
          canvas.width / 2,
          310,
        );
      }

      // Thêm dải Watermark đóng dấu ngày giờ & vị trí
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(0, canvas.height - 50, canvas.width, 50);
      ctx.fillStyle = '#10b981';
      ctx.font = 'bold 15px Inter, sans-serif';
      ctx.textAlign = 'left';
      const watermarkText = `[${punchType === 'in' ? 'CHECK-IN' : 'CHECK-OUT'}] ${user.employeeName || ''} (${user.employeeCode || ''}) • ${currentTime.toLocaleString('vi-VN')} • GPS: ${coords ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : 'Không bắt buộc GPS'}`;
      ctx.fillText(watermarkText, 14, canvas.height - 20);

      const photoBase64 = canvas.toDataURL('image/jpeg', 0.85);

      const payload = {
        employeeCode: user.employeeCode,
        machineUserId: Number(user.machineUserId),
        latitude: coords ? coords.lat : nearestLocation?.latitude || 21.028511,
        longitude: coords ? coords.lng : nearestLocation?.longitude || 105.854444,
        photoBase64,
        punchType,
        deviceInfo: navigator.userAgent.slice(0, 100),
        isNativeApp: isNativeApp(),
        nativePlatform: getNativePlatform(),
        isMockLocation: Boolean(mockInfo.isMock),
        mockReason: mockInfo.reason || undefined,
      };

      const res = await apiPost<MobilePunchResponse>(
        '/api/v1/attendance-records/mobile-punch',
        payload,
      );

      setLastPunchResult(res);
      showToast(
        res.message || `Đã ghi nhận chấm công ${punchType === 'in' ? 'VÀO' : 'RA'} thành công!`,
        'success',
      );
      void loadTodayPunches();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`Chấm công thất bại: ${msg}`, 'error');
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

  const gpsVerifiedOk = !requireGpsVerification || isInsideGeofence;

  return (
    <div className="mx-auto flex w-full max-w-[850px] min-w-0 flex-col gap-4 pb-[env(safe-area-inset-bottom)]">
      <PageHeader
        title="Chấm công GPS & Chụp ảnh khuôn mặt"
        subtitle={`Nhân viên: ${user?.employeeName || 'Chưa đăng nhập'} • Mã NV: ${user?.employeeCode || '--'} • Mã máy #${user?.machineUserId || '--'}`}
      />

      {/* Cảnh báo nếu chưa có tài khoản nhân viên */}
      {!user && (
        <Alert
          variant="destructive"
          className="border-destructive/30 border-l-4 border-l-destructive bg-danger-soft text-foreground"
        >
          <AlertTriangle className="text-destructive" aria-hidden="true" />
          <AlertTitle className="line-clamp-none font-semibold text-foreground">
            Chưa chọn tài khoản nhân viên!
          </AlertTitle>
          <AlertDescription className="block text-foreground/90">
            Vui lòng vào trang{' '}
            <Link to="/login" className="font-bold text-destructive underline underline-offset-2">
              Đăng nhập / Chọn nhân viên
            </Link>{' '}
            để hệ thống biết bạn là ai trước khi chấm công.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
        {/* Khung Camera & Thao tác bấm công */}
        <Card className="gap-4 py-5 text-center">
          <CardContent className="flex flex-col items-center px-4 sm:px-6">
            {/* Đồng hồ số thời gian thực */}
            <div className="mb-4">
              <div className="text-4xl leading-tight font-extrabold tracking-wide text-success tabular-nums sm:text-[2.4rem]">
                {timeFormatted}
              </div>
              <div className="mt-1 text-sm text-muted-foreground capitalize">
                {dateFormatted}
              </div>
            </div>

            {/* Khung Camera Selfie */}
            <div
              className={cn(
                'relative mx-auto mb-4 aspect-square w-full max-w-[320px] overflow-hidden rounded-3xl border-[3px] bg-slate-900 shadow-lg sm:max-w-[340px]',
                gpsVerifiedOk ? 'border-emerald-500' : 'border-amber-500',
              )}
            >
              {/* Luôn giữ thẻ video trong DOM để không bị mất ref */}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={cn(
                  'h-full w-full -scale-x-100 object-cover',
                  cameraActive ? 'block' : 'hidden',
                )}
              />

              {!cameraActive && (
                <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-emerald-950 to-slate-900 p-6 text-slate-300">
                  <div className="mb-3 flex size-20 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                    <User size={40} aria-hidden="true" />
                  </div>
                  <div className="mb-1 text-lg font-bold text-white">
                    {user?.employeeName || 'Chưa đăng nhập'}
                  </div>
                  <p className="mb-3 text-xs leading-relaxed text-emerald-200">
                    {cameraError || 'Đang mở Camera...'}
                  </p>
                  <Button type="button" variant="secondary" size="sm" onClick={startCamera}>
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Thử mở lại Camera
                  </Button>
                </div>
              )}

              {/* Khung hướng dẫn khuôn mặt (Oval overlay) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 h-[70%] w-[54%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-white/60"
              />
            </div>

            <canvas ref={canvasRef} className="hidden" />

            {/* 2 Nút Bấm Chấm Công Vào / Ra */}
            <div className="grid w-full grid-cols-2 gap-3">
              <Button
                type="button"
                className="h-auto min-h-13 rounded-xl bg-emerald-600 px-3 py-3.5 text-sm font-bold text-white shadow-md hover:bg-emerald-700 sm:text-base"
                onClick={() => handlePunch('in')}
                disabled={isPunching}
              >
                <Camera className="size-[18px]" aria-hidden="true" />
                <span>{isPunching ? 'Đang gửi...' : 'Chấm CÔNG VÀO'}</span>
              </Button>

              <Button
                type="button"
                className="h-auto min-h-13 rounded-xl bg-blue-600 px-3 py-3.5 text-sm font-bold text-white shadow-md hover:bg-blue-700 sm:text-base"
                onClick={() => handlePunch('out')}
                disabled={isPunching}
              >
                <Camera className="size-[18px]" aria-hidden="true" />
                <span>{isPunching ? 'Đang gửi...' : 'Chấm CÔNG RA'}</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Trạng thái GPS & Lịch sử trong ngày */}
        <div className="flex min-w-0 flex-col gap-4">
          {/* Card trạng thái GPS */}
          <Card className="gap-4 py-5">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
              <CardTitle className="flex items-center gap-1.5 text-base font-semibold">
                <MapPin className="size-[18px] text-primary" aria-hidden="true" />
                <span>Vị trí chấm công (GPS)</span>
              </CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={requestLocation}
                disabled={isGettingGps}
                title="Lấy lại tọa độ GPS hiện tại"
              >
                <RefreshCw
                  className={cn('size-3.5', isGettingGps && 'animate-spin')}
                  aria-hidden="true"
                />
                <span>{isGettingGps ? 'Đang lấy...' : 'Lấy lại vị trí'}</span>
              </Button>
            </CardHeader>

            <CardContent className="px-4 sm:px-6">
              {gpsError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 border-l-4 border-l-destructive bg-danger-soft text-foreground"
                >
                  <AlertTriangle className="text-destructive" aria-hidden="true" />
                  <AlertDescription className="block text-foreground">
                    <strong className="font-semibold">Lỗi vị trí:</strong> {gpsError}
                  </AlertDescription>
                </Alert>
              ) : coords ? (
                <dl className="flex flex-col gap-2.5 text-sm">
                  <DetailItem label="Tọa độ thiết bị hiện tại">
                    <span className="tabular-nums">
                      {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
                    </span>
                  </DetailItem>
                  <DetailItem label="Sai số bắt sóng (Accuracy)">
                    &plusmn;{Math.round(coords.accuracy)} mét
                    {coords.provider ? ` (${coords.provider})` : ''}
                  </DetailItem>
                  <DetailItem label="Địa điểm chấm công so khớp">
                    {nearestLocation?.name || 'Trụ sở DK Pharma'}
                  </DetailItem>
                  <DetailItem label="Tọa độ tâm địa điểm">
                    <span className="text-[0.82rem] font-normal tabular-nums text-muted-foreground">
                      {nearestLocation
                        ? `${nearestLocation.latitude.toFixed(6)}, ${nearestLocation.longitude.toFixed(6)}`
                        : '--'}
                    </span>
                  </DetailItem>
                  <DetailItem label="Khoảng cách đo được">
                    <span
                      className={cn(
                        'text-[1.05rem] font-bold tabular-nums',
                        isInsideGeofence ? 'text-success' : 'text-destructive',
                      )}
                    >
                      {distance !== null
                        ? distance >= 1000
                          ? `${(distance / 1000).toFixed(2)} km`
                          : `${distance} mét`
                        : '--'}
                    </span>
                  </DetailItem>
                  <DetailItem label="Bán kính cho phép">
                    {nearestLocation?.radiusMeters || 100} mét
                  </DetailItem>
                  <DetailItem label="Trạng thái kiểm tra">
                    <Badge
                      variant="outline"
                      className={cn(
                        'max-w-full gap-1 px-2.5 py-1 text-center font-bold whitespace-normal',
                        gpsVerifiedOk
                          ? 'border-success/30 bg-success-soft text-success'
                          : 'border-destructive/30 bg-danger-soft text-destructive',
                      )}
                    >
                      {isInsideGeofence ? (
                        <>
                          <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                          <span>ĐÃ Ở TRONG VÙNG HỢP LỆ</span>
                        </>
                      ) : !requireGpsVerification ? (
                        <>
                          <Unlock className="size-3.5 shrink-0" aria-hidden="true" />
                          <span>KHÔNG BẮT BUỘC GPS (THEO CÀI ĐẶT)</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="size-3.5 shrink-0" aria-hidden="true" />
                          <span>NGOÀI BÁN KÍNH CHO PHÉP</span>
                        </>
                      )}
                    </Badge>
                  </DetailItem>
                </dl>
              ) : (
                <div className="flex flex-col items-center gap-2.5 rounded-lg border border-dashed border-border bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                  <div className="w-full max-w-xs space-y-2">
                    <Skeleton className="h-3.5 w-full" />
                    <Skeleton className="mx-auto h-3.5 w-2/3" />
                  </div>
                  <span>Đang kết nối vệ tinh GPS để lấy vị trí...</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Lịch sử chấm công di động trong ngày */}
          <Card className="flex-1 gap-4 py-5">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
              <CardTitle className="text-base font-semibold">
                Lịch sử chấm hôm nay ({todayPunches.length} lần)
              </CardTitle>
              <Link
                to="/cham-cong"
                className="inline-flex items-center gap-1 text-[0.82rem] font-medium text-success hover:underline"
              >
                <span>Xem Bảng Công</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </CardHeader>

            <CardContent className="px-4 sm:px-6">
              {todayPunches.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                  Hôm nay bạn chưa thực hiện lần chấm công di động nào. Nhấn nút{' '}
                  <strong className="font-semibold text-foreground">&quot;Chấm CÔNG VÀO&quot;</strong>{' '}
                  ở khung bên trái để chấm công!
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {todayPunches.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => p.photoUrl && setViewPhotoUrl(p.photoUrl)}
                          disabled={!p.photoUrl}
                          title="Click để xem ảnh lớn"
                          aria-label="Xem ảnh bằng chứng"
                          className="shrink-0 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
                        >
                          <img
                            src={p.photoUrl}
                            alt="Selfie"
                            className="size-[46px] rounded-full border-2 border-emerald-500 object-cover"
                          />
                        </button>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-foreground">
                            <Badge
                              variant="outline"
                              className={cn(
                                'px-2 py-0.5 text-xs font-semibold',
                                p.punchType === 'in'
                                  ? 'border-success/30 bg-success-soft text-success'
                                  : 'border-info/30 bg-info-soft text-info',
                              )}
                            >
                              {p.punchType === 'in' ? 'VÀO' : 'RA'}
                            </Badge>
                            <span className="tabular-nums">{p.punchTime?.slice(11, 19)}</span>
                          </div>
                          <div className="mt-0.5 truncate text-xs text-muted-foreground">
                            {p.locationName || 'Công ty'} • Cách {p.distanceMeters}m
                          </div>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => setViewPhotoUrl(p.photoUrl || null)}
                        title="Xem ảnh bằng chứng"
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        <span>Xem ảnh</span>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal phóng to ảnh selfie đã chụp */}
      <Dialog
        open={Boolean(viewPhotoUrl)}
        onOpenChange={(open) => {
          if (!open) setViewPhotoUrl(null);
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto p-4 sm:max-w-[440px] sm:p-6">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base font-bold">Ảnh bằng chứng chấm công</DialogTitle>
            <DialogDescription className="sr-only">
              Ảnh chụp khuôn mặt kèm thời gian và vị trí GPS khi chấm công.
            </DialogDescription>
          </DialogHeader>
          {viewPhotoUrl && (
            <img
              src={viewPhotoUrl}
              alt="Ảnh chụp chấm công"
              className="block w-full rounded-xl border border-border object-cover"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Popup thông báo kết quả sau khi bấm */}
      <Dialog
        open={Boolean(lastPunchResult)}
        onOpenChange={(open) => {
          if (!open) setLastPunchResult(null);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="max-h-[85dvh] overflow-y-auto p-6 text-center sm:max-w-[420px]"
        >
          <DialogHeader className="items-center text-center">
            <div className="mx-auto mb-2 flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
              <CheckCircle2 className="size-8" aria-hidden="true" />
            </div>
            <DialogTitle className="text-xl font-bold">Chấm công thành công!</DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
              {lastPunchResult?.message}
            </DialogDescription>
          </DialogHeader>
          {lastPunchResult?.photoUrl && (
            <img
              src={lastPunchResult.photoUrl}
              alt="Selfie vừa chụp"
              className="mx-auto block size-[150px] rounded-full border-[3px] border-emerald-500 object-cover"
            />
          )}
          <DialogFooter className="sm:justify-center">
            <Button
              type="button"
              className="h-11 w-full font-bold"
              onClick={() => setLastPunchResult(null)}
            >
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
