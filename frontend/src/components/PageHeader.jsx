import React from 'react';

/** Tiêu đề trang theo phong cách app QLTB: tiêu đề lớn + mô tả nhỏ + vùng nút bên phải */
export default function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

