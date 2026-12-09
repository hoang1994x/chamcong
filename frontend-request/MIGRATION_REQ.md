# Hướng dẫn chuyển FE DK Request (`frontend-request/`) sang shadcn/ui + Tailwind v4

Áp dụng cho toàn bộ `frontend-request/src`.
Giữ **tông hiện tại** (indigo `#4f46e5`, nền slate nhạt). Token ở `packages/ui/theme.css`.

## Nguồn UI đã cài sẵn
- Component shadcn: `@/components/ui/*` (`button, input, textarea, select, native-select, label, checkbox, radio-group, switch, badge, card, dialog, sheet, tabs, table, tooltip, popover, command, dropdown-menu, separator, skeleton, alert, avatar, scroll-area, calendar, form, sonner, accordion, pagination, progress`).
- `SearchableSelect`: `@/component/SharedComponent/SearchableSelect` (thay cho MUI `Autocomplete`).
- `DateTimeInput`: `@/component/SharedComponent/DateTimeInput` (giữ nguyên props `name, value, onChange, error, helperText, minDateTime, maxDateTime, disabled, size`).
- Helper `cn`: `@/lib/utils`.
- Icon: **CHỈ dùng `lucide-react`**, bỏ toàn bộ `@mui/icons-material`.
- Toast/Snackbar: dùng `toast` từ `sonner` (`toast.success(...)`, `toast.error(...)`, `toast.info(...)`).

## Quy tắc chuyển đổi bắt buộc
1. **KHÔNG dùng bất kỳ import `@mui/*`, `@emotion/*`, `material-ui-popup-state` nào nữa**.
2. **KHÔNG đổi logic nghiệp vụ, Redux actions/selectors, API calls, route, tên trường `requestFormData`, hay chữ tiếng Việt.**
3. **Ánh xạ MUI -> shadcn/Tailwind**:
   - `Box`, `Stack`, `Grid`, `Paper` -> thẻ `div` với Tailwind (`flex`, `flex-col`, `grid grid-cols-1 md:grid-cols-2 gap-4`, `bg-card border rounded-xl p-4 shadow-sm` hoặc `<Card>`).
   - `Typography` -> `h1..h4`, `p`, `span` với class `text-sm`, `text-base`, `font-semibold`, `text-muted-foreground`, v.v.
   - `Button`, `IconButton` -> `<Button>` (`variant="default|outline|secondary|ghost|destructive"`, `size="sm|default|icon"`). Nút chỉ có icon phải có `aria-label`.
   - `TextField` -> `<Input>` hoặc `<Textarea>` + `<Label>` + `<p className="text-xs text-destructive">` nếu có `helperText` lỗi.
   - `Select` + `MenuItem` + `FormControl` + `InputLabel` -> `<Select value={...} onValueChange={...}>` (không dùng value `""` trong `<SelectItem>`, dùng sentinel như `"__all__"`/`"__none__"` rồi map lại; hoặc `<NativeSelect>` cho lưới nhiều dòng).
   - `Autocomplete` -> `<SearchableSelect>` (hoặc Popover+Command tùy biến nếu multi-select).
   - `Dialog` / `DialogTitle` / `DialogContent` / `DialogActions` -> `<Dialog open={...} onOpenChange={...}>` + `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogFooter`.
   - `Drawer` -> `<Sheet>`.
   - `Tabs` / `Tab` -> `<Tabs value={...} onValueChange={...}>`.
   - `Table` / `TableHead` / `TableBody` / `TableRow` / `TableCell` -> `<Table>`, `<TableHeader>`, `<TableBody>`, `<TableRow>`, `<TableHead>`, `<TableCell>` bọc trong `div.overflow-x-auto`.
   - `DataGrid` (`@mui/x-data-grid` trong các form nhập bảng) -> `<Table>` + `<Input>` / `<NativeSelect>` / `<SearchableSelect>` cho phép sửa trực tiếp từng dòng hoặc nút Thêm/Sửa/Xóa dòng, giữ nguyên 100% cấu trúc dữ liệu `rows` gửi vào `setRequestFormData(...)`!
   - `Chip` -> `<Badge>` (`variant="default|secondary|destructive|outline"` hoặc token `bg-success-soft text-success`, `bg-warning-soft text-warning`, `bg-danger-soft text-destructive`, `bg-info-soft text-info`).
   - `Alert` -> `<Alert>` (`AlertTitle`, `AlertDescription`).
   - `Tooltip` -> `<Tooltip><TooltipTrigger asChild>...</TooltipTrigger><TooltipContent>...</TooltipContent></Tooltip>` (hoặc `title=` ngắn gọn).
   - `CircularProgress` -> `<Loader2 className="size-5 animate-spin text-primary" />` từ `lucide-react`.
   - `Avatar` -> `<Avatar><AvatarImage /><AvatarFallback /></Avatar>`.
   - `Menu` -> `<DropdownMenu>`.
4. **Lưu ý rem**: Đã bỏ `font-size: 62.5%` ở root -> dùng scale Tailwind chuẩn (`text-xs`, `text-sm`, `text-base`, `text-lg`, `p-4`, `gap-4`...).
5. **Kiểm tra**: sau khi sửa nhóm file được giao, kiểm tra không còn chữ `@mui` hay `@emotion` trong các file của bạn, và chạy `npx tsc --noEmit` trong `f:/Công Việc/cham cong/frontend-request` (chỉ kiểm tra lỗi thuộc các file của bạn).
6. Không `git commit`, không sửa `src/components/ui/*`, không chạy `npm install`, không chạy `vite build`.
