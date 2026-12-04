import Foundation
import CoreLocation
import Capacitor

@objc(AntiFakeGpsPlugin)
public class AntiFakeGpsPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    public let identifier = "AntiFakeGpsPlugin"
    public let jsName = "AntiFakeGps"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getVerifiedLocation", returnType: CAPPluginReturnPromise)
    ]

    private var locationManager: CLLocationManager?
    private var pendingCall: CAPPluginCall?
    private var bestLocation: CLLocation?
    private var timeoutWorkItem: DispatchWorkItem?
    private var graceWorkItem: DispatchWorkItem?

    @objc func getVerifiedLocation(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }

            if let existingCall = self.pendingCall {
                existingCall.reject("Yêu cầu lấy GPS trước đó đã bị hủy do có yêu cầu mới.")
                self.cleanup()
            }

            self.pendingCall = call
            self.bestLocation = nil

            let manager = self.locationManager ?? CLLocationManager()
            manager.delegate = self
            manager.desiredAccuracy = kCLLocationAccuracyBest
            self.locationManager = manager

            let status = manager.authorizationStatus
            switch status {
            case .notDetermined:
                manager.requestWhenInUseAuthorization()
            case .restricted, .denied:
                self.finishReject("Bạn chưa cấp quyền truy cập vị trí GPS cho ứng dụng trong Cài đặt iPhone.")
            case .authorizedAlways, .authorizedWhenInUse:
                self.startUpdating(manager)
            @unknown default:
                self.startUpdating(manager)
            }
        }
    }

    private func startUpdating(_ manager: CLLocationManager) {
        if let lastLoc = manager.location, abs(lastLoc.timestamp.timeIntervalSinceNow) <= 45 {
            if !self.checkMockReasons(lastLoc).isEmpty {
                self.finishResolve(lastLoc, sourceTag: "ios_last_known")
                return
            }
        }

        manager.startUpdatingLocation()

        let grace = DispatchWorkItem { [weak self] in
            guard let self = self, self.pendingCall != nil else { return }
            if let best = self.bestLocation {
                self.finishResolve(best, sourceTag: "ios_corelocation")
            }
        }
        self.graceWorkItem = grace
        DispatchQueue.main.asyncAfter(deadline: .now() + 3.0, execute: grace)

        let timeout = DispatchWorkItem { [weak self] in
            guard let self = self, self.pendingCall != nil else { return }
            if let best = self.bestLocation {
                self.finishResolve(best, sourceTag: "ios_corelocation")
            } else if let lastLoc = self.locationManager?.location {
                self.finishResolve(lastLoc, sourceTag: "ios_last_known")
            } else {
                self.finishReject("Không lấy được tọa độ GPS trên iPhone. Vui lòng bật Định vị và thử lại ở nơi thoáng hơn.")
            }
        }
        self.timeoutWorkItem = timeout
        DispatchQueue.main.asyncAfter(deadline: .now() + 8.0, execute: timeout)
    }

    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard pendingCall != nil else { return }
        switch manager.authorizationStatus {
        case .authorizedWhenInUse, .authorizedAlways:
            startUpdating(manager)
        case .denied, .restricted:
            finishReject("Bạn đã từ chối quyền truy cập vị trí GPS. Vui lòng bật lại trong Cài đặt iPhone.")
        case .notDetermined:
            break
        @unknown default:
            break
        }
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard pendingCall != nil else { return }

        for loc in locations {
            if !checkMockReasons(loc).isEmpty {
                finishResolve(loc, sourceTag: "ios_corelocation")
                return
            }

            if loc.horizontalAccuracy >= 0 {
                if bestLocation == nil || loc.horizontalAccuracy <= (bestLocation?.horizontalAccuracy ?? Double.greatestFiniteMagnitude) {
                    bestLocation = loc
                }
                if loc.horizontalAccuracy <= 35 {
                    finishResolve(loc, sourceTag: "ios_corelocation")
                    return
                }
            }
        }
    }

    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        guard pendingCall != nil else { return }
        if let clErr = error as? CLError, clErr.code == .locationUnknown {
            return
        }
        if let best = bestLocation {
            finishResolve(best, sourceTag: "ios_corelocation")
        } else {
            finishReject("Lỗi định vị GPS trên iOS: \(error.localizedDescription)")
        }
    }

    private func checkMockReasons(_ location: CLLocation) -> [String] {
        var reasons: [String] = []
        if #available(iOS 15.0, *) {
            if let sourceInfo = location.sourceInformation {
                if sourceInfo.isSimulatedBySoftware {
                    reasons.append("iOS Simulated Location (isSimulatedBySoftware=true)")
                }
                if sourceInfo.isProducedByAccessory {
                    reasons.append("iOS External GPS Accessory (isProducedByAccessory=true)")
                }
            }
        }
        return reasons
    }

    private func finishResolve(_ location: CLLocation, sourceTag: String) {
        guard let call = pendingCall else { return }
        let reasons = checkMockReasons(location)
        let isMock = !reasons.isEmpty

        let result: [String: Any] = [
            "latitude": location.coordinate.latitude,
            "longitude": location.coordinate.longitude,
            "accuracy": max(0, location.horizontalAccuracy),
            "altitude": location.altitude,
            "speed": max(0, location.speed),
            "provider": sourceTag,
            "timestamp": Int64(location.timestamp.timeIntervalSince1970 * 1000),
            "isMock": isMock,
            "mockReason": reasons.joined(separator: "; ")
        ]

        cleanup()
        call.resolve(result)
    }

    private func finishReject(_ message: String) {
        guard let call = pendingCall else { return }
        cleanup()
        call.reject(message)
    }

    private func cleanup() {
        timeoutWorkItem?.cancel()
        timeoutWorkItem = nil
        graceWorkItem?.cancel()
        graceWorkItem = nil
        locationManager?.stopUpdatingLocation()
        pendingCall = nil
        bestLocation = nil
    }
}
