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
import android.os.SystemClock;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;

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

    private static final long FRESH_MOCK_MAX_AGE_MS = 45_000L;
    private static final long MIN_HIGH_ACC_WAIT_MS = 1_200L;
    private static final long GRACE_RESOLVE_MS = 3_500L;
    private static final long HARD_TIMEOUT_MS = 8_000L;

    private static final String[] KNOWN_FAKE_GPS_PACKAGES = new String[] {
        "com.lexa.fakegps",
        "com.incorporateapps.fakegps.fre",
        "com.incorporateapps.fakegps_route",
        "com.blogspot.newapphorizons.fakegps",
        "com.gsmartstudio.fakegps",
        "com.fakegps.mock",
        "com.lkr.fakelocation",
        "org.hola.gpslocation",
        "ru.gavrikov.mocklocations",
        "com.theappninjas.fakegpsjoystick",
        "com.rosteam.gpsemulator",
        "com.evezzon.fakegps",
        "com.just4fun.fakegps.professional"
    };

    private static final class ProbeState {
        boolean resolved = false;
        long startTimeMs = SystemClock.elapsedRealtime();
        Location bestHighAccuracy = null;
        String bestHighAccuracySource = null;
        Location bestNetwork = null;
        boolean sawGpsNonMock = false;
        boolean sawFusedNonMock = false;
        LocationListener gpsListener = null;
        LocationListener netListener = null;
        LocationListener sysFusedListener = null;
        FusedLocationProviderClient fusedClient = null;
        LocationCallback fusedCallback = null;
    }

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
    private void fetchLocationWithCheck(final PluginCall call) {
        final Context ctx = getContext();
        final LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) {
            call.reject("Thiết bị không hỗ trợ dịch vụ định vị.");
            return;
        }

        boolean gpsEnabled = false;
        boolean netEnabled = false;
        try {
            gpsEnabled = lm.isProviderEnabled(LocationManager.GPS_PROVIDER);
        } catch (Exception ignored) {}
        try {
            netEnabled = lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
        } catch (Exception ignored) {}

        if (!gpsEnabled && !netEnabled) {
            call.reject("Vui lòng bật GPS (Định vị) trên điện thoại để chấm công.");
            return;
        }

        // Bước 1: Kiểm tra tức thì các tọa độ gần nhất từ mọi provider (bắt ngay Fake GPS đang chạy nền)
        Location freshMock = findFreshMockLastKnown(lm);
        if (freshMock != null) {
            resolveWithLocation(call, freshMock, "lastKnown:" + safeProvider(freshMock));
            return;
        }

        final boolean hasGps = gpsEnabled;
        final boolean hasNet = netEnabled;
        final Handler handler = new Handler(Looper.getMainLooper());
        final ProbeState state = new ProbeState();

        final Runnable cleanup = () -> {
            handler.removeCallbacksAndMessages(null);
            if (state.gpsListener != null) {
                try { lm.removeUpdates(state.gpsListener); } catch (Exception ignored) {}
            }
            if (state.netListener != null) {
                try { lm.removeUpdates(state.netListener); } catch (Exception ignored) {}
            }
            if (state.sysFusedListener != null) {
                try { lm.removeUpdates(state.sysFusedListener); } catch (Exception ignored) {}
            }
            if (state.fusedClient != null && state.fusedCallback != null) {
                try { state.fusedClient.removeLocationUpdates(state.fusedCallback); } catch (Exception ignored) {}
            }
        };

        final java.util.function.BiConsumer<Location, String> handleCandidate = (location, sourceTag) -> {
            if (state.resolved || location == null) return;

            // Bắt Fake GPS ngay lập tức từ BẤT KỲ nguồn nào (Fused, GPS, Network)
            if (!checkMockReasons(location).isEmpty()) {
                state.resolved = true;
                cleanup.run();
                resolveWithLocation(call, location, sourceTag);
                return;
            }

            if ("network".equals(sourceTag)) {
                if (state.bestNetwork == null || location.getAccuracy() <= state.bestNetwork.getAccuracy()) {
                    state.bestNetwork = location;
                }
                // KHÔNG chốt sớm chỉ từ NETWORK_PROVIDER để tránh bỏ sót Fake GPS đang bơm vào GPS/Fused
                return;
            }

            if ("gps".equals(sourceTag)) {
                state.sawGpsNonMock = true;
            } else if ("fused".equals(sourceTag) || "sys_fused".equals(sourceTag)) {
                state.sawFusedNonMock = true;
            }

            if (state.bestHighAccuracy == null
                || (location.hasAccuracy() && (!state.bestHighAccuracy.hasAccuracy() || location.getAccuracy() <= state.bestHighAccuracy.getAccuracy()))) {
                state.bestHighAccuracy = location;
                state.bestHighAccuracySource = sourceTag;
            }

            long elapsed = SystemClock.elapsedRealtime() - state.startTimeMs;
            boolean goodAccuracy = location.hasAccuracy() && location.getAccuracy() <= 35f;
            boolean verifiedBoth = state.sawGpsNonMock && state.sawFusedNonMock;

            if (goodAccuracy && (verifiedBoth || elapsed >= MIN_HIGH_ACC_WAIT_MS)) {
                Location lateMock = findFreshMockLastKnown(lm);
                if (lateMock != null) {
                    state.resolved = true;
                    cleanup.run();
                    resolveWithLocation(call, lateMock, "lastKnown:" + safeProvider(lateMock));
                    return;
                }
                state.resolved = true;
                cleanup.run();
                resolveWithLocation(call, state.bestHighAccuracy, state.bestHighAccuracySource);
            }
        };

        state.gpsListener = new SimpleLocationListener(loc -> handleCandidate.accept(loc, "gps"));
        state.netListener = new SimpleLocationListener(loc -> handleCandidate.accept(loc, "network"));
        state.sysFusedListener = new SimpleLocationListener(loc -> handleCandidate.accept(loc, "sys_fused"));

        handler.post(() -> {
            boolean anyStarted = false;

            // Nguồn A: Google Play Services FusedLocationProviderClient (cùng nguồn với Google Maps)
            try {
                state.fusedClient = LocationServices.getFusedLocationProviderClient(ctx);
                state.fusedClient.getLastLocation().addOnSuccessListener(loc -> {
                    if (loc != null && isLocationFresh(loc, FRESH_MOCK_MAX_AGE_MS) && !checkMockReasons(loc).isEmpty()) {
                        handleCandidate.accept(loc, "fused_last");
                    }
                });

                LocationRequest req = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 500L)
                    .setMinUpdateIntervalMillis(250L)
                    .setMaxUpdates(6)
                    .build();

                state.fusedCallback = new LocationCallback() {
                    @Override
                    public void onLocationResult(LocationResult result) {
                        if (result == null) return;
                        for (Location loc : result.getLocations()) {
                            handleCandidate.accept(loc, "fused");
                        }
                    }
                };
                state.fusedClient.requestLocationUpdates(req, state.fusedCallback, Looper.getMainLooper());
                anyStarted = true;
            } catch (Exception ignored) {
                // Thiết bị không có Google Play Services sẽ dùng LocationManager bên dưới
            }

            // Nguồn B: Android LocationManager GPS_PROVIDER
            if (hasGps) {
                try {
                    lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 0L, 0f, state.gpsListener, Looper.getMainLooper());
                    anyStarted = true;
                } catch (Exception ignored) {}
            }

            // Nguồn C: Android 12+ System FUSED_PROVIDER
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                try {
                    if (lm.getAllProviders().contains(LocationManager.FUSED_PROVIDER)) {
                        lm.requestLocationUpdates(LocationManager.FUSED_PROVIDER, 0L, 0f, state.sysFusedListener, Looper.getMainLooper());
                        anyStarted = true;
                    }
                } catch (Exception ignored) {}
            }

            // Nguồn D: NETWORK_PROVIDER (chỉ lưu làm phương án dự phòng khi ở trong nhà kín)
            if (hasNet) {
                try {
                    lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 0L, 0f, state.netListener, Looper.getMainLooper());
                    anyStarted = true;
                } catch (Exception ignored) {}
            }

            if (!anyStarted) {
                state.resolved = true;
                cleanup.run();
                call.reject("Không thể khởi tạo dịch vụ GPS trên thiết bị.");
                return;
            }

            // Sau 3.5 giây: nếu đã có tọa độ GPS/Fused hoặc Network thì chốt sau khi kiểm tra lại mock
            handler.postDelayed(() -> {
                if (state.resolved) return;

                Location lateMock = findFreshMockLastKnown(lm);
                if (lateMock != null) {
                    state.resolved = true;
                    cleanup.run();
                    resolveWithLocation(call, lateMock, "lastKnown:" + safeProvider(lateMock));
                    return;
                }

                if (state.bestHighAccuracy != null) {
                    state.resolved = true;
                    cleanup.run();
                    resolveWithLocation(call, state.bestHighAccuracy, state.bestHighAccuracySource);
                } else if (state.bestNetwork != null) {
                    state.resolved = true;
                    cleanup.run();
                    resolveWithLocation(call, state.bestNetwork, "network");
                }
            }, GRACE_RESOLVE_MS);

            // Hết 8 giây: chốt phương án cuối
            handler.postDelayed(() -> {
                if (state.resolved) return;
                state.resolved = true;
                cleanup.run();

                Location lateMock = findFreshMockLastKnown(lm);
                if (lateMock != null) {
                    resolveWithLocation(call, lateMock, "lastKnown:" + safeProvider(lateMock));
                    return;
                }

                if (state.bestHighAccuracy != null) {
                    resolveWithLocation(call, state.bestHighAccuracy, state.bestHighAccuracySource);
                    return;
                }
                if (state.bestNetwork != null) {
                    resolveWithLocation(call, state.bestNetwork, "network");
                    return;
                }

                Location last = null;
                try { last = lm.getLastKnownLocation(LocationManager.GPS_PROVIDER); } catch (Exception ignored) {}
                if (last == null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    try { last = lm.getLastKnownLocation(LocationManager.FUSED_PROVIDER); } catch (Exception ignored) {}
                }
                if (last == null) {
                    try { last = lm.getLastKnownLocation(LocationManager.NETWORK_PROVIDER); } catch (Exception ignored) {}
                }
                if (last != null) {
                    resolveWithLocation(call, last, "lastKnown:" + safeProvider(last));
                } else {
                    call.reject("Không lấy được tọa độ GPS. Vui lòng thử lại ở nơi thoáng hơn.");
                }
            }, HARD_TIMEOUT_MS);
        });
    }

    @SuppressLint("MissingPermission")
    private Location findFreshMockLastKnown(LocationManager lm) {
        List<String> providers = new ArrayList<>();
        providers.add(LocationManager.GPS_PROVIDER);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            providers.add(LocationManager.FUSED_PROVIDER);
        }
        providers.add(LocationManager.PASSIVE_PROVIDER);
        providers.add(LocationManager.NETWORK_PROVIDER);

        for (String p : providers) {
            try {
                Location loc = lm.getLastKnownLocation(p);
                if (loc != null && isLocationFresh(loc, FRESH_MOCK_MAX_AGE_MS) && !checkMockReasons(loc).isEmpty()) {
                    return loc;
                }
            } catch (Exception ignored) {}
        }
        return null;
    }

    private boolean isLocationFresh(Location loc, long maxAgeMs) {
        if (loc == null) return false;
        long elapsedNanos = loc.getElapsedRealtimeNanos();
        if (elapsedNanos > 0) {
            long ageMs = (SystemClock.elapsedRealtimeNanos() - elapsedNanos) / 1_000_000L;
            if (ageMs >= -5_000L && ageMs <= maxAgeMs) {
                return true;
            }
        }
        long wallDiff = Math.abs(System.currentTimeMillis() - loc.getTime());
        return wallDiff <= maxAgeMs;
    }

    @SuppressWarnings("deprecation")
    private List<String> checkMockReasons(Location location) {
        List<String> reasons = new ArrayList<>();
        if (location == null) return reasons;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (location.isMock()) {
                reasons.add("Android Mock Location API (isMock=true)");
            }
        } else {
            if (location.isFromMockProvider()) {
                reasons.add("Android Mock Provider (isFromMockProvider=true)");
            }
        }

        Bundle extras = location.getExtras();
        if (extras != null && extras.getBoolean("mockLocation", false)) {
            reasons.add("Mock extra flag (mockLocation=true)");
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            try {
                String mockSetting = Settings.Secure.getString(
                    getContext().getContentResolver(),
                    Settings.Secure.ALLOW_MOCK_LOCATION
                );
                if (!"0".equals(mockSetting)) {
                    reasons.add("ALLOW_MOCK_LOCATION enabled");
                }
            } catch (Exception ignored) {}
        }

        return reasons;
    }

    private void resolveWithLocation(PluginCall call, Location location, String sourceTag) {
        List<String> reasons = checkMockReasons(location);
        boolean isMock = !reasons.isEmpty();

        List<String> installedFakeApps = findInstalledFakeGpsApps();
        if (!installedFakeApps.isEmpty() && isMock) {
            reasons.add("App: " + String.join(", ", installedFakeApps));
        }

        String providerName = sourceTag != null ? sourceTag : safeProvider(location);

        JSObject ret = new JSObject();
        ret.put("latitude", location.getLatitude());
        ret.put("longitude", location.getLongitude());
        ret.put("accuracy", location.hasAccuracy() ? location.getAccuracy() : 0);
        ret.put("altitude", location.hasAltitude() ? location.getAltitude() : 0);
        ret.put("speed", location.hasSpeed() ? location.getSpeed() : 0);
        ret.put("provider", providerName);
        ret.put("timestamp", location.getTime());
        ret.put("isMock", isMock);
        ret.put("mockReason", String.join("; ", reasons));
        call.resolve(ret);
    }

    private String safeProvider(Location loc) {
        return (loc != null && loc.getProvider() != null) ? loc.getProvider() : "unknown";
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

    private static final class SimpleLocationListener implements LocationListener {
        private final java.util.function.Consumer<Location> callback;

        SimpleLocationListener(java.util.function.Consumer<Location> callback) {
            this.callback = callback;
        }

        @Override
        public void onLocationChanged(Location location) {
            if (location != null) {
                callback.accept(location);
            }
        }

        @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
        @Override public void onProviderEnabled(String provider) {}
        @Override public void onProviderDisabled(String provider) {}
    }
}
