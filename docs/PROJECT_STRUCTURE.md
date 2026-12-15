# Cấu trúc Thư mục Dự án DKPharma HRMS & Request

Thư mục dự án được phân tách rõ thành **4 nhóm chính**: Mã nguồn ứng dụng, Tài liệu, Tệp tham chiếu nghiệp vụ và Sao lưu dữ liệu.

---

## 1. Mã nguồn Ứng dụng Chính (Core Application)

| Thư mục / Tệp | Vai trò |
|---|---|
| `src/` | **Unified NestJS Backend** (Chấm công, Tính lương, Cơ cấu tổ chức VIP, Tuyển dụng & Thử việc, Đánh giá P2, RBAC, DK Request) |
| `frontend/` | **Frontend Chấm công & HRMS VIP** (React + TypeScript + Vite + shadcn/ui + Capacitor Mobile, port `3000`) |
| `frontend-request/` | **Frontend DK Request** (React + TypeScript + Vite + shadcn/ui, port `3002`) |
| `packages/ui/` | Bộ component UI dùng chung giữa 2 frontend (đồng bộ qua `scripts/sync-ui.mjs`) |
| `prisma/` | Schema & cấu hình Prisma (`schema.prisma`, `organization/`) |
| `template/` | **24 mẫu biểu Excel / Word** được Backend dùng trực tiếp để xuất báo cáo & phiếu đề nghị |
| `masterData/` | Dữ liệu gốc CSV dùng cho seed hệ thống (`src/database/seed.ts`) |
| `tools/` | Công cụ & driver máy chấm công (`patch-node-zklib-timeout.mjs`, `timmy-device.ps1`, `FP_CLOCK.ocx`, `TMPCCOMM.dll`, `export-mitaco-core-to-mysql.mjs`) |
| `mysql/` | Script khởi tạo & import dữ liệu MySQL cho Docker (`docker-compose.yml`) |
| `scripts/` | Script vận hành: `scripts/migrations/` (migration DB), `scripts/db/` (tiện ích DB lẻ), `scripts/sync-ui.mjs`, `scripts/unify-db-*.mjs` |
| `test/` | Unit tests (`test/unit/`) và E2E tests (`app.e2e-spec.ts`) |

---

## 2. Tài liệu Dự án (`docs/`)

| Tệp | Nội dung |
|---|---|
| `docs/PROJECT_STRUCTURE.md` | Bản đồ cấu trúc thư mục dự án (tệp này) |
| `docs/HUONG_DAN_SU_DUNG.md` | Hướng dẫn sử dụng hệ thống chấm công & tính lương |
| `docs/MOBILE_STORE_RELEASE_GUIDE.md` | Hướng dẫn ký số & phát hành ứng dụng Android / iOS |
| `README.md` | Tổng quan nhanh & lệnh chạy dự án (tại thư mục gốc) |

---

## 3. Tệp Tham chiếu Nghiệp vụ (`reference/`)

Chứa các tệp mẫu/prototype chỉ để đối chiếu nghiệp vụ — **không được đóng gói vào Docker image**:
- `reference/Cham_cong_va_Tinh_luong.html` — Prototype giao diện bảng công & tính lương tham chiếu
- `reference/Kí hiệu chấm công.xlsx` — Quy định ký hiệu chấm công của công ty
- `reference/attendance-2026-10-26.xlsx` — File mẫu báo cáo chấm công đối chiếu

---

## 4. Sao lưu Dữ liệu (`backups/`)

- `backups/db/` — Nơi lưu các bản dump SQL sao lưu cục bộ (`backup_dkdatabase_*.sql`, `backup_mitacosql_*.sql`, `att_backup_*.sql`).
- Các tệp `.sql` trong `backups/db/` được bỏ qua trong `.gitignore` và `.dockerignore` để không đẩy dữ liệu nặng lên Git/Docker nhưng luôn được giữ an toàn trên máy.

---

## 5. Thư mục Runtime & Build (Tự sinh, đã ignore trong Git)

- `dist/` — Kết quả biên dịch Backend TypeScript
- `public/` — Kết quả build Frontend Chấm công được Backend phục vụ tĩnh
- `uploads/` — Tệp đính kèm, CV ứng viên & ảnh chấm công
- `data/generated/` — Prisma Client sinh tự động cho schema `organization`
