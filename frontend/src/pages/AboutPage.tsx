import { Info } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import PageHeader from '../components/PageHeader';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface CoreFeature {
  title: string;
  description: string;
}

const CORE_FEATURES: CoreFeature[] = [
  {
    title: 'Đồng bộ trực tiếp máy chấm công:',
    description: 'Kết nối TCP/IP trực tiếp với máy Ronald Jack 9300 Pro Wifi qua giao thức Timmy/ZKTeco.',
  },
  {
    title: 'Tự động nhận diện thời gian thực:',
    description: 'Nhân viên vừa quẹt thẻ trên máy là dữ liệu xuất hiện ngay trên hệ thống.',
  },
  {
    title: 'Liên thông App Request:',
    description: 'Đơn xin nghỉ phép, làm thêm OT, bù chấm công, công tác sau khi duyệt bên App Request được tự động tính vào bảng công.',
  },
  {
    title: 'Đồng bộ nhân sự HRM:',
    description: 'Cập nhật liên tục danh sách nhân viên mới, phòng ban từ hệ thống quản lý nhân sự.',
  },
  {
    title: 'Phân quyền 5 vai trò:',
    description: 'Tách biệt giao diện và dữ liệu theo Nhân viên, Trưởng phòng, HR, Ban giám đốc và Admin.',
  },
  {
    title: 'Xuất báo cáo chuẩn Excel:',
    description: 'Hỗ trợ xuất bảng ký hiệu công và bảng tổng số giờ làm việc theo tháng chuẩn xác cho kế toán.',
  },
];

export default function AboutPage() {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title="Giới thiệu hệ thống"
        subtitle="Hệ thống Chấm công Trực tiếp & Đồng bộ Dữ liệu Nội bộ - DK Pharma"
      />

      <Card className="max-w-[800px] gap-5 leading-relaxed">
        <CardHeader className="flex flex-row items-center gap-4 border-b border-border">
          <BrandLogo />
          <div className="flex flex-col gap-0.5">
            <CardTitle>
              <h2 className="text-xl font-bold tracking-tight">
                HỆ THỐNG CHẤM CÔNG NỘI BỘ DK PHARMA
              </h2>
            </CardTitle>
            <CardDescription>Phiên bản 1.0 (Web &amp; Mobile PWA)</CardDescription>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h3 className="text-base font-semibold text-foreground">Tính năng cốt lõi:</h3>
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-foreground">
              {CORE_FEATURES.map((feature) => (
                <li key={feature.title}>
                  <strong>{feature.title}</strong> {feature.description}
                </li>
              ))}
            </ul>
          </div>

          <Alert className="border-info/30 border-l-4 border-l-info bg-info-soft text-foreground">
            <Info className="text-info" aria-hidden="true" />
            <AlertTitle className="line-clamp-none font-semibold text-foreground">
              Hỗ trợ kỹ thuật:
            </AlertTitle>
            <AlertDescription className="text-foreground/90">
              Nếu có thắc mắc hoặc cần hỗ trợ về thiết bị máy chấm công / tài khoản, vui lòng liên hệ bộ phận IT / Kỹ thuật nội bộ.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}
