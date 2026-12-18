# Rà soát lần 2 · Chấm công và DK Request

**17/12/2026, 15:27–15:30 (UTC+7) · HEAD d22f7ac và thay đổi cục bộ · Node 22.20.0**

**Khuyến nghị tiếp tục hoãn chuyển đổi trên dữ liệu thật.** Các truy vấn trực tiếp dùng tên bảng cũ trong backend đã được chuyển đổi đáng kể. Tuy nhiên, mô phỏng cho thấy một thao tác đổi mã thất bại vẫn có thể thay đổi lịch sử của người khác. Cũng cần xử lý việc ghi nhận công, đồng bộ đơn, lưu ảnh và đóng gói bản phát hành trước khi triển khai.

Đối chiếu với [báo cáo lần 1](./BAO_CAO_RA_SOAT_2026-12-17.md). Các phát hiện bổ sung dưới đây có thể đã tồn tại từ trước. Không có cơ sở kết luận chúng đều do lần sửa gần nhất gây ra.

## 1. Kết quả chạy lại

| Kiểm tra | Lần 1, mốc cuối | Lần 2 |
|---|---|---|
| Dòng khớp tìm kiếm ba tên bảng cũ trong src | 91, gồm cả chú thích | 1, chỉ là chú thích tại org-structure.service.ts:2044 |
| Jest backend | 32/35 đạt | 32/35 đạt, cùng 3 lỗi |
| Coverage toàn bộ src | 2,14% dòng | 2,14% dòng, 1,04% nhánh |
| Jest DK Request chạy riêng | 5/5 | 5/5, chỉ kiểm tra định dạng số |
| TypeScript backend kèm test, hai frontend | Đạt | Đạt |
| Build backend và hai frontend | Đạt cục bộ | Đạt cục bộ với thư mục đầu ra tạm |
| Prisma validate | 2/2 | 2/2 |
| node --check cho scripts và tools | 21/21 | 21/21 |
| Oxlint frontend chấm công | 70 cảnh báo | 70 cảnh báo |
| git diff --check | — | 7 dòng thừa khoảng trắng trong HRM và payroll |

**Đính chính phạm vi.** Lần trước công cụ liệt kê theo quy tắc Git đếm 163 tệp backend. Lần này đọc trực tiếp 164 tệp .ts trên đĩa, gồm một tệp bị Git bỏ qua. Đã kiểm tra các chuỗi và mẫu chuỗi TypeScript chứa tên của 8 bảng, 2 view cũ. Các bí danh trả về như AS MaNhanVien vẫn có thể hợp lệ. Không thấy câu lệnh trực tiếp đọc, ghi ba bảng cũ trong src theo phép quét trên. Có một truy vấn metadata vẫn phụ thuộc tên cũ. Kết quả không chứng minh tất cả SQL động chạy được trên MySQL.

**Ba lỗi Jest.** test/unit/mysql-attendance-record.repository.spec.ts:67–68,77,87–88 so sánh với nv.MaNhanVien, cio.MaChamCong, m.DiaChiIP, cio.GioCham. Repository trả nv.employee_code, cio.machine_user_id, m.ip_address, cio.punch_time. Tên mới khớp với bản đồ đổi tên trong scripts/db/migrate-schema-to-english.mjs. Sửa kỳ vọng sau khi kiểm tra truy vấn trên schema đích, giữ kiểm tra thứ tự tham số. Không nên đổi ngược SQL chỉ để test đạt.

## 2. Phát hiện bổ sung

### P0 · Đổi mã chấm công có thể sửa dữ liệu dù yêu cầu thất bại

**Đã mô phỏng.** src/hrm/services/hrm-integration.service.ts:568–650. Cho mã 20 đang thuộc một nhân viên đã nghỉ, nhân viên nhận mã không tồn tại. Hàm updateMachineUserId phát ba lệnh UPDATE lên employees, attendance_logs và ApprovedRequests trước khi báo không tìm thấy người nhận. Các câu lệnh dùng pool riêng lẻ, không có transaction chung. Phép thử ghi nhận thứ tự lệnh trên đối tượng giả, không ghi DB thật.

**Khắc phục.** Xác nhận người nhận trước khi sửa dữ liệu. Dùng một kết nối và transaction để khóa các hàng liên quan, kiểm tra lại chủ mã, cấp mã thay thế và cập nhật các bảng. Thử người nhận không tồn tại, hai yêu cầu đồng thời và lỗi sau mỗi lệnh. Trường hợp thất bại phải giữ nguyên cả ba bảng.

### P1 · Tái sử dụng mã máy có thể gắn sai tên trong lịch sử mobile

**Đọc mã.** Hàm trên không cập nhật att_mobile_punches. mobile-punch.service.ts:251–258 lấy mã nhân viên từ bản ghi cũ nhưng ghép tên và phòng ban theo machineUserId hiện tại. Nếu A nghỉ và B nhận mã của A, lịch sử có thể hiện mã A cùng tên B. Cần kiểm thử bằng hai nhân viên giả, ưu tiên liên kết qua định danh nhân viên ổn định và lưu thông tin tại thời điểm chấm nếu cần lịch sử chính xác.

### P1 · Chuyển phòng ban có thể để lại tên phòng cũ

**Đã mô phỏng.** hrm-integration.service.ts:119–147,473–501,790–795. hasUnifiedDepartmentColumn tìm cột department của nhanvien. Khi mô phỏng schema chỉ có employees.department, updateEmployeeDetails nhận phòng mới mã B, tên NEW. Câu UPDATE có mã B và thiếu tên NEW. Prisma vẫn ánh xạ thuộc tính department tại prisma/schema.prisma:946. Các nơi đọc tên trực tiếp có thể khác nơi JOIN departments.

**Khắc phục.** Kiểm tra đúng bảng employees hoặc chọn duy nhất một nguồn tên phòng. Thử cả đồng bộ HRM và cập nhật thủ công. Đọc lại qua Prisma và SQL sau khi chuyển phòng để bảo đảm cùng kết quả.

### P0 cho bản build sạch · Thiếu mã nguồn dữ liệu năng lực

**Đã mô phỏng bằng TypeScript Compiler API.** .gitignore:6 chứa mẫu data, áp dụng cả src/payroll/data/competency-seed.data.ts. git check-ignore xác nhận tệp này bị bỏ qua, git ls-files không liệt kê nó. payroll.service.ts:29 nhập tệp và dòng 253 dùng dữ liệu. Khi trình biên dịch được cấu hình coi riêng tệp này là vắng mặt, kết quả là TS2307 tại payroll.service.ts. Không xóa tệp trên đĩa. Bản build cục bộ có sẵn tệp nên đạt.

**Khắc phục.** Nếu dữ liệu phù hợp để quản lý phiên bản, chỉ bỏ qua /data ở gốc hoặc thêm ngoại lệ hẹp cho tệp nguồn. Nếu cần sinh dữ liệu, thêm bước tạo tệp trước build. Xác minh bằng checkout sạch và CI. Bốn tệp unit test mới, các dịch vụ tổ chức và script chưa được theo dõi cũng cần được đưa vào đúng bản phát hành.

## 3. Trạng thái từng mục cũ

| Mục | Kết quả lần 2 | Điều kiện để đóng |
|---|---|---|
| P0-01 · Schema | Đã chuyển các truy vấn trực tiếp được quét. Còn metadata HRM, 3 test trượt và chưa xác nhận DB đích. | Thử migration trên bản sao và đối chiếu công, phép, lương. Script organization-v2-import.mjs:118–155 đọc nguồn legacy, cần trỏ đúng nguồn cũ nếu tiếp tục dùng. |
| P0-02 · Chấm công mobile | Tái hiện lỗi ghi thứ hai nhưng processPunch trả success=true, mobile-punch.service.ts:190–231. | Ghi hai bảng nguyên tử, thử lỗi và gửi lại. |
| P0-03 · Ảnh | frontend/vite.config.ts:25–26 vẫn dọn public, ảnh nằm ở public/uploads/punches. Compose chỉ gắn /app/data. | Tách vùng lưu bền vững, so sánh ảnh trước và sau build, tạo lại container. |
| P0-04 · Đồng bộ đơn | Script sync-all-approved-requests-to-attendance.mjs:324 xóa DKREQ-% trước khi ghi lô. Service cũng xóa rồi ghi từng ngày. | Thử lỗi lô thứ hai, không mất dữ liệu cũ. |
| P1-01 · Nghỉ dài | Tái hiện 01/01–30/06/2026 chỉ sinh 90/181 ngày, dừng 31/03. | Xử lý đủ 181 ngày hợp lệ, thử mốc 89–91 ngày. |
| P1-02 · Nghỉ nửa ngày | Tái hiện với đơn đã duyệt 12 giờ, 13h ngày 05/01 đến 17h ngày 06/01 giờ Việt Nam, sinh 2 FULL_DAY. | Phân bổ theo ca. Với ca 8 giờ và 12 giờ nghỉ hợp lệ, tổng là 1,5 ngày. |
| P1-03 · Duyệt đơn | Đơn không có người duyệt sinh 2 dòng khi chạy riêng, được lọc bỏ khi chạy toàn bộ. Bộ lọc tháng vẫn dựa trên createAt. | Dùng chung tiêu chí phê duyệt và lọc theo ngày hiệu lực. |
| P1-04 · Excel | Mẫu OT khác tên, 3 luồng hành chính cùng trỏ đến mẫu express_delivery không tồn tại. Git bỏ qua cả 7 mẫu XLSX cục bộ. | Kiểm tra từng loại xuất trên bản đóng gói sạch. |
| P1-05 · Docker | Dockerfile chưa sao chép schema và template, chưa chạy prisma generate. | Build image sạch, thử xuất tệp và truy vấn DB thử nghiệm. |
| P1-06 · Health | docker-compose.yml:48 gọi /health luôn trả ok tại src/main.ts:86–92. | Tách readiness, thử khi DB mất và phục hồi kết nối. |

## 4. Thứ tự xử lý và giới hạn

1. Tạm tránh gán lại mã máy và đồng bộ xóa toàn bộ trên dữ liệu thật. Sửa các thao tác ghi dở dang, bảo toàn ảnh và kiểm tra lịch sử mobile.
2. Hoàn thiện metadata HRM, cập nhật test đổi tên, đóng gói tệp nguồn và mẫu báo cáo. Build lại từ checkout sạch.
3. Sửa phân bổ ngày nghỉ và điều kiện duyệt trước khi đối soát kỳ công. Chạy kiểm thử tích hợp trên MySQL tách biệt, so sánh tổng theo từng nhân viên.
4. Xử lý cảnh báo theo phụ lục lần 1. Dọn khoảng trắng ở hrm-integration.service.ts:63,634–635 và payroll.service.ts:1301–1304.

Các lệnh build, Jest, Prisma và lint nằm trong báo cáo lần 1. Lần này dùng thêm mô phỏng service với pool, Prisma và lưu ảnh giả, cùng phép thử TypeScript ẩn một tệp. Không chạy migration, E2E khởi tạo AppModule, Docker, thiết bị thật hay phép đo tải. Chưa có bằng chứng dữ liệu thực tế đã sai hoặc bị mất. Báo cáo chỉ phản ánh trạng thái cục bộ lúc kiểm tra.
