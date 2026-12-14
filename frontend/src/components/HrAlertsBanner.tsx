import { useEffect, useState } from 'react';
import { AlertTriangle, Briefcase, ClipboardCheck, FileCheck2, Network } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from './ui/badge';
import { Card, CardContent } from './ui/card';
import { hrLifecycleApi, type HrDashboardAlerts } from '../services/hrLifecycleApi';

export default function HrAlertsBanner() {
  const [alerts, setAlerts] = useState<HrDashboardAlerts | null>(null);

  useEffect(() => {
    let active = true;
    hrLifecycleApi
      .getAlerts()
      .then((res) => {
        if (active) setAlerts(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!alerts) return null;

  const { counts } = alerts;

  return (
    <Card className="mb-4 border-primary/20 bg-gradient-to-r from-primary/5 via-card to-card">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-semibold text-foreground">HRMS VIP:</span>
          <Link
            to="/tuyen-dung"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 hover:border-primary/40"
          >
            <Briefcase className="size-3.5 text-indigo-600" />
            <span>Tuyển dụng mở:</span>
            <Badge variant="secondary" className="h-5 px-1.5 text-[11px]">
              {counts.openRecruitmentRequests}
            </Badge>
            <span className="text-muted-foreground">({counts.activeCandidates} CV)</span>
          </Link>
          <Link
            to="/tuyen-dung"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
              counts.expiringProbations > 0
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-border bg-card'
            }`}
          >
            {counts.expiringProbations > 0 ? (
              <AlertTriangle className="size-3.5 text-amber-600" />
            ) : (
              <ClipboardCheck className="size-3.5 text-emerald-600" />
            )}
            <span>Thử việc sắp đến hạn:</span>
            <strong>{counts.expiringProbations}</strong>
          </Link>
          <Link
            to="/nhan-vien"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
              counts.expiringContracts > 0
                ? 'border-red-300 bg-red-50 text-red-900'
                : 'border-border bg-card'
            }`}
          >
            <FileCheck2 className="size-3.5 text-sky-600" />
            <span>HĐ sắp hết hạn (30 ngày):</span>
            <strong>{counts.expiringContracts}</strong>
          </Link>
        </div>

        <Link
          to="/co-cau-to-chuc"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <Network className="size-3.5" />
          Sơ đồ Tổ chức & Kiêm nhiệm →
        </Link>
      </CardContent>
    </Card>
  );
}
