import React from 'react';
import { Search, Download } from 'lucide-react';

export default function Toolbar({
  currentTab,
  selectedDate,
  onDateChange,
  onTodayClick,
  selectedMonth,
  onMonthChange,
  onThisMonthClick,
  departments,
  selectedDept,
  onDeptChange,
  searchQuery,
  onSearchChange,
  onExportExcel,
  lockDept = false,
}) {
  return (
    <div className="toolbar">
      <div className="toolbar-left">
        {(currentTab === 'daily' || currentTab === 'raw-logs') && (
          <div className="filter-group">
            <label className="filter-label" htmlFor="input-date">Chọn ngày:</label>
            <input
              type="date"
              id="input-date"
              className="form-control"
              value={selectedDate}
              onChange={(e) => onDateChange(e.target.value)}
            />
            <button className="btn btn-secondary btn-sm" onClick={onTodayClick}>
              Hôm Nay
            </button>
          </div>
        )}

        {(currentTab === 'monthly' || currentTab === 'monthly-hours' || currentTab === 'monthly-ot') && (
          <div className="filter-group">
            <label className="filter-label" htmlFor="input-month">Chọn tháng:</label>
            <input
              type="month"
              id="input-month"
              className="form-control"
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
            />
            <button className="btn btn-secondary btn-sm" onClick={onThisMonthClick}>
              Tháng Này
            </button>
          </div>
        )}

        <div className="filter-group">
          <label className="filter-label" htmlFor="select-dept">Phòng ban:</label>
          <select
            id="select-dept"
            className="form-control"
            value={selectedDept}
            onChange={(e) => onDeptChange(e.target.value)}
            disabled={lockDept}
          >
            {!lockDept && <option value="">-- Tất cả phòng ban --</option>}
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            className="form-control"
            placeholder="Tìm tên nhân viên, mã NV..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>

      {onExportExcel && (
        <div className="toolbar-right">
          <button className="btn btn-success" onClick={onExportExcel}>
            <Download size={18} />
            <span>Xuất Báo Cáo Excel</span>
          </button>
        </div>
      )}
    </div>
  );
}
