package vn.io.dkpharma.chamcong;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(
    name = "AntiFakeGps",
    permissions = {
        @Permission(
            alias = "location",
            strings = {
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
            }
        )
    }
)
public class AntiFakeGpsPlugin extends Plugin {

    private static final String[] KNOWN_FAKE_GPS_PACKAGES = new String[] {
        "com.lexa.fakegps",
        "com.incorporateapps.fakegps.fre",
        "com.incorporateapps.fakegps_route",
        "com.blogspot.newapphorizons.fakegps",
        "com.gsmartstudio.fakegps",
        "com.fakegps.mock",
        "com.lkr.fakelocation",
        "org.hola.gpslocation",
        "ru.gavrikov.mocklocations"
    };

    @PluginMethod
    public void getVerifiedLocation(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            requestPermissionForAlias("location", call, "locationPermsCallback");
            return;
        }
        fetchLocationWithCheck(call);
    }

    @PermissionCallback
    private void locationPermsCallback(PluginCall call) {
        if (getPermissionState("location") == PermissionState.GRANTED) {
            fetchLocationWithCheck(call);
        } else {
            call.reject("Bạn chưa cấp quyền truy cập vị trí GPS cho ứng dụng.");
        }
    }

    @SuppressLint("MissingPermission")
    private void fetchLocationWithCheck(PluginCall call) {
        Context ctx = getContext();
        LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) {
            call.reject("Thiết bị không hỗ trợ dịch vụ định vị.");
            return;
        }

        boolean gpsEnabled = false;
        boolean netEnabled = false;
        try {
            gpsEnabled = lm.isProviderEnabled(LocationManager.GPS_PROVIDER);
            netEnabled = lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
        } catch (Exception ignored) {}

        if (!gpsEnabled && !netEnabled) {
            call.reject("Vui lòng bật GPS (Định vị) trên điện thoại để chấm công.");
            return;
        }

        final boolean hasGps = gpsEnabled;
        final boolean hasNet = netEnabled;
        final String provider = hasGps ? LocationManager.GPS_PROVIDER : LocationManager.NETWORK_PROVIDER;
        Handler handler = new Handler(Looper.getMainLooper());
        final boolean[] resolved = new boolean[] { false };

        LocationListener listener = new LocationListener() {
            @Override
            public void onLocationChanged(Location location) {
                if (resolved[0]) return;
                resolved[0] = true;
                handler.removeCallbacksAndMessages(null);
                try { lm.removeUpdates(this); } catch (Exception ignored) {}
                resolveWithLocation(call, location);
            }

            @Override public void onStatusChanged(String p, int status, Bundle extras) {}
            @Override public void onProviderEnabled(String p) {}
            @Override public void onProviderDisabled(String p) {}
        };

        handler.post(() -> {
            try {
                lm.requestLocationUpdates(provider, 0L, 0f, listener, Looper.getMainLooper());
                if (hasGps && hasNet) {
                    lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 0L, 0f, listener, Looper.getMainLooper());
                }
            } catch (Exception e) {
                if (!resolved[0]) {
                    resolved[0] = true;
                    call.reject("Không thể khởi tạo GPS: " + e.getMessage());
                }
                return;
            }

            handler.postDelayed(() -> {
                if (resolved[0]) return;
                resolved[0] = true;
                try { lm.removeUpdates(listener); } catch (Exception ignored) {}
                Location last = lm.getLastKnownLocation(LocationManager.GPS_PROVIDER);
                if (last == null) last = lm.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
                if (last != null) {
                    resolveWithLocation(call, last);
                } else {
                    call.reject("Không lấy được tọa độ GPS. Vui lòng thử lại ở nơi thoáng hơn.");
                }
            }, 8000L);
        });
    }

    private void resolveWithLocation(PluginCall call, Location location) {
        boolean isMock = false;
        List<String> reasons = new ArrayList<>();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (location.isMock()) {
                isMock = true;
                reasons.add("Android Mock Location API (isMock=true)");
            }
        } else {
            if (location.isFromMockProvider()) {
                isMock = true;
                reasons.add("Android Mock Provider (isFromMockProvider=true)");
            }
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            try {
                String mockSetting = Settings.Secure.getString(
                    getContext().getContentResolver(),
                    Settings.Secure.ALLOW_MOCK_LOCATION
                );
                if (!"0".equals(mockSetting)) {
                    isMock = true;
                    reasons.add("ALLOW_MOCK_LOCATION enabled");
                }
            } catch (Exception ignored) {}
        }

        List<String> installedFakeApps = findInstalledFakeGpsApps();
        if (!installedFakeApps.isEmpty() && isMock) {
            reasons.add("App: " + String.join(", ", installedFakeApps));
        }

        JSObject ret = new JSObject();
        ret.put("latitude", location.getLatitude());
        ret.put("longitude", location.getLongitude());
        ret.put("accuracy", location.hasAccuracy() ? location.getAccuracy() : 0);
        ret.put("altitude", location.hasAltitude() ? location.getAltitude() : 0);
        ret.put("speed", location.hasSpeed() ? location.getSpeed() : 0);
        ret.put("provider", location.getProvider() != null ? location.getProvider() : "unknown");
        ret.put("timestamp", location.getTime());
        ret.put("isMock", isMock);
        ret.put("mockReason", String.join("; ", reasons));
        call.resolve(ret);
    }

    private List<String> findInstalledFakeGpsApps() {
        List<String> found = new ArrayList<>();
        PackageManager pm = getContext().getPackageManager();
        for (String pkg : KNOWN_FAKE_GPS_PACKAGES) {
            try {
                pm.getPackageInfo(pkg, 0);
                found.add(pkg);
            } catch (PackageManager.NameNotFoundException ignored) {}
        }
        return found;
    }
}
