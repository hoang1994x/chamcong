# Hướng Dẫn Sử Dụng Dịch Vụ Chấm Công (Ronald Jack 9300 Pro)

Tài liệu này hướng dẫn cách chạy dự án, sử dụng giao diện web trực quan, đồng bộ dữ liệu từ máy Ronald Jack 9300 Pro Wifi về MySQL và xuất báo cáo Excel theo ngày / theo tháng.

---

## 🌐 Giao Diện Web React JS (Frontend Dashboard)

Hệ thống đã được xây dựng bằng **React JS (Vite + React, Vanilla CSS, Lucide Icons)** tại thư mục `frontend/` và tích hợp chạy trực tiếp tại:
👉 **[http://127.0.0.1:3000/](http://127.0.0.1:3000/)** (hoặc `http://localhost:3000`)

*Mã nguồn React:* nằm trong thư mục [frontend/](file:///c:/Users/Admin/Desktop/cham%20cong/frontend) (chạy độc lập `npm run dev` trên port 5173 khi phát triển, hoặc `npm run build` để xuất bundle vào `public/` cho NestJS).

### Các tính năng trên giao diện Web:
1. **Giám sát thiết bị thời gian thực**: Trạng thái kết nối máy Ronald Jack 9300 Pro Wifi (`192.168.100.201:5005`, Driver Timmy).
2. **Nút "Đồng Bộ Ngay"**: Nhấn để kéo ngay dữ liệu mới nhất từ máy chấm công về database chỉ trong vài giây.
3. **Bảng chấm công theo ngày**:
   - Thẻ thống kê: Tổng nhân sự, Đã chấm, Chưa chấm, Tổng lần quẹt.
   - Xem giờ vào đầu, giờ ra cuối, tổng số lần bấm thẻ, trạng thái đi làm / chưa chấm.
   - Lọc nhanh theo phòng ban và tìm kiếm nhân viên theo tên hoặc mã.
   - Nút "Chi tiết" xem timeline tất cả các lần quẹt trong ngày.
4. **Bảng công tổng hợp tháng (Ma trận 1 -> 31)**:
   - Hiển thị đầy đủ từng ngày từ 1 đến 31 của tháng đã chọn.
   - Hiển thị thứ trong tuần (T2 đến CN), tự động tô màu phân biệt ngày nghỉ cuối tuần (T7 & CN).
   - Ký hiệu: `X` (Đi làm), `V` (Vắng), `N` (Nghỉ cuối tuần), `-` (Tương lai).
   - Click vào ô bất kỳ để xem chi tiết giờ quẹt của nhân viên trong ngày đó.
   - Cột tổng hợp: Tổng ngày công và Tổng lượt quẹt.
5. **Báo cáo Bảng Số Giờ Làm Việc Tháng (1 -> 31) (Mới)**:
   - Tính toán chính xác **số giờ làm việc thực tế** của từng nhân sự cho từng ngày trong tháng (dựa trên giờ vào đầu tiên và giờ ra cuối cùng).
   - Phân loại màu trực quan:
     - Xanh lá: Đạt đủ &ge;8 giờ tiêu chuẩn.
     - Màu cam: Đi làm nhưng thiếu giờ (&lt;8 giờ).
     - Chữ `N`: Nghỉ cuối tuần (Thứ 7 & Chủ Nhật).
     - Số `0`: Vắng mặt / không đi làm ngày thường.
   - Dòng tổng kết cuối bảng: **Tổng giờ làm của toàn công ty theo từng ngày**.
   - Cột tổng hợp bên phải: **Tổng Giờ Làm (h)**, **Số Ngày Công**, **Số Giờ TB/Ngày**.
6. **Nhật ký quẹt thẻ chi tiết**: Tra cứu lịch sử từng lần quẹt với đầy đủ Họ tên, Mã NV, Phòng ban, Giờ quẹt (giờ:phút:giây) và thiết bị.
7. **Xuất file Excel cao cấp**:
   - Khi ở tab Ngày: Tải file Excel chấm công ngày (`attendance-YYYY-MM-DD.xlsx`).
   - Khi ở tab Ký hiệu công tháng: Tải file Excel ma trận công (`bang-cham-cong-thang-YYYY-MM.xlsx`).
   - Khi ở tab Số giờ làm việc tháng: Tải file Excel bảng số giờ làm việc chi tiết (`bang-so-gio-lam-viec-thang-YYYY-MM.xlsx`).

---

## 📑 Tài Liệu Đặc Tả Chuẩn RESTful API & Swagger UI

Hệ thống được thiết kế theo đúng chuẩn **RESTful API** (sử dụng danh từ số nhiều cho tài nguyên, phân tách rõ ràng HTTP Method `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, và HTTP Status Codes chuẩn `200`, `201`, `400`, `404`, `409`):

👉 **Truy cập Swagger UI trực quan:** **[http://localhost:3000/docs](http://localhost:3000/docs)** (hoặc `http://127.0.0.1:3000/docs`)

### Bảng tóm tắt tài nguyên RESTful API:

| Tài nguyên | Method | Endpoint | Mô tả | Mã trả về |
| :--- | :--- | :--- | :--- | :--- |
| **Nhân viên** | `GET` | `/api/v1/employees` | Lấy danh sách nhân sự (lọc theo phòng, tìm kiếm) | `200 OK` |
| | `GET` | `/api/v1/employees/next-machine-id` | Lấy số gợi ý User ID tiếp theo khả dụng trên máy chấm công | `200 OK` |
| | `GET` | `/api/v1/employees/:code` | Xem thông tin chi tiết một nhân viên | `200 OK` / `404` |
| | `POST` | `/api/v1/employees` | Tạo / đồng bộ nhân viên mới vào hệ thống | `201 Created` |
| | `PATCH` | `/api/v1/employees/:code/machine-id` | Gắn hoặc đổi mã User ID máy chấm công cho nhân viên | `200 OK` / `409` |
| | `DELETE` | `/api/v1/employees/:code` | Vô hiệu hóa / đánh dấu nhân viên đã nghỉ việc | `200 OK` |
| **Chấm công** | `GET` | `/api/v1/attendance-records` | Danh sách lịch sử quẹt thẻ chi tiết (raw logs) | `200 OK` |
| | `GET` | `/api/v1/attendance-records/summaries/daily` | Bảng tổng hợp công theo ngày và thống kê có mặt | `200 OK` |
| | `GET` | `/api/v1/attendance-records/summaries/monthly` | Bảng ma trận ký hiệu công tháng (1 -> 31) | `200 OK` |
| | `GET` | `/api/v1/attendance-records/exports/daily` | Tải file Excel chấm công ngày | `200 OK` |
| | `GET` | `/api/v1/attendance-records/exports/monthly` | Tải file Excel ký hiệu công tháng | `200 OK` |
| | `GET` | `/api/v1/attendance-records/exports/monthly-hours` | Tải file Excel số giờ làm việc tháng | `200 OK` |
| **Đơn từ** | `GET` | `/api/v1/requests` | Danh sách đơn đã duyệt (nghỉ phép, OT, bù công, công tác) | `200 OK` |
| | `POST` | `/api/v1/requests` | Tiếp nhận đơn đã duyệt từ App Request | `201 Created` |
| | `POST` | `/api/v1/requests/sync` | Kích hoạt kéo đơn từ App Request API | `200 OK` |
| **Thiết bị** | `GET` | `/api/v1/devices/status` | Kiểm tra kết nối TCP/IP máy Ronald Jack | `200 OK` |
| | `POST` | `/api/v1/devices/sync` | Kích hoạt kéo bản ghi mới từ máy về MySQL | `200 OK` |
| | `GET` | `/api/v1/devices/realtime` | Trạng thái luồng đồng bộ thời gian thực | `200 OK` |
| | `POST` | `/api/v1/devices/realtime/reconnect` | Khởi động lại kết nối Socket Realtime | `200 OK` |
| | `GET` | `/api/v1/devices/auto-sync` | Trạng thái auto-sync định kỳ | `200 OK` |
| | `GET` | `/api/v1/devices/daily-sync` | Trạng thái sync full hàng ngày | `200 OK` |
| **Thiết lập** | `GET` | `/api/v1/settings/general` | Xem quy tắc tính công chung (thứ 7, đi muộn/về sớm) | `200 OK` |
| | `PUT` | `/api/v1/settings/general` | Cập nhật quy tắc tính công | `200 OK` |
| | `GET` | `/api/v1/settings/shifts` | Danh mục ca làm việc | `200 OK` |
| | `POST` | `/api/v1/settings/shifts` | Tạo mới ca làm việc | `201 Created` |
| | `PUT` | `/api/v1/settings/shifts/:id` | Cập nhật ca làm việc | `200 OK` |
| | `DELETE` | `/api/v1/settings/shifts/:id` | Xóa ca làm việc | `200 OK` |
| | `GET` | `/api/v1/settings/holidays` | Danh sách ngày lễ có lương | `200 OK` |
| | `POST` | `/api/v1/settings/holidays` | Thêm ngày lễ | `201 Created` |
| | `DELETE` | `/api/v1/settings/holidays/:id` | Xóa ngày lễ | `200 OK` |
| | `GET` | `/api/v1/settings/shift-assignments` | Danh sách phân ca cho phòng ban | `200 OK` |
| | `POST` | `/api/v1/settings/shift-assignments` | Phân ca cho phòng ban | `201 Created` |
| | `DELETE` | `/api/v1/settings/shift-assignments/:id` | Hủy phân ca | `200 OK` |

---

## 🔗 Tích Hợp API Với Ứng Dụng HRM Ngoài (HRM Sync API)

Hệ thống đã sẵn sàng các endpoint REST API để App HRM của bạn đẩy nhân viên sang tự động:

### 1. Đồng bộ 1 nhân viên mới/cập nhật:
* **Endpoint:** `POST http://127.0.0.1:3000/api/v1/hrm/employees/sync`
* **Content-Type:** `application/json`
* **JSON Body:**
  ```json
  {
    "employeeCode": "NV0145",
    "machineUserId": 550,
    "employeeName": "Nguyễn Văn A",
    "departmentCode": "TTBYT",
    "departmentName": "Thiết bị y tế",
    "title": "Kỹ sư",
    "email": "nva@company.com",
    "phone": "0912345678"
  }
  ```
* **Khi nhân viên nghỉ việc:** Chỉ cần gửi `"action": "delete"` hoặc `"status": "inactive"`, hệ thống sẽ tự động vô hiệu hóa nhân viên đó trên chấm công.

### 2. Đồng bộ hàng loạt nhân viên (Batch Sync):
* **Endpoint:** `POST http://127.0.0.1:3000/api/v1/hrm/employees/sync-batch`
* **JSON Body:** `{"employees": [ { ... }, { ... } ]}`

### 3. Tra cứu danh sách nhân sự trên chấm công:
* **Endpoint:** `GET http://127.0.0.1:3000/api/v1/hrm/employees?search=...&department=...`

---

## 1. Chạy Dự Án

Mở PowerShell và chạy:

```powershell
cd "C:\Users\Admin\Desktop\cham cong"
npm run build
npm run start
```

Khi chay thanh cong, API se mo tai:

```text
http://127.0.0.1:3000
```

Neu dung Postman tren chinh may dang chay service thi dung `127.0.0.1`.

Neu HRM hoac may khac trong mang LAN goi vao thi dung IP cua may dang chay service, vi du:

```text
http://192.168.100.50:3000
```

## 2. Kiem Tra Du An Dang Chay

Kiem tra API:

```http
GET http://127.0.0.1:3000/api/v1/attendance-records?limit=1
```

Kiem tra lich full sync 23h:

```http
GET http://127.0.0.1:3000/api/v1/devices/daily-full-sync/status
```

Trang thai dung:

```json
{
  "enabled": true,
  "syncTime": "23:00"
}
```

## 3. Cau Hinh Hien Tai

File cau hinh nam tai:

```text
C:\Users\Admin\Desktop\cham cong\.env
```

Cau hinh quan trong:

```env
ATTENDANCE_DRIVER=timmy
ATTENDANCE_DEVICE_NAME=Ronald Jack 9300 Pro Wifi
ATTENDANCE_DEVICE_IP=192.168.100.201
ATTENDANCE_DEVICE_PORT=5005
ATTENDANCE_REALTIME_SYNC_ENABLED=false
ATTENDANCE_DAILY_FULL_SYNC_ENABLED=true
ATTENDANCE_DAILY_FULL_SYNC_TIME=23:00
ATTENDANCE_AUTO_SYNC_ENABLED=false
ATTENDANCE_FULL_SYNC_ENABLED=true
```

Y nghia:

- `ATTENDANCE_DRIVER=timmy`: su dung driver chuyen dung cho bo mach TM Finger / AI Finger (Ronald Jack 9300 Pro Wifi, cong 5005).
- `ATTENDANCE_DEVICE_IP=192.168.100.201`: dia chi IP cua may cham cong.
- `ATTENDANCE_DEVICE_PORT=5005`: cong ket noi TCP cua may.
- `ATTENDANCE_REALTIME_SYNC_ENABLED=false`: realtime da tat vi may khong day su kien realtime ve server.
- `ATTENDANCE_DAILY_FULL_SYNC_ENABLED=true`: bat sync doi soat hang ngay.
- `ATTENDANCE_DAILY_FULL_SYNC_TIME=23:00`: tu dong full sync luc 23h moi ngay.
- `ATTENDANCE_FULL_SYNC_ENABLED=true`: cho phep sync thu cong qua API.

## 4. Full Sync Tu Dong Luc 23h

Neu service dang chay, den 23h moi ngay he thong se tu dong tai du lieu tu may cham cong ve MySQL.

Kiem tra lich:

```http
GET http://127.0.0.1:3000/api/v1/devices/daily-full-sync/status
```

Luu y: full sync co the lam may cham cong ban trong luc tai du lieu, nen chi nen chay ngoai gio lam.

## 5. Sync Thu Cong Ngay Lap Tuc

Mac dinh sync thu cong dang bi khoa.

Neu muon sync ngay, sua file `.env`:

```env
ATTENDANCE_FULL_SYNC_ENABLED=true
```

Sau do restart service:

```powershell
cd "C:\Users\Admin\Desktop\cham cong"
npm run build
npm run start
```

Goi API sync:

```powershell
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:3000/api/v1/devices/sync" -ContentType "application/json" -Body "{}"
```

Hoac trong Postman:

```http
POST http://127.0.0.1:3000/api/v1/devices/sync
```

Khong can Body.

Sau khi sync xong, nen khoa lai de tranh anh huong may cham cong:

```env
ATTENDANCE_FULL_SYNC_ENABLED=false
```

Sau do restart service.

## 6. Lay Du Lieu Cham Cong Bang API

Lay 100 ban ghi moi nhat:

```http
GET http://127.0.0.1:3000/api/v1/attendance-records?limit=100&offset=0
```

Loc theo ngay:

```http
GET http://127.0.0.1:3000/api/v1/attendance-records?from=2026-07-24T00:00:00&to=2026-07-24T23:59:59&limit=100&offset=0
```

Loc theo nhan vien:

```http
GET http://127.0.0.1:3000/api/v1/attendance-records?employeeCode=0947&limit=100&offset=0
```

Du lieu tra ve co dang:

```json
{
  "data": [
    {
      "employeeCode": "0947",
      "deviceIp": "192.168.100.201",
      "deviceName": "May MCC00001",
      "machineUserId": "432",
      "state": "unknown",
      "recordedAt": "2026-07-24T13:32:42.000",
      "recordedAtRaw": "2026-07-24 13:32:42",
      "uniqueKey": "192.168.100.201|432|2026-07-24 13:32:42.000|unknown"
    }
  ],
  "meta": {
    "total": 83803,
    "limit": 100,
    "offset": 0
  }
}
```

## 7. Xuat Excel Theo Ngay

Xuat Excel ngay hom nay, vi du ngay `2026-07-24`:

```http
GET http://127.0.0.1:3000/api/v1/attendance-records/export/daily?date=2026-07-24
```

Trong Postman:

1. Chon method `GET`.
2. Dan URL tren.
3. Bam `Send and Download`.
4. Luu file Excel.

File Excel gom:

- Tat ca nhan vien trong bang `NHANVIEN`.
- Ai chua cham van co dong, gio vao/gio ra de trong.
- Ai da cham co gio vao, gio ra.
- Cot `So lan cham` hien tong so lan cham trong ngay.
- Cot `Tat ca gio cham` hien tat ca cac lan cham trong ngay.

## 8. Dung Postman

Lay du lieu cham cong:

```http
GET http://127.0.0.1:3000/api/v1/attendance-records?limit=100&offset=0
```

Xuat Excel:

```http
GET http://127.0.0.1:3000/api/v1/attendance-records/export/daily?date=2026-07-24
```

Kiem tra may cham cong:

```http
GET http://127.0.0.1:3000/api/v1/devices/status
```

Kiem tra lich sync 23h:

```http
GET http://127.0.0.1:3000/api/v1/devices/daily-full-sync/status
```

## 9. Tat Du An

Xem tien trinh Node:

```powershell
Get-Process node
```

Tat service theo PID:

```powershell
Stop-Process -Id <PID> -Force
```

Vi du:

```powershell
Stop-Process -Id 38276 -Force
```

## 10. Luu Y Van Hanh

- Start du an khong tu sync ngay.
- Full sync chi tu chay luc 23h neu service dang bat.
- Muon sync ngay thi phai bat `ATTENDANCE_FULL_SYNC_ENABLED=true`, restart, roi goi API sync.
- Khong nen full sync trong gio lam vi co the lam may cham cong ban.
- API xuat Excel chi doc MySQL, khong goi vao may cham cong, nen khong anh huong viec cham cong.

## 11. Tích Hợp Webhook Nhận Đơn Đã Duyệt (Từ App Request)

Hệ thống cung cấp Endpoint Webhook để **App Request** gọi sang ngay khi có đơn từ được phê duyệt. Hệ thống chấm công sẽ lưu trữ vào bảng `ApprovedRequests` và tự động đối soát vào Bảng công tháng, Bảng số giờ làm việc và Báo cáo Excel.

### 11.1. Webhook Tiếp Nhận Đơn Đã Duyệt

```http
POST http://127.0.0.1:3000/api/v1/requests/approved
Content-Type: application/json
```

#### A. Đơn Xin Nghỉ Phép (`LEAVE`):
```json
{
  "requestId": "REQ-LEAVE-20261025-01",
  "type": "LEAVE",
  "employeeCode": "0493",
  "machineUserId": 171,
  "date": "2026-10-25",
  "details": {
    "leaveType": "ANNUAL",
    "timeRange": "FULL_DAY"
  },
  "approvedBy": "Nguyễn Văn Trưởng Phòng",
  "note": "Nghỉ việc gia đình có đơn xin phép",
  "approvedAt": "2026-10-24T10:00:00.000Z"
}
```
*Ghi chú các loại phép `leaveType`:*
- `ANNUAL`: Nghỉ phép năm (Hiển thị ký hiệu `P` màu vàng).
- `UNPAID`: Nghỉ không lương (Hiển thị ký hiệu `KP`).
- `SICK`: Nghỉ ốm (Hiển thị ký hiệu `O`).
- `MATERNITY`: Nghỉ thai sản (`TS`).
*Phạm vi `timeRange`:* `FULL_DAY` (1.0 ngày), `MORNING` (0.5 ngày), `AFTERNOON` (0.5 ngày).

#### B. Đơn Làm Thêm Giờ (`OT`):
```json
{
  "requestId": "REQ-OT-20261024-02",
  "type": "OT",
  "employeeCode": "0493",
  "machineUserId": 171,
  "date": "2026-10-24",
  "details": {
    "approvedOtHours": 2.5,
    "otRate": 1.5
  },
  "approvedBy": "Trần Quản Đốc",
  "note": "Tăng ca xuất hàng kho",
  "approvedAt": "2026-10-24T18:00:00.000Z"
}
```
*Kết quả:* Bảng công tháng tự động hiển thị `X+OT`, cộng dồn vào cột `Tăng Ca OT (h)` của nhân viên và tổng hợp toàn công ty.

#### C. Đơn Xác Nhận / Bù Giờ Chấm Công (`ATTENDANCE_CONFIRM`):
```json
{
  "requestId": "REQ-CONFIRM-20261023-03",
  "type": "ATTENDANCE_CONFIRM",
  "employeeCode": "0493",
  "machineUserId": 171,
  "date": "2026-10-23",
  "details": {
    "confirmedCheckIn": "08:00:00",
    "confirmedCheckOut": "17:30:00"
  },
  "approvedBy": "Giám Đốc Vận Hành",
  "note": "Quên quẹt thẻ lúc vào",
  "approvedAt": "2026-10-23T17:40:00.000Z"
}
```
*Kết quả:* Hệ thống tự bù giờ vào/ra, tính lại số giờ làm việc thực tế và đánh dấu công xác nhận `*`.

#### D. Đơn Xác Nhận Công Việc / Đi Công Tác (`WORK_CONFIRM` hoặc `BUSINESS_TRIP`):
Dành cho nhân viên đi công tác ngoài công ty, gặp khách hàng, làm việc onsite tại dự án nên không thể có mặt tại văn phòng để quẹt vân tay trên máy Ronald Jack.

```json
{
  "requestId": "REQ-WORK-20261026-004",
  "type": "WORK_CONFIRM",
  "employeeCode": "0493",
  "machineUserId": 171,
  "date": "2026-10-26",
  "details": {
    "timeRange": "FULL_DAY",
    "workLocation": "Nhà máy Bình Dương",
    "workTask": "Khảo sát dự án lắp đặt máy"
  },
  "approvedBy": "Giám Đốc Dự Án",
  "note": "Đi công tác khảo sát nhà máy Bình Dương cả ngày",
  "approvedAt": "2026-10-25T16:00:00.000Z"
}
```
*Kết quả đối soát:*
- **Ký hiệu công**: Tự động chuyển thành **`CT`** (Công tác / Công việc bên ngoài) màu xanh dương nhẹ.
- **Tính ngày công**: Được tính đủ **1.0 ngày công làm việc** (hoặc 0.5 công nếu đi nửa buổi: `X/CT` hoặc `V/CT`).
- **Tính số giờ làm việc**: Được ghi nhận đủ chuẩn **8.0 giờ làm việc** (hoặc 4.0 giờ nếu nửa ngày), không bị tính là vắng mặt hay thiếu giờ.
- **Báo cáo tính lương / Xuất Excel**: Ô công tác được tô màu xanh nhạt `FFDDEBF7`, chữ xanh đậm `1F4E78`, tính đủ công và lương cho nhân sự.

### 11.2. Tra Cứu Đơn Từ Đã Duyệt Trong Tháng

```http
GET http://127.0.0.1:3000/api/v1/requests/approved?month=2026-10
```
Hoặc truy cập trực tiếp tab **"Đơn Phê Duyệt (App Request)"** trên giao diện Web Dashboard (`http://localhost:3000`) để theo dõi trực quan và kiểm tra đối soát.

## 12. Chủ Động Gọi API Kéo Dữ Liệu Từ App HRM & App Request (Mô hình Pull)

Thay vì chỉ chờ các hệ thống khác gửi webhook sang, **Hệ thống Chấm Công có thể CHỦ ĐỘNG GỌI API** sang App HRM và App Request để kéo dữ liệu mới nhất về bất kỳ lúc nào.

### 12.1. Cấu hình trong `.env`

Mở file `.env` và khai báo URL của App HRM và App Request:

```env
# Cấu hình gọi API sang App HRM (Kéo danh sách nhân sự)
HRM_API_BASE_URL=http://192.168.1.100:4000/api/v1
HRM_API_TOKEN=your-token-if-any
HRM_API_EMPLOYEES_PATH=/employees

# Cấu hình gọi API sang App Request (Kéo đơn từ đã duyệt)
REQUEST_APP_API_BASE_URL=http://192.168.1.100:5000/api/v1
REQUEST_APP_API_TOKEN=your-token-if-any
REQUEST_APP_API_APPROVED_PATH=/requests/approved
```

---

### 12.2. Kéo Đơn Từ Phê Duyệt Từ App Request

#### Cách 1: Thao tác trực tiếp trên giao diện Web
1. Mở trình duyệt vào `http://localhost:3000`.
2. Chuyển sang tab **"Đơn Phê Duyệt (App Request)"**.
3. Bấm nút màu tím nổi bật: **`📥 Kéo Đơn Từ App Request`**.
4. Hệ thống sẽ tự động gọi HTTP GET sang App Request theo tháng đang chọn, lưu đơn vào cơ sở dữ liệu và tự động cập nhật ngay lập tức bảng công tháng và bảng số giờ!

*(Có thể bấm vào biểu tượng bánh răng ⚙ bên cạnh để xem hoặc đổi nhanh địa chỉ API của App Request).*

#### Cách 2: Gọi bằng API / Script tự động (Cron job)
```http
POST http://127.0.0.1:3000/api/v1/requests/pull-sync?month=2026-10
Content-Type: application/json

{}
```
*Hệ thống sẽ gọi GET sang `REQUEST_APP_API_BASE_URL/requests/approved?month=2026-10` để lấy danh sách đơn đã duyệt.*

---

### 12.3. Kéo Danh Sách Nhân Sự Từ App HRM

#### Cách 1: Thao tác trên giao diện Web
Bấm nút **`📥 Đồng Bộ HRM`** ngay trên thanh tiêu đề đầu trang. Hệ thống sẽ gọi API sang HRM kéo danh sách nhân sự mới nhất về cập nhật vào bảng `NHANVIEN` và `PHONGBAN`.

#### Cách 2: Gọi bằng API
```http
POST http://127.0.0.1:3000/api/v1/hrm/pull-sync
Content-Type: application/json

{}
```
*Hệ thống sẽ gọi GET sang `HRM_API_BASE_URL/employees` để lấy toàn bộ danh sách nhân sự.*


