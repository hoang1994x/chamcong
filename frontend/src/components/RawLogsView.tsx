import { Check, Smartphone } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface RawLogItem {
  id?: string | number;
  uniqueKey?: string;
  machineUserId?: string | number;
  employeeCode?: string;
  employeeName?: string;
  departmentName?: string;
  recordedAt?: string;
  timestamp?: string;
  recordedAtRaw?: string;
  deviceName?: string;
  [key: string]: any;
}

export interface RawLogsViewProps {
  logs: RawLogItem[];
  isLoading?: boolean;
}

function formatDateTime(dtStr?: string): string {
  if (!dtStr) return '--';
  const clean = String(dtStr).replace('T', ' ');
  const [datePart, timePart] = clean.split(' ');
  if (datePart && timePart) {
    const [y, m, d] = datePart.split('-');
    const time = timePart.slice(0, 8);
    return `${time} (${d}/${m}/${y})`;
  }
  return dtStr;
}

export default function RawLogsView({ logs, isLoading = false }: RawLogsViewProps) {
  return (
    <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card py-0 shadow-sm">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-[18px]">
        <div className="flex items-center gap-3">
          <CardTitle className="text-[1.1rem] font-bold text-foreground">
            Nhật Ký Quẹt Thẻ Chi Tiết
          </CardTitle>
          <Badge variant="secondary" className="bg-accent px-2.5 py-0.5 text-xs font-bold text-primary">
            {logs.length} lượt quẹt
          </Badge>
        </div>

        <div className="flex items-center gap-4 text-[0.82rem] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-success" aria-hidden="true" />
            Thiết bị: Ronald Jack 9300 Pro Wifi (Port 5005)
          </span>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <Table className="text-[0.88rem]">
          <TableHeader className="bg-muted">
            <TableRow className="hover:bg-muted">
              <TableHead className="h-auto w-[50px] px-4 py-3 text-center font-semibold text-muted-foreground">
                STT
              </TableHead>
              <TableHead className="h-auto w-[110px] px-4 py-3 font-semibold text-muted-foreground">
                Mã Chấm Công
              </TableHead>
              <TableHead className="h-auto w-[100px] px-4 py-3 font-semibold text-muted-foreground">
                Mã NV
              </TableHead>
              <TableHead className="h-auto px-4 py-3 font-semibold text-muted-foreground">
                Họ và Tên
              </TableHead>
              <TableHead className="h-auto px-4 py-3 font-semibold text-muted-foreground">
                Phòng Ban
              </TableHead>
              <TableHead className="h-auto w-[220px] px-4 py-3 font-semibold text-muted-foreground">
                Thời Gian Quẹt Thẻ
              </TableHead>
              <TableHead className="h-auto w-[180px] px-4 py-3 font-semibold text-muted-foreground">
                Máy Chấm Công
              </TableHead>
              <TableHead className="h-auto w-[120px] px-4 py-3 text-center font-semibold text-muted-foreground">
                Trạng Thái
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                  <div className="mx-auto flex max-w-md flex-col items-center gap-2.5">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3.5 w-1/2" />
                    <span className="text-sm">Đang tải nhật ký quẹt thẻ mới nhất...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : logs.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                  Không tìm thấy lượt quẹt thẻ nào phù hợp với bộ lọc.
                </TableCell>
              </TableRow>
            ) : (
              logs.map((item, idx) => (
                <TableRow key={`${item.uniqueKey || item.id || idx}`}>
                  <TableCell className="px-4 py-3.5 text-center font-medium text-muted-foreground tabular-nums">
                    {idx + 1}
                  </TableCell>
                  <TableCell className="px-4 py-3.5">
                    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                      {item.machineUserId || item.employeeCode}
                    </code>
                  </TableCell>
                  <TableCell className="px-4 py-3.5 font-semibold text-foreground">
                    {item.employeeCode || '--'}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 font-semibold text-foreground">
                    {item.employeeName && item.employeeName.trim() !== ''
                      ? item.employeeName
                      : `Mã ${item.machineUserId || item.employeeCode}`}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 text-[0.85rem] text-muted-foreground">
                    {item.departmentName || 'Chưa phân bổ'}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 font-bold text-primary tabular-nums">
                    {formatDateTime(item.recordedAt || item.timestamp || item.recordedAtRaw)}
                  </TableCell>
                  <TableCell className="px-4 py-3.5">
                    {item.deviceName?.includes('App') ? (
                      <Badge
                        variant="secondary"
                        className="gap-1.5 bg-success-soft text-[0.78rem] font-bold text-success"
                      >
                        <Smartphone size={13} aria-hidden="true" />
                        <span>App Mobile GPS</span>
                      </Badge>
                    ) : (
                      <span className="text-[0.82rem] text-muted-foreground">
                        {item.deviceName || 'Ronald Jack 9300 Pro'}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3.5 text-center">
                    <Badge
                      variant="secondary"
                      className="gap-1.5 bg-success-soft font-semibold text-success"
                    >
                      <Check size={13} aria-hidden="true" />
                      <span>Hợp lệ</span>
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
