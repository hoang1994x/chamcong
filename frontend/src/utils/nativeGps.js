import { Capacitor, registerPlugin } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';

const AntiFakeGps = registerPlugin('AntiFakeGps');

export function isNativeApp() {
  return Capacitor.isNativePlatform();
}

export function getNativePlatform() {
  return Capacitor.getPlatform();
}

export async function getVerifiedGpsPosition() {
  const native = Capacitor.isNativePlatform();
  const platform = Capacitor.getPlatform();

  if (native && (platform === 'android' || platform === 'ios')) {
    const res = await AntiFakeGps.getVerifiedLocation();
    return {
      latitude: Number(res.latitude),
      longitude: Number(res.longitude),
      accuracy: Math.round(Number(res.accuracy || 0)),
      provider: res.provider || platform,
      isNativeApp: true,
      nativePlatform: platform,
      isMockLocation: Boolean(res.isMock),
      mockReason: res.mockReason || '',
    };
  }

  if (native) {
    const perm = await Geolocation.requestPermissions();
    if (perm?.location !== 'granted' && perm?.coarseLocation !== 'granted') {
      throw new Error('Bạn chưa cấp quyền truy cập vị trí GPS.');
    }
    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 12000,
    });
    return {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
      accuracy: Math.round(pos.coords.accuracy || 0),
      isNativeApp: true,
      nativePlatform: platform,
      isMockLocation: false,
      mockReason: '',
    };
  }

  if (!navigator.geolocation) {
    throw new Error('Trình duyệt không hỗ trợ GPS.');
  }

  const pos = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0,
    });
  });

  return {
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
    accuracy: Math.round(pos.coords.accuracy || 0),
    isNativeApp: false,
    nativePlatform: 'web',
    isMockLocation: false,
    mockReason: '',
  };
}
