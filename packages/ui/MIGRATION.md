# Hướng dẫn chuyển UI sang shadcn/ui + TypeScript (DK Pharma)

Áp dụng cho CẢ 2 FE (`frontend/` Chấm công, `frontend-request/` DK Request).
Giữ **tông hiện tại** (indigo `#4f46e5`, nền slate nhạt). Token ở `packages/ui/theme.css`.

## Nguồn chuẩn & đồng bộ
- Component shadcn dùng chung: `packages/ui/src/components/ui/*.tsx` (nguồn chuẩn).
- Sau khi sửa/thêm: `node scripts/sync-ui.mjs` để copy sang mỗi FE (`src/components/ui`).
- Thêm component shadcn mới: `cd frontend; npx shadcn@latest add <tên> -y`, rồi copy file vào `packages/ui/src/components/ui` và chạy sync.
- Import: `@/components/ui/button`, `@/lib/utils` (hàm `cn`).

## Quy tắc chung
1. **Không đổi logic nghiệp vụ, API, route, dữ liệu, chữ tiếng Việt, ký hiệu chấm công** (`1`, `0.5`, `HN`, `Ro`, `Ô`, `CN`, `NL`…). Chỉ đổi lớp hiển thị + sang TypeScript.
2. Đổi đuôi `.jsx→.tsx`, `.js→.ts` (dùng `git mv`). Import **không kèm đuôi** (`'./pages/LoginPage'`). `strict: true`, `noImplicitAny: false` → được phép `any` ở chỗ dữ liệu API phức tạp, nhưng khai báo `interface Props` cho component và type rõ cho state/hàm quan trọng.
3. **Bỏ inline `style={{}}`** và class CSS legacy → dùng Tailwind + token (`bg-card`, `text-muted-foreground`, `border-border`, `text-primary`, `bg-success-soft text-success`, `bg-warning-soft text-warning`, `bg-info-soft text-info`, `bg-weekend-soft text-weekend`, `bg-danger-soft text-destructive`). Chỉ giữ `style` cho giá trị **động tính toán lúc chạy** (width %, màu theo dữ liệu).
4. Không sửa `src/index.css` (sẽ dọn sau). Nếu bắt buộc còn dùng class legacy (ví dụ `matrix-day-cell`, `has-ot`, `has-att-error`, ô ma trận công), ghi vào báo cáo.
5. Icon: chỉ `lucide-react`.
6. Có `aria-label` cho nút chỉ có icon; giữ focus ring mặc định của shadcn; bảng rộng bọc `overflow-x-auto`.

## Ánh xạ class legacy → shadcn
| Legacy | Thay bằng |
|---|---|
| `btn btn-primary` / `btn-secondary` / `btn-sm` / `btn-icon` / danger | `<Button>` `variant` default / outline|secondary / `size="sm"` / `size="icon"` / destructive |
| `form-control` (input) | `<Input>`; textarea → `<Textarea>`; checkbox/radio/switch → `Checkbox`/`RadioGroup`/`Switch` |
| `form-control` (select) | Form thường: `<Select>` (Radix, **không dùng value rỗng ""** → dùng sentinel như `"__all__"` rồi map lại). Ô dày đặc/ma trận/lưới lặp nhiều: `<NativeSelect>` |
| `form-group` + `form-label` | `div.grid.gap-1.5` + `<Label>` |
| `panel`, `card`, `card-header`, `panel-title` | `<Card>`, `<CardHeader>`, `<CardTitle>`, `<CardContent>` |
| `modal-backdrop`/`modal-card`/`modal-header`… | `<Dialog>` (state điều khiển `open`/`onOpenChange`), có `DialogHeader/Title/Description/Footer` |
| `mini-table`, `data-table`, `table-responsive` | `<Table>`… trong `div.overflow-x-auto`; cột sticky dùng `sticky left-0 bg-card z-10` |
| `badge`, `status-badge`, `legend-tag`, `tag-*` | `<Badge>` + class màu token |
| `nav-tabs`/`tab-btn` | `<Tabs>`, `<TabsList>`, `<TabsTrigger>` (dùng `value`/`onValueChange` với state hiện có) |
| `panel-empty`, loading, skeleton | `<Skeleton>` / khối `text-muted-foreground` |
| Toast tự viết | `useToast()` (đã bọc sonner, API không đổi) |
| Menu thao tác `…` | `<DropdownMenu>` |
| Tooltip bằng `title=` | giữ `title` cho ngắn gọn hoặc `<Tooltip>` khi có nội dung giàu |

## Bảng dữ liệu lớn
- Dùng `<Table>` thường; chỉ dùng `@tanstack/react-table` khi cần sort/lọc/phân trang cột phức tạp.
- Ô ma trận công (ngày × nhân viên) giữ hiệu năng: không dùng Radix cho từng ô.

## Kiểm tra trước khi báo xong
- `cd frontend && npx tsc --noEmit -p .` không lỗi **ở file bạn sửa** (lỗi ở file người khác đang chuyển song song thì bỏ qua).
- Không còn `style={{` ngoài giá trị động; không còn class legacy ở trên trong file bạn sửa.
- Không `git commit` (người điều phối commit).
