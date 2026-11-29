import React from 'react';
import { Users, CheckCircle2, XCircle, Clock } from 'lucide-react';

export default function StatCards({ currentTab, dailyData, monthlyData }) {
  if ((currentTab === 'monthly' || currentTab === 'monthly-hours' || currentTab === 'monthly-ot') && monthlyData) {
    const summary = monthlyData.summary || {};
    const isHoursTab = currentTab === 'monthly-hours';

    return (
      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon-wrapper blue">
            <Users size={26} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Tổng Nhân Sự</span>
            <span className="stat-value">{summary.totalEmployees ?? '--'}</span>
            <span className="stat-hint">Toàn bộ nhân sự</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper green">
            <CheckCircle2 size={26} />
          </div>
          <div className="stat-content">
            <span className="stat-label">
              {isHoursTab ? 'Tổng Giờ Làm Tháng' : 'Tổng Ngày Công Tháng'}
            </span>
            <span className="stat-value text-green">
              {isHoursTab
                ? `${summary.totalCompanyWorkHours ?? '--'}h`
                : summary.totalCompanyWorkDays ?? '--'}
            </span>
            <span className="stat-hint">Tháng {monthlyData.month}</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper amber">
            <XCircle size={26} />
          </div>
          <div className="stat-content">
            <span className="stat-label">
              {isHoursTab ? 'Giờ TB / Nhân Sự' : 'Công Bình Quân'}
            </span>
            <span className="stat-value text-indigo">
              {isHoursTab
                ? `${summary.averageHoursPerEmployee ?? '--'}h`
                : `${summary.averageWorkDays ?? '--'} ngày`}
            </span>
            <span className="stat-hint">Bình quân mỗi nhân sự</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper blue">
            <Clock size={26} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Tổng Lần Quẹt Thẻ</span>
            <span className="stat-value text-indigo">{summary.totalCompanyPunches ?? '--'}</span>
            <span className="stat-hint">Ghi nhận trong tháng</span>
          </div>
        </div>
      </section>
    );
  }

  // Daily Stats
  const summary = dailyData?.summary || {};
  return (
    <section className="stats-grid">
      <div className="stat-card">
        <div className="stat-icon-wrapper blue">
          <Users size={26} />
        </div>
        <div className="stat-content">
          <span className="stat-label">Tổng Nhân Sự</span>
          <span className="stat-value">{summary.totalEmployees ?? '--'}</span>
          <span className="stat-hint">Toàn bộ nhân sự</span>
        </div>
      </div>

      <div className="stat-card">
        <div className="stat-icon-wrapper green">
          <CheckCircle2 size={26} />
        </div>
        <div className="stat-content">
          <span className="stat-label">Đã Chấm Hôm Nay</span>
          <span className="stat-value text-green">{summary.attendedCount ?? '--'}</span>
          <span className="stat-hint">Tỷ lệ: {summary.attendanceRate ?? 0}%</span>
        </div>
      </div>

      <div className="stat-card">
        <div className="stat-icon-wrapper red">
          <XCircle size={26} />
        </div>
        <div className="stat-content">
          <span className="stat-label">Chưa Chấm</span>
          <span className="stat-value text-red">{summary.absentCount ?? '--'}</span>
          <span className="stat-hint">Chưa ghi nhận quẹt</span>
        </div>
      </div>

      <div className="stat-card">
        <div className="stat-icon-wrapper amber">
          <Clock size={26} />
        </div>
        <div className="stat-content">
          <span className="stat-label">Tổng Lần Quẹt Thẻ</span>
          <span className="stat-value text-indigo">{summary.totalPunches ?? '--'}</span>
          <span className="stat-hint">Lượt ghi nhận trong ngày</span>
        </div>
      </div>
    </section>
  );
}
