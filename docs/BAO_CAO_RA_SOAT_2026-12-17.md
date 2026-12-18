# Báo cáo rà soát dự án chấm công và DK Request

**17/12/2026 · Git d22f7ac và các thay đổi cục bộ · Node 22.20.0 · Windows**

**Khuyến nghị tạm hoãn triển khai bản chuyển đổi cơ sở dữ liệu và đồng bộ lại toàn bộ đơn.** Cần xác nhận cùng một bộ mã chạy được với schema đích, giữ được lịch sử chấm công khi có lỗi ghi và bảo toàn ảnh khi build. Hai tình huống nghỉ phép đã cho kết quả sai hoặc thiếu ngày trong phép thử cô lập. Chưa có bằng chứng xác nhận dữ liệu nhân viên thực tế bị ảnh hưởng.

## 1. Phạm vi và kết quả

Kiểm kê 576 tệp TS/TSX trong src (163), frontend/src (138), frontend-request/src (245) và packages (30). Kiểm tra tự động kết hợp đọc sâu các đường xử lý chấm công, phê duyệt, nghỉ phép, tính công, báo cáo, HRM, lưu trữ và triển khai. Đã xem cấu hình Capacitor, workflow mobile, Docker và hai schema Prisma. Đây là rà soát theo rủi ro, không phải xác nhận thủ công từng dòng hay kiểm thử mọi màn hình.

Thư mục đang được chỉnh sửa trong lúc kiểm tra. Các mốc dưới đây ghi nhận phiên bản trên đĩa lúc chạy từng phép thử. Đặc biệt, repository chấm công đổi từ CheckInOut sang attendance_logs ngay trong phiên. Bốn tệp test mới và một số script, DTO, dịch vụ tổ chức chưa được Git theo dõi tại thời điểm kiểm tra.

| Hạng mục | Bằng chứng |
|---|---|
| Backend | Biên dịch có xuất tệp ra thư mục tạm và kiểm tra kiểu gồm cả test đều đạt tại thời điểm chạy. |
| Hai giao diện | Cả hai qua kiểm tra kiểu và build production vào thư mục tạm. Vite chấm công cảnh báo về __dirname. Cảnh báo đường dẫn tạm của DK Request do cách chạy kiểm tra. |
| Jest backend | Lần đầu 35/35 đạt. Lần cuối 15:15 sau khi đổi tên cột, 32 đạt, 3 trượt trong cùng một suite. Chi tiết ở mục 2. |
| DK Request | Chạy riêng numberToWords.test.ts đạt 5/5. Lệnh test mặc định ở gốc không thu thập bộ này. |
| Coverage backend | Khi chọn toàn bộ src/**/*.ts, 2,10% câu lệnh, 1,04% nhánh, 2,13% hàm, 2,14% dòng. Nếu chỉ đo tệp được nạp ở lượt đầu thì số dòng đạt 22,93%, dễ đánh giá quá cao. |
| Prisma và script | prisma validate đạt cho cả hai schema. 21 tệp JS/MJS trong scripts và tools qua node --check. Các bước này chưa đối chiếu cấu trúc DB thật. |
| Oxlint | frontend có 70 cảnh báo, mã thoát 0. Hai dự án còn lại chưa có script lint tương ứng trong package.json. |

**Giới hạn.** Không chạy migration, import, ghi vào MySQL, kết nối máy chấm công hoặc gửi thông báo. Test E2E hiện nạp AppModule và gọi app.init(), có thể kích hoạt ghi dữ liệu khi khởi tạo (ví dụ src/modules/workflows/workflows.service.ts dòng 29–89). Chưa chạy E2E vì không xác định được DB thử nghiệm tách biệt. Không tìm thấy lệnh Docker trên PATH. Chưa build APK/IPA, thử thiết bị thật, đo tải hoặc chạy toàn bộ quy trình tính lương. Các nhận định Docker và hiệu năng dựa trên cấu hình, mã nguồn.

## 2. Các việc cần xử lý trước triển khai

P0 là điều kiện nên chặn triển khai hoặc thao tác dữ liệu liên quan. P1 cần hoàn thành trước kỳ chốt công hay trước khi phát hành tính năng liên quan. P2 thuộc kế hoạch cải thiện chất lượng.

### P0-01 · Mã SQL và schema đang ở hai giai đoạn chuyển đổi

- **Bằng chứng.** scripts/db/migrate-schema-to-english.mjs dòng 23–31, 228–322 đổi tên bảng, cột và tạo view tiếng Anh. verify-english-schema.mjs dòng 35 coi tên cũ là không hợp lệ. Trong khi repository đã đọc attendance_logs và employees (dòng 184–187), attendance-summary.service.ts dòng 485–495 vẫn dùng NHANVIEN, PHONGBAN và CheckInOut tại mốc quét. Xem phụ lục A để biết các vị trí còn lại.
- **Tác động có điều kiện.** Sau khi bỏ bảng cũ, truy vấn còn dùng tên cũ có thể lỗi khi tổng hợp công, đọc nhân sự và tính lương. Nếu giữ schema cũ thì truy vấn mới cũng cần được kiểm tra. Chưa xác nhận schema đang chạy.
- **Xử lý.** Chốt một phiên bản mã và DB đích. Chạy thử trên bản sao có dữ liệu giả lập, kiểm tra cả phân biệt hoa thường. Script chuẩn hóa tên sang chữ thường để kiểm tra rồi RENAME bằng tên cố định ở dòng 207–235, nên giữ tên thực từ information_schema. Đối soát số lượt quẹt, tổng giờ, phép, OT, suất ăn theo nhân viên/tháng trước và sau. Thử phục hồi bản sao lưu trước khi chuyển thật.
- **Ba test trượt khi đổi tên.** test/unit/mysql-attendance-record.repository.spec.ts dòng 67–68, 77, 87–88 mong đợi MaNhanVien/MaChamCong, DiaChiIP và GioCham. Mã đã trả employee_code/machine_user_id, ip_address và punch_time. Cập nhật kỳ vọng sau khi xác nhận schema. Thêm test thực thi truy vấn trên MySQL thử nghiệm để phát hiện sai cột ngay cả khi chuỗi kỳ vọng khớp.

### P0-02 · Chấm công di động báo thành công dù ghi nhật ký thất bại

**Đã tái hiện.** src/attendance/services/mobile-punch.service.ts dòng 166–231 lưu ảnh, ghi att_mobile_punches rồi ghi nhật ký tính công. Khối catch chỉ ghi cảnh báo cho mọi lỗi ở lần ghi thứ hai. Khi giả lập lần đầu có insertId và lần hai ném SIMULATED_WRITE_ERROR, processPunch vẫn trả success=true. Nhân viên có thể nhận thông báo thành công trong khi bảng công thiếu lượt.

**Sửa và nghiệm thu.** Ghi hai bảng trên cùng kết nối và transaction. Chỉ coi trùng là thành công khi xác nhận đúng lượt đã tồn tại. Có cơ chế dọn ảnh khi rollback. Thử mất kết nối, lỗi lần ghi thứ hai và gửi lại cùng lượt. Kết quả phải là một lượt hoàn chỉnh hoặc trạng thái thất bại/chờ xử lý có thể đối soát.

### P0-03 · Build có thể xóa ảnh, tạo lại container có thể mất tệp

frontend/vite.config.ts đặt outDir là ../public với emptyOutDir bật. mobile-punch.service.ts dòng 65, 311–318 lưu ảnh tại public/uploads/punches. frontend/capacitor.config.json cũng dùng ../public làm webDir. docker-compose.yml dòng 46 chỉ gắn volume ứng dụng vào /app/data trong khi src/main.ts dòng 78–83 phục vụ cả uploads và public. Ảnh có thể bị xóa khi build trực tiếp, còn tệp đính kèm trong lớp ghi container có thể mất khi tạo lại container.

Chuyển tệp phát sinh sang vùng lưu bền vững ngoài thư mục build, giữ tương thích URL cũ, sao lưu trước khi di chuyển. Kiểm thử bằng ảnh và tệp giả, so sánh checksum sau build và sau khi tạo lại container. Phiên rà soát đã tách đầu ra build, không thử xóa dữ liệu.

### P0-04 · Đồng bộ xóa trước, ghi sau, thiếu khả năng khôi phục giữa chừng

src/request/services/request-integration.service.ts dòng 479–495, 556–692 xóa theo mã đơn trước khi ghi từng ngày. Lỗi xóa dữ liệu bữa ăn bị bỏ qua. scripts/db/sync-all-approved-requests-to-attendance.mjs dòng 324–358 xóa mọi dòng DKREQ-% rồi ghi theo lô 500, không thấy transaction bao quanh. Nếu lô sau thất bại, tập dữ liệu có thể thiếu một phần. Nếu đầu vào rỗng ngoài dự kiến, cần dừng trước DELETE.

Chuẩn bị và kiểm đếm dữ liệu mới trước khi thay thế. Dùng transaction theo đơn, bảng trung gian cho lần đồng bộ lớn, ngăn hai lần chạy cùng phạm vi. Giả lập lỗi ở lô thứ hai, xác nhận dữ liệu cũ còn nguyên. Chạy lại hai lần phải cho cùng số dòng và tổng công.

## 3. Lỗi nghiệp vụ và vận hành ưu tiên cao

### P1-01 · Mất phần kỳ nghỉ sau ngày thứ 90

**Đã tái hiện.** Trong request-integration.service.ts dòng 432–457 và script sync-all-approved-requests-to-attendance.mjs dòng 45–65, vòng lặp dừng ở 90 trước khi xử lý riêng thai sản. Gọi resolveLeaveDates với 01/01–30/06/2026, 0 giờ và MATERNITY cho 90 ngày, cuối cùng là 31/03. Khoảng lịch bao gồm hai đầu có 181 ngày, thiếu 91 ngày. Xác nhận công và cắt cơm cũng dùng hàm mở rộng khoảng ngày.

Chia lô nhưng xử lý đến hết khoảng hợp lệ. Với dữ liệu sai, trả lỗi rõ ràng thay vì cắt ngầm. Kiểm thử 89, 90, 91, 181 ngày và khoảng qua năm nhuận. Đối chiếu kết quả service với script.

### P1-02 · Đơn nhiều ngày mất thông tin nửa ngày

**Đã tái hiện với dữ liệu giả.** Đơn 12 giờ từ 13h ngày 05/01 đến 17h ngày 06/01/2026 giờ Việt Nam sinh hai dòng FULL_DAY. request-integration.service.ts dòng 574–578 và 641–645 chỉ xét nửa ngày khi có đúng một ngày. attendance-summary.service.ts dòng 1137–1169 có nhánh cộng 1 ngày nghỉ cho mỗi FULL_DAY. Với ca 8 giờ, trường hợp này có thể cộng 2 thay vì 1,5 ngày nếu không có điều kiện ghi đè.

Tính phần giao của từng ngày với ca làm việc và giờ nghỉ. Xác nhận quy tắc cho ca khác 8 giờ, ngày nghỉ theo lịch và hai nửa ngày khác loại. Kiểm tra tổng giờ trên đơn, bảng ngày, bảng tháng và Excel phải khớp. Nên xử lý P1-01 và P1-02 trước khi chạy lại dữ liệu lịch sử.

### P1-03 · Tiêu chí duyệt không thống nhất và thiếu đơn khi đồng bộ theo tháng

- **Đã tái hiện.** Cùng một đơn giả không có người duyệt, syncApprovedRequestById sinh 2 dòng nhưng syncAllApprovedRequestsFromLocalDb trả totalFetched=0. Xem request-integration.service.ts dòng 533–539 và 749–754. Cần quy định rõ loại đơn tự duyệt và dùng chung một hàm xét trạng thái.
- **Đọc mã.** Dòng 716–746 lọc theo createAt với khoảng đệm trước 35 ngày và sau 15 ngày, áp dụng take trước khi lọc trạng thái. Đơn tạo tháng 1 có hiệu lực tháng 5 sẽ nằm ngoài cửa sổ đồng bộ tháng 5. Đơn mới chưa duyệt cũng có thể chiếm hết giới hạn. Truy vấn theo giao khoảng hiệu lực, lọc duyệt trước phân trang và đối soát cả đơn đã hủy.
- **Dấu thời gian.** Dòng 552–553 dùng giờ chạy lại làm approvedAt, còn script dòng 184–185 lấy thời điểm phê duyệt. Tách thời điểm phê duyệt khỏi thời điểm đồng bộ để giữ lịch sử nhất quán.

### P1-04 · Bốn luồng xuất Excel không tìm thấy mẫu

| Luồng | Đường dẫn kiểm tra | Kết quả |
|---|---|---|
| Tăng ca | src/modules/reports/strategies/hrExport.ts 119–125 | Mã cần overtime_request_report_template.xlsx, trên đĩa có overtime_report_template.xlsx. |
| Phòng họp, công chứng, sửa thiết bị | adminExport.ts 332–336, 401–405, 470–474 | Cả ba dùng express_delivery/express_delivery_report_template.xlsx. Không có mẫu này trong template/report. |

Các hàm được đăng ký ở strategies/index.ts. Lỗi dự kiến tại readFile khi đi nhánh Excel. Nhánh JSON trả về trước đó. Cần kiểm tra đúng tiêu đề và thứ tự cột cho từng loại, tránh dùng chung mẫu sai nội dung. Thêm kiểm thử mở lại tệp đã xuất và đối chiếu một dòng mẫu.

**Phạm vi rộng hơn.** Cả 7 mẫu XLSX cục bộ đều không được Git theo dõi do .gitignore dòng 13. Chỉ đưa các mẫu trống đã kiểm tra vào quản lý phiên bản hoặc kho tài nguyên có phiên bản. Thêm bước xác nhận đủ mẫu khi build từ bản checkout sạch.

### P1-05 · Docker thiếu bước tạo Prisma Client và thiếu tài nguyên

Dockerfile chỉ sao chép cấu hình TypeScript, frontend và src trước npm run build. Không thấy sao chép prisma/schema.prisma hay chạy prisma generate cho ứng dụng dùng @prisma/client trong src/database/prisma/prisma.service.ts. Máy hiện tại đã có client sinh trước nên build cục bộ đạt chưa chứng minh build sạch đạt. Image chạy cũng thiếu template dùng bởi modules/files/files.service.ts dòng 127–140 và các báo cáo. Client tổ chức nằm trong data/generated/organization-v2, cần quy trình tạo riêng khi dùng chức năng này.

Thêm bước generate từ đúng schema trước biên dịch, đóng gói mẫu và kiểm tra client sau prune. Xác định nơi phát hành DK Request vì npm run build chỉ build frontend chấm công và backend, còn build:all mới có DK Request. Nếu phát hành riêng, ghi rõ quy trình. Kiểm thử image sạch bằng truy vấn nhân viên, xuất DOCX và XLSX.

### P1-06 · Kiểm tra sức khỏe chưa phản ánh khả năng phục vụ dữ liệu

docker-compose.yml dòng 48 gọi /health. src/main.ts dòng 86–92 luôn trả ok. HealthController kiểm tra Prisma trên tuyến API nhưng trả nội dung degraded với HTTP 200 khi lỗi. test/app.e2e-spec.ts tự loại health khỏi tiền tố, không khởi động theo main.ts nên tuyến được kiểm thử khác tuyến Compose dùng.

Tách kiểm tra tiến trình còn sống và kiểm tra sẵn sàng. Kiểm tra cả MySQL pool và Prisma theo nhu cầu từng module, trả HTTP 503 khi phụ thuộc bắt buộc chưa sẵn sàng. Thử ngắt và khôi phục DB trong môi trường thử nghiệm.

## 4. Cảnh báo và cải tiến P2

| Nhóm Oxlint | Số | Cách xử lý |
|---|---:|---|
| set-state-in-effect | 38 | Với giá trị suy ra từ props, tính trực tiếp hoặc khởi tạo khi mở form. Giữ effect cho đồng bộ bên ngoài. |
| purity | 13 | Cố định mốc thời gian cho mỗi lần tính, nhất là màn hình tuyển dụng và báo cáo. |
| only-export-components | 9 | Tách hằng số và hàm dùng chung khỏi tệp component khi ảnh hưởng tải lại nóng. |
| preserve-manual-memoization | 7 | Kiểm tra phụ thuộc trước khi thay đổi useMemo/useCallback. |
| exhaustive-deps | 3 | Ưu tiên kiểm tra bộ lọc công ty và phòng ban. |

Ba vị trí cần thử trước là AttendanceWorkspace.tsx dòng 696 (activeCompanyDeptSet), MealAttendancePage.tsx dòng 450 (selectedCompany, matchesCompany, singleScopeDept) và MonthlyOtView.tsx dòng 191 (daysMeta đổi tham chiếu mỗi lần render). Đổi công ty khi dữ liệu vẫn giữ nguyên, kiểm tra danh sách, tổng và file xuất cùng thay đổi. Đây là cảnh báo tĩnh, chưa tái hiện sai giao diện. Với Vite, thay __dirname tại frontend/vite.config.ts dòng 11 bằng import.meta.dirname khi môi trường hỗ trợ và chạy lại build.

**Hiệu năng.** request-integration.service.ts dòng 739–762 tải danh sách rồi truy vấn lại từng đơn và ghi từng ngày tuần tự. Đo số truy vấn, thời gian và bộ nhớ trên bộ 100, 1.000 và 10.000 đơn trước khi tối ưu. Dùng phân trang ổn định và ghi theo lô sau khi bảo đảm tính toàn vẹn.

**Bảo trì.** Dùng chung hàm phân bổ nghỉ và chuyển đổi ngày giữa service và script. Tách quy tắc tính công khỏi truy vấn SQL trong attendance-summary.service.ts. Backend và DK Request đang tắt strict, Jest tắt diagnostics. Bật kiểm tra kiểu trong CI độc lập với Jest, siết dần từng module. Đưa các tệp nguồn và test mới vào cùng thay đổi sau khi rà soát, loại dữ liệu sao lưu khỏi phần mã phát hành.

## 5. Kế hoạch nghiệm thu

1. **Trước migration** — chốt mã, kiểm tra lại phụ lục A, chạy schema trên MySQL thử nghiệm, xác minh phục hồi và đối soát dữ liệu. Không chạy xóa toàn bộ để sửa riêng một kỳ.
2. **Trước chốt công** — thêm test lỗi ghi thứ hai, khôi phục khi lỗi giữa lô, nghỉ dài ngày, nửa ngày, đơn tạo sớm, trạng thái hủy và gửi lại. So sánh báo cáo công, phép, suất ăn, OT và đầu vào tính lương trên cùng bộ dữ liệu giả.
3. **Trước phát hành** — build từ checkout sạch, sinh client, thử xuất từng mẫu, kiểm tra ảnh qua build và tạo lại container. Chạy thử Android/iOS với máy thật và chấm công có mạng gián đoạn.
4. **Trong CI** — bổ sung workflow kiểm tra pull request bên cạnh ba workflow mobile. Chạy test cả hai dự án có test, kiểm tra kiểu, lint, build, validate Prisma và kiểm thử tích hợp với MySQL riêng. Ghi nhận mức coverage hiện tại và yêu cầu test cho thay đổi tính công, tránh tăng số cảnh báo.

### Lệnh tái kiểm tra từ thư mục gốc bằng PowerShell

```powershell
npm.cmd test
node_modules/.bin/jest.cmd --config jest.config.js --runInBand --coverage --coverageReporters=text --collectCoverageFrom="src/**/*.ts" --roots src test
node_modules/.bin/jest.cmd --config jest.config.js --runInBand --roots frontend-request/src --testRegex "numberToWords.test.ts$" --testPathIgnorePatterns node_modules --modulePathIgnorePatterns node_modules
node_modules/.bin/tsc.cmd --noEmit --incremental false
node_modules/.bin/tsc.cmd -p tsconfig.build.json --outDir "$env:TEMP/backend-audit-$([guid]::NewGuid())" --incremental false
node_modules/.bin/tsc.cmd -p frontend --noEmit
npm.cmd --prefix frontend-request run typecheck
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build -- --outDir "$env:TEMP/cham-audit-$([guid]::NewGuid())"
npm.cmd --prefix frontend-request run build -- --outDir "$env:TEMP/req-audit-$([guid]::NewGuid())"
node_modules/.bin/prisma.cmd validate
node_modules/.bin/prisma.cmd validate --config prisma/organization.config.ts
rg -n -i '\b(from|join|into|update|table) +(nhanvien|checkinout|phongban)\b' src
```

## Phụ lục A · Các tham chiếu SQL cần đối chiếu

Mốc 15:12:28, ngày 17/12/2026. Tìm không phân biệt hoa thường ba tên nhanvien, phongban, checkinout ngay sau FROM, JOIN, INTO, UPDATE hoặc TABLE trong src. Có 91 dòng khớp ở 5 tệp. Một truy vấn có thể chiếm nhiều dòng. Đây là danh sách để kiểm tra lại sau khi hoàn tất đổi tên, không phải số lỗi độc lập.

- `src/attendance/services/attendance-summary.service.ts` (8) — dòng 485, 486, 495, 843, 844, 858, 2273, 2274
- `src/hr-lifecycle/hr-lifecycle.service.ts` (15) — dòng 96, 176, 602, 608, 668, 821, 822, 951, 999, 1033, 1058, 1194, 1250, 1290, 1302
- `src/hrm/services/hrm-integration.service.ts` (37) — dòng 63, 105, 122, 182, 297, 299, 349, 351, 375, 434, 477, 562, 580, 600, 605, 609, 623, 634, 644, 680, 697, 717, 743, 747, 758, 812, 1189, 1190, 1309, 1330, 1352, 1359, 1397, 1452, 1467, 1498, 1523
- `src/org-structure/org-structure.service.ts` (17) — dòng 264, 704, 711, 724, 729, 1158, 1993, 2044, 2048, 2054, 2143, 2144, 2215, 2265, 2266, 2317, 2738
- `src/payroll/services/payroll.service.ts` (14) — dòng 380, 381, 1033, 1034, 1040, 1307, 1308, 1394, 2010, 2011, 2295, 2296, 2323, 2324

## Phụ lục B · Toàn bộ 70 cảnh báo Oxlint

Đường dẫn tính từ frontend. Hai số sau tên tệp là dòng và cột.

```text
src/components/Employee360Dialog.tsx:61:16  react(purity)
src/components/Employee360Dialog.tsx:87:12  react(set-state-in-effect)
src/components/MonthlyOtView.tsx:191:19  react-hooks(exhaustive-deps)
src/components/SalaryModeTab.tsx:89:10  react(set-state-in-effect)
src/components/ui/badge.tsx:47:17  react(only-export-components)
src/components/ui/button.tsx:66:18  react(only-export-components)
src/components/ui/form.tsx:159:3  react(only-export-components)
src/components/ui/tabs.tsx:90:52  react(only-export-components)
src/context/AuthContext.tsx:180:6  react(preserve-manual-memoization)
src/context/AuthContext.tsx:198:5  react(preserve-manual-memoization)
src/context/AuthContext.tsx:249:17  react(only-export-components)
src/context/AuthContext.tsx:71:10  react(set-state-in-effect)
src/hooks/useOrgFilter.ts:31:7  react(set-state-in-effect)
src/hooks/useOrgFilter.ts:61:6  react(preserve-manual-memoization)
src/hooks/useOrgFilter.ts:61:6  react(preserve-manual-memoization)
src/layout/Topbar.tsx:70:10  react(set-state-in-effect)
src/layout/Topbar.tsx:82:12  react(set-state-in-effect)
src/pages/AnnualTaxReportPage.tsx:120:10  react(set-state-in-effect)
src/pages/AttendanceWorkspace.tsx:696:44  react-hooks(exhaustive-deps)
src/pages/DailyShiftPlanPage.tsx:245:7  react(set-state-in-effect)
src/pages/DailyShiftPlanPage.tsx:294:10  react(set-state-in-effect)
src/pages/DeviceManagerPage.tsx:122:10  react(set-state-in-effect)
src/pages/EmployeesPage.tsx:1018:26  react(set-state-in-effect)
src/pages/EmployeesPage.tsx:1021:10  react(set-state-in-effect)
src/pages/EmployeesPage.tsx:1327:6  react(preserve-manual-memoization)
src/pages/LoginPage.tsx:77:7  react(set-state-in-effect)
src/pages/MealAttendancePage.tsx:350:18  react(purity)
src/pages/MealAttendancePage.tsx:350:49  react(purity)
src/pages/MealAttendancePage.tsx:356:7  react(set-state-in-effect)
src/pages/MealAttendancePage.tsx:362:26  react(set-state-in-effect)
src/pages/MealAttendancePage.tsx:414:10  react(set-state-in-effect)
src/pages/MealAttendancePage.tsx:418:10  react(set-state-in-effect)
src/pages/MealAttendancePage.tsx:450:29  react-hooks(exhaustive-deps)
src/pages/MobilePunchPage.tsx:206:6  react(preserve-manual-memoization)
src/pages/MobilePunchPage.tsx:209:10  react(set-state-in-effect)
src/pages/MobilePunchPage.tsx:298:10  react(set-state-in-effect)
src/pages/MobilePunchPage.tsx:311:7  react(set-state-in-effect)
src/pages/MyAttendancePage.tsx:130:17  react(only-export-components)
src/pages/MyAttendancePage.tsx:140:17  react(only-export-components)
src/pages/MyAttendancePage.tsx:152:17  react(only-export-components)
src/pages/MyAttendancePage.tsx:179:10  react(set-state-in-effect)
src/pages/MyAttendancePage.tsx:186:17  react(only-export-components)
src/pages/MyAttendancePage.tsx:210:10  react(set-state-in-effect)
src/pages/MyAttendancePage.tsx:254:6  react(preserve-manual-memoization)
src/pages/MyPayslipPage.tsx:96:10  react(set-state-in-effect)
src/pages/OrganizationPage.tsx:76:10  react(set-state-in-effect)
src/pages/PayrollPage.tsx:858:10  react(set-state-in-effect)
src/pages/PeriodLockPage.tsx:44:10  react(set-state-in-effect)
src/pages/RecruitmentPage.tsx:144:18  react(purity)
src/pages/RecruitmentPage.tsx:161:29  react(purity)
src/pages/RecruitmentPage.tsx:206:10  react(set-state-in-effect)
src/pages/RecruitmentPage.tsx:347:37  react(purity)
src/pages/ReportsCenterPage.tsx:107:10  react(set-state-in-effect)
src/pages/ReportsCenterPage.tsx:69:18  react(purity)
src/pages/ReportsCenterPage.tsx:69:49  react(purity)
src/pages/SalaryGradeP2Page.tsx:43:22  react(set-state-in-effect)
src/pages/SettingsPage.tsx:106:20  react(purity)
src/pages/SettingsPage.tsx:185:10  react(set-state-in-effect)
src/pages/SettingsPage.tsx:64:7  react(set-state-in-effect)
src/pages/attendance/ShiftRotationDialog.tsx:134:5  react(set-state-in-effect)
src/pages/organization/DelegationSimulatorTab.tsx:120:14  react(purity)
src/pages/organization/DelegationSimulatorTab.tsx:121:21  react(purity)
src/pages/organization/PositionP2Modal.tsx:59:5  react(set-state-in-effect)
src/pages/organization/PositionsTab.tsx:110:20  react(purity)
src/pages/organization/PositionsTab.tsx:244:22  react(purity)
src/pages/salary-grade/usePieceworkData.ts:58:12  react(set-state-in-effect)
src/pages/salary-grade/useSalaryGradeData.ts:81:10  react(set-state-in-effect)
src/pages/system-settings/PayslipAccessTab.tsx:81:12  react(set-state-in-effect)
src/pages/system-settings/PermissionsTab.tsx:82:7  react(set-state-in-effect)
src/pages/system-settings/useAccountsManager.ts:67:12  react(set-state-in-effect)
```

## Phụ lục C · Độ bao phủ theo thư mục backend

Tỷ lệ phần trăm theo thứ tự câu lệnh, nhánh, hàm, dòng. Đã mở rộng roots vì jest.config.js mặc định chỉ đặt test và src/attendance làm gốc.

```text
 src                                      |       0 |        0 |       0 |       0
 src/attendance                           |    5.55 |        0 |       0 |    5.88
 src/attendance/constants                 |       0 |        0 |       0 |       0
 src/attendance/controllers               |       0 |        0 |       0 |       0
 src/attendance/drivers                   |       0 |        0 |       0 |       0
 src/attendance/dto                       |       0 |        0 |       0 |       0
 src/attendance/repositories              |   23.31 |    18.81 |   14.28 |   23.41
 src/attendance/services                  |    5.42 |     3.97 |     8.9 |    5.37
 src/attendance/utils                     |      65 |    28.57 |      80 |      65
 src/auth                                 |       0 |        0 |       0 |       0
 src/auth/decorators                      |       0 |      100 |       0 |       0
 src/auth/dto                             |       0 |      100 |     100 |       0
 src/auth/guards                          |       0 |        0 |       0 |       0
 src/common/filters                       |       0 |        0 |       0 |       0
 src/common/interceptors                  |       0 |        0 |       0 |       0
 src/config                               |       0 |        0 |       0 |       0
 src/constants                            |       0 |        0 |       0 |       0
 src/database                             |       0 |        0 |       0 |       0
 src/database/mysql                       |   41.17 |       20 |       0 |   33.33
 src/database/prisma                      |       0 |        0 |       0 |       0
 src/hr-lifecycle                         |       0 |        0 |       0 |       0
 src/hrm                                  |       0 |      100 |     100 |       0
 src/hrm/controllers                      |       0 |        0 |       0 |       0
 src/hrm/dto                              |       0 |      100 |       0 |       0
 src/hrm/services                         |       0 |        0 |       0 |       0
 src/mcp                                  |       0 |        0 |       0 |       0
 src/meal                                 |       0 |      100 |     100 |       0
 src/meal/controllers                     |       0 |        0 |       0 |       0
 src/meal/services                        |       0 |        0 |       0 |       0
 src/modules/audit                        |       0 |        0 |       0 |       0
 src/modules/auth                         |       0 |        0 |       0 |       0
 src/modules/comments                     |       0 |        0 |       0 |       0
 src/modules/common-data                  |       0 |        0 |       0 |       0
 src/modules/departments                  |       0 |        0 |       0 |       0
 src/modules/equipment-integration        |       0 |        0 |       0 |       0
 src/modules/files                        |       0 |        0 |       0 |       0
 src/modules/health                       |       0 |        0 |       0 |       0
 src/modules/notifications                |       0 |        0 |       0 |       0
 src/modules/rbac                         |       0 |        0 |       0 |       0
 src/modules/reports                      |       0 |        0 |       0 |       0
 src/modules/reports/strategies           |       0 |        0 |       0 |       0
 src/modules/requests                     |       0 |        0 |       0 |       0
 src/modules/requests/dto                 |       0 |      100 |       0 |       0
 src/modules/requests/strategies          |       0 |        0 |       0 |       0
 src/modules/sync                         |       0 |        0 |       0 |       0
 src/modules/users                        |       0 |        0 |       0 |       0
 src/modules/workflows                    |       0 |        0 |       0 |       0
 src/org-structure                        |   11.86 |     4.47 |     9.4 |   11.96
 src/payroll                              |       0 |      100 |     100 |       0
 src/payroll/controllers                  |       0 |        0 |       0 |       0
 src/payroll/data                         |       0 |      100 |     100 |       0
 src/payroll/dto                          |       0 |      100 |       0 |       0
 src/payroll/services                     |       0 |        0 |       0 |       0
 src/payroll/utils                        |       0 |        0 |       0 |       0
 src/request                              |       0 |      100 |     100 |       0
 src/request/controllers                  |       0 |        0 |       0 |       0
 src/request/dto                          |       0 |      100 |     100 |       0
 src/request/services                     |       0 |        0 |       0 |       0
 src/service                              |       0 |        0 |       0 |       0
 src/service/sendmailService              |       0 |        0 |       0 |       0
 src/settings                             |       0 |      100 |     100 |       0
 src/settings/controllers                 |       0 |        0 |       0 |       0
 src/settings/dto                         |       0 |      100 |       0 |       0
 src/settings/services                    |       0 |        0 |       0 |       0
 src/types                                |       0 |        0 |       0 |       0
 src/utils                                |       0 |        0 |       0 |       0
```
