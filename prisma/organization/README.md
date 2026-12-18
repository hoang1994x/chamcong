# Chuyển danh mục tổ chức từ MITA sang schema staging

Schema này tách khỏi `prisma/schema.prisma` đang dùng trong ứng dụng. Các lệnh dưới đây dùng hai kết nối riêng và giữ nguyên luồng làm việc hiện tại của Chấm công, Lương và DK Request.

## Ánh xạ dữ liệu

| Nguồn | Đích | Quy tắc |
| --- | --- | --- |
| `CONGTY.MaCongTy`, `TenCongTy` | `companies.code`, `name` | ID do schema mới cấp. Mã thiếu, trùng hoặc thiếu tên được báo để đối soát. |
| `PHONGBAN.MaPhongBan`, `TenPhongBan`, `MaCongTy` | `departments.code`, `name`, `company_id` | Có thể lưu phòng ban chưa xác định công ty để xử lý sau. Hai công ty có thể có phòng cùng tên. |
| `NHANVIEN.MaNhanVien`, `TenNhanVien`, trạng thái và thông tin hồ sơ | `employees` | Mã nhân viên là khóa đối chiếu của đợt này. Bản ghi thiếu hoặc trùng mã được loại khỏi lô để đối soát. |
| `NHANVIEN.MaCongTy`, `MaPhongBan` | `employees.company_id`, `department_id` | Nếu hồ sơ chưa có công ty, có thể lấy từ phòng ban đã đối chiếu. Nếu hai mã chỉ sang hai công ty khác nhau, giữ mã công ty hợp lệ, để trống phòng ban và báo lệch. |
| `nhanvien.id` trong schema hợp nhất | `employee_identities`, nguồn `DK_REQUEST` | Chỉ tạo liên kết khi bảng nguồn có cấu trúc tài khoản hợp nhất. Giữ ID tài khoản để DK Request nối sau. |

Lượt quẹt, mã máy, cấu hình quyền, lịch sử điều chuyển và dữ liệu công lương thuộc các lát chuyển đổi tiếp theo. Ngày sinh và ngày vào làm giữ phần ngày của dữ liệu MITA.

## Diễn tập

Đặt `ORG_V2_LEGACY_DATABASE_URL` trỏ vào bản sao MITA hoặc bản sao `dkpharma_db`. Kết nối nguồn chỉ cần quyền đọc. Đặt `ORG_V2_STAGING_DATABASE_URL` trỏ vào một schema MySQL 8 riêng để thử nghiệm. Lệnh nhập kiểm tra định danh máy chủ và tên cơ sở dữ liệu để chặn việc dùng nguồn làm đích.

```sh
npm run org:v2:preview
npm run org:v2:generate
npm run org:v2:migrate
npm run org:v2:import
npm run org:v2:compare
```

`org:v2:preview` chỉ đọc và in số lượng nguồn, số bản ghi đủ điều kiện cùng các mã cần đối soát. Xem báo cáo trước khi nhập. `org:v2:import` cập nhật staging theo mã trong một giao dịch. Chạy lại cùng nguồn giữ nguyên ID đã cấp và cập nhật dữ liệu staging theo bản sao nguồn. Trước khi sử dụng schema cho nghiệp vụ thật, cần đối chiếu các trường hồ sơ còn thiếu và chốt cách chuyển phần dữ liệu ngoài danh mục này.

`org:v2:compare` đối chiếu danh mục, thông tin hồ sơ đã nhập và liên kết ID tài khoản DK Request (nếu nguồn là bản sao hợp nhất). Lệnh chỉ đọc, ghi mã và tên trường bị lệch, không in giá trị thông tin cá nhân. Báo cáo phân biệt `issues` của nguồn với `discrepancies` giữa dữ liệu đã ánh xạ và staging. Khi có `discrepancies`, lệnh trả mã thoát 1. Trường `queries` đếm SQL của lần đối chiếu staging, không phải số query của mỗi lần mở hồ sơ.

## API đọc staging

Khi backend có `ORG_V2_STAGING_DATABASE_URL` và Prisma Client đã được tạo bằng `npm run org:v2:generate`, Admin hoặc HR có phạm vi toàn hệ thống có thể đọc:

- `GET /api/v1/organization/employees?companyCode=...&departmentCode=...&status=active&limit=50`. Có thể tìm bằng `search` và gửi `afterCode` bằng `nextAfterCode` để lấy trang kế tiếp.
- `GET /api/v1/organization/employees/:code` lấy hồ sơ theo mã nhân viên.

Hai API đọc staging chỉ trả các trường đã chuyển. API hồ sơ hiện tại tiếp tục phục vụ các trường như mã máy, lương và ghi chú. Chỉ chuyển giao diện sang API mới sau khi dữ liệu tương thích và hoàn thành đối soát.
