import { AlertTriangle, Check, Sliders } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export function PieceworkFormulaBanner() {
  return (
    <Card className="gap-3 border-emerald-200 bg-gradient-to-br from-emerald-50 to-cyan-50 py-4.5 shadow-xs">
      <CardContent className="px-5">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-success text-white">
            <Sliders className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="m-0 text-[1.05rem] font-extrabold text-emerald-900">
              Quy Chế Tính Lương Kết Hợp: Hành Chính + Khoán Sản Phẩm + Tăng Ca
            </h3>
            <p className="m-0 text-xs text-emerald-700">
              Áp dụng theo đúng nguyên tắc phân bổ đối tượng công nhân sản xuất vs khối văn
              phòng/gián tiếp
            </p>
          </div>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-3.5">
          <div className="rounded-lg border border-emerald-200 bg-card p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Badge className="rounded bg-info-soft px-2 py-0 text-xs font-bold text-sky-700">
                1
              </Badge>
              Lương Hành Chính (HC)
            </div>
            <div className="rounded-md bg-muted p-2 font-mono text-xs leading-relaxed text-muted-foreground">
              HC = (Công thực tế + Phép) / 26 × Ngạch P1 × %P2 × KPI Cá nhân × KPI Bộ phận
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-xs text-success">
              <Check className="size-3.5 shrink-0" aria-hidden="true" />
              Tính theo thực tế ngày công, trừ nghỉ không lương bình thường.
            </div>
          </div>

          <div className="rounded-lg border border-emerald-200 bg-card p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Badge className="rounded bg-success-soft px-2 py-0 text-xs font-bold text-emerald-700">
                2
              </Badge>
              Lương Khoán Sản Phẩm (SP)
            </div>
            <div className="rounded-md bg-muted p-2 font-mono text-xs leading-relaxed text-muted-foreground">
              SP = Đơn giá bộ phận × Hệ số bậc tay nghề × Tổng giờ làm
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-xs text-orange-600">
              <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>
                <strong>Chỉ áp dụng đối tượng công nhân sản xuất</strong> (Văn phòng SP = 0).
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-200 bg-card p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Badge className="rounded bg-warning-soft px-2 py-0 text-xs font-bold text-warning">
                3
              </Badge>
              Phụ Trội Tăng Ca (OT)
            </div>
            <div className="rounded-md bg-muted p-2 font-mono text-xs leading-relaxed text-muted-foreground">
              OT CN = Giờ tăng ca × 50% × Đơn giá bộ phận (Khoán theo giờ)
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-xs text-info">
              <Check className="size-3.5 shrink-0" aria-hidden="true" />
              Khối văn phòng tính OT theo tỷ lệ lương ngạch / giờ bình thường.
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
