# MySQL migration for MITACOSQL

Mục tiêu của bộ file này là giữ nguyên mã nhân viên, mã chấm công và dữ liệu quẹt thẻ từ bản backup SQL Server của phần mềm chấm công, để bạn không phải map lại thủ công.

## File chính

- `mysql/schema-core.sql`: schema MySQL cho các bảng lõi của dữ liệu chấm công.
- `tools/export-mitaco-core-to-mysql.mjs`: script chuyển dữ liệu từ `script.sql` SQL Server sang file `INSERT` cho MySQL.
- `mysql/mitacosql-core-data.sql`: file dữ liệu MySQL sau khi chuyển đổi.
- `mysql/mitacosql-core-summary.json`: thống kê số dòng đã chuyển theo từng bảng.

## Các bảng được giữ nguyên tên

- `CONGTY`
- `KHUVUC`
- `PHONGBAN`
- `CHUCVU`
- `MAYCHAMCONG`
- `NHANVIEN`
- `CheckInOutTemp`
- `CheckInOut`

Ngoài ra có 2 view phục vụ HRM:

- `vw_nhanvien_hrm`
- `vw_chamcong_hrm`

## Cách import vào MySQL

1. Tạo schema:

```bash
mysql -u root -p < mysql/schema-core.sql
```

2. Import dữ liệu:

```bash
mysql -u root -p mitacosql < mysql/mitacosql-core-data.sql
```

## Nếu muốn chuyển lại từ file dump khác

```bash
node tools/export-mitaco-core-to-mysql.mjs ^
  --input "C:\\Users\\Admin\\Desktop\\Cuong\\chamcong\\script.sql" ^
  --output "mysql\\mitacosql-core-data.sql" ^
  --summary "mysql\\mitacosql-core-summary.json"
```

## Lưu ý

- Đây là bộ chuyển dữ liệu lõi cho HRM và API chấm công, không cố chuyển toàn bộ stored procedure SQL Server.
- `NHANVIEN.MaChamCong` và `CheckInOut.MaChamCong` được giữ nguyên từ bản backup.
- Ảnh nhân viên (`HinhAnh`, `Logo`) vẫn được giữ lại dưới dạng `LONGBLOB`.
