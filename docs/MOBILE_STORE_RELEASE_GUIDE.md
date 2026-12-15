# Hướng Dẫn Phát Hành App DKPharma Chấm Công Lên CH Play & App Store

- **Application ID / Bundle ID:** `vn.io.dkpharma.chamcong`
- **Tên ứng dụng:** `DKPharma Chấm Công`
- **Link Chính sách quyền riêng tư (Privacy Policy):** `https://chamcong.dkpharma.io.vn/privacy-policy`
- **Ảnh sẵn sàng nộp Google Play:**
  - App Icon (`512 × 512 px`): `frontend/store-assets/play-store-icon-512.png`
  - Feature Graphic (`1024 × 500 px`): `frontend/store-assets/play-store-feature-1024x500.png`

---

## 1. Cấu hình build Android Release `.aab` (CH Play)

### Bước 1: Tạo Keystore ký số (chạy 1 lần duy nhất và sao lưu kỹ file `.jks`)
```powershell
keytool -genkey -v -keystore dkpharma-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias dkpharma
```
Sau đó mã hóa file `.jks` sang Base64 để dán vào GitHub Secrets:
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("dkpharma-release.jks")) | Set-Clipboard
```

### Bước 2: Thêm 4 Secret trên GitHub (`Settings → Secrets and variables → Actions`)
| Secret Name | Giá trị |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Chuỗi Base64 của file `dkpharma-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | Mật khẩu Keystore bạn vừa đặt |
| `ANDROID_KEY_ALIAS` | `dkpharma` |
| `ANDROID_KEY_PASSWORD` | Mật khẩu Key Alias bạn vừa đặt |

### Bước 3: Chạy build file `.aab`
Vào **GitHub → Actions → Build Android Release AAB (Google Play) → Run workflow**, nhập `version_code` (`1`, `2`, ...) và `version_name` (`1.0.0`). Tải artifact `.aab` và nộp lên Google Play Console.

---

## 2. Cấu hình build iOS `.ipa` & đẩy TestFlight (App Store)

### Bước 1: Tạo chứng chỉ trên Apple Developer & App Store Connect
1. Tạo **App ID** với Bundle ID: `vn.io.dkpharma.chamcong`.
2. Tạo **Apple Distribution Certificate** (xuất file `.p12` kèm mật khẩu).
3. Tạo **App Store Distribution Provisioning Profile** cho `vn.io.dkpharma.chamcong` (tải file `.mobileprovision`).
4. Trong **App Store Connect → Users and Access → Integrations → App Store Connect API**: tạo 1 API Key quyền **App Manager** để lấy `Key ID`, `Issuer ID` và file `.p8`.

### Bước 2: Thêm 7 Secret trên GitHub (`Settings → Secrets and variables → Actions`)
| Secret Name | Giá trị |
|---|---|
| `IOS_CERT_P12_BASE64` | Chuỗi Base64 của file chứng chỉ `.p12` |
| `IOS_CERT_PASSWORD` | Mật khẩu file `.p12` |
| `IOS_PROVISION_PROFILE_BASE64` | Chuỗi Base64 của file `.mobileprovision` |
| `IOS_TEAM_ID` | Apple Team ID (10 ký tự trong Membership) |
| `APP_STORE_CONNECT_KEY_ID` | Key ID của App Store Connect API |
| `APP_STORE_CONNECT_ISSUER_ID` | Issuer ID của App Store Connect API |
| `APP_STORE_CONNECT_KEY_P8` | Toàn bộ nội dung văn bản bên trong file `AuthKey_xxx.p8` |

### Bước 3: Chạy build & tự đẩy lên TestFlight
Vào **GitHub → Actions → Build iOS App (Verify & TestFlight) → Run workflow**:
- Chọn `mode = verify-compile` để kiểm tra biên dịch Swift/Xcode (không cần tài khoản Apple).
- Chọn `mode = testflight-upload` để tự ký `.ipa` và đẩy thẳng lên **TestFlight / App Store Connect**.


---

## 5. Cấu hình Thông báo Đẩy (Push Notifications — FCM & APNs)

Hệ thống đã tích hợp sẵn **3 lớp thông báo**:
1. **Local Notification (Nhắc vào/ra ca tự động)**: Hoạt động ngay trên Android & iOS mà **không cần** khóa Firebase.
2. **In-App Notification Bell**: Hoạt động ngay trên Web & Mobile qua `/api/v1/notifications`.
3. **FCM Push Notification (bắn khi tắt app)**: Cần nạp 3 file khóa sau từ [Firebase Console](https://console.firebase.google.com/):

### Bước A — Android (`google-services.json`)
1. Tạo ứng dụng Android với Package Name: `vn.io.dkpharma.chamcong`.
2. Tải `google-services.json`:
   - Build cục bộ: đặt vào `frontend/android/app/google-services.json`.
   - Build trên GitHub Actions: mã hóa Base64 và lưu vào Secret `FIREBASE_GOOGLE_SERVICES_JSON_B64`.

### Bước B — iOS (APNs `.p8` + `GoogleService-Info.plist`)
1. Trên Apple Developer Portal, bật **Push Notifications** cho App ID `vn.io.dkpharma.chamcong` và tạo **APNs Auth Key (.p8)**.
2. Trong Firebase Console → Project Settings → Cloud Messaging → upload file `.p8` kèm Key ID & Team ID.
3. Tải `GoogleService-Info.plist` và thêm vào Xcode target `App` (`frontend/ios/App/App/`).

### Bước C — Backend Server (`.env`)
1. Trong Firebase Console → Project Settings → Service Accounts → **Generate new private key** (file JSON).
2. Lưu file trên server (không commit lên Git) và cấu hình 1 trong 2 biến trong `.env`:
   ```env
   FIREBASE_SERVICE_ACCOUNT_PATH=./secrets/firebase-service-account.json
   # Hoặc chuỗi JSON / Base64 trực tiếp:
   # FIREBASE_SERVICE_ACCOUNT_JSON=...
   ```
3. Khởi động lại backend → kiểm tra `GET /api/v1/notifications/status` thấy `"fcmConfigured": true` và bấm nút **Test** trên biểu tượng Chuông thông báo!
