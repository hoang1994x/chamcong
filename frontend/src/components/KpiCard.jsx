import React from 'react';

/** Thẻ thống kê theo phong cách app QLTB: viền trái màu, icon vuông bo góc bên phải */
export default function KpiCard({ label, value, hint, icon: Icon, tone = 'blue' }) {
  return (
    <div className={`kpi-card tone-${tone}`}>
      <div className="kpi-top">
        <div>
          <div className="kpi-label">{label}</div>
          <div className="kpi-value">{value}</div>
        </div>
        {Icon && (
          <div className="kpi-icon">
            <Icon size={20} />
          </div>
        )}
      </div>
      {hint && <div className="kpi-hint">{hint}</div>}
    </div>
  );
}

