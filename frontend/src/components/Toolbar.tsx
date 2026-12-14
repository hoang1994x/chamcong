import { Search, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const ALL_DEPTS_VALUE = '__all__';
const ALL_COMPANIES_VALUE = '__all_companies__';

export interface ToolbarCompanyOption {
  code: string;
  name: string;
}

export interface ToolbarProps {
  currentTab: string;
  selectedDate: string;
  onDateChange: (date: string) => void;
  onTodayClick: () => void;
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  onThisMonthClick: () => void;
  companies?: ToolbarCompanyOption[];
  selectedCompany?: string;
  onCompanyChange?: (companyCode: string) => void;
  departments: string[];
  selectedDept: string;
  onDeptChange: (dept: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onExportExcel?: () => void;
  lockDept?: boolean;
}

export default function Toolbar({
  currentTab,
  selectedDate,
  onDateChange,
  onTodayClick,
  selectedMonth,
  onMonthChange,
  onThisMonthClick,
  companies = [],
  selectedCompany = '',
  onCompanyChange,
  departments,
  selectedDept,
  onDeptChange,
  searchQuery,
  onSearchChange,
  onExportExcel,
  lockDept = false,
}: ToolbarProps) {
  const cleanDepts = departments.filter((d) => Boolean(d && d.trim() !== ''));
  const deptOptions =
    selectedDept && !cleanDepts.includes(selectedDept)
      ? [selectedDept, ...cleanDepts]
      : cleanDepts;
  const selectValue = selectedDept
    ? selectedDept
    : lockDept
      ? undefined
      : ALL_DEPTS_VALUE;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-border bg-card px-5 py-4 shadow-sm">
      <div className="flex flex-1 flex-wrap items-center gap-4">
        {(currentTab === 'daily' || currentTab === 'raw-logs') && (
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="input-date" className="whitespace-nowrap text-muted-foreground">
              Chọn ngày:
            </Label>
            <Input
              type="date"
              id="input-date"
              className="w-auto bg-muted/50"
              value={selectedDate}
              onChange={(e) => onDateChange(e.target.value)}
            />
            <Button type="button" variant="outline" size="sm" onClick={onTodayClick}>
              Hôm Nay
            </Button>
          </div>
        )}

        {(currentTab === 'monthly' ||
          currentTab === 'monthly-hours' ||
          currentTab === 'monthly-ot') && (
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="input-month" className="whitespace-nowrap text-muted-foreground">
              Chọn tháng:
            </Label>
            <Input
              type="month"
              id="input-month"
              className="w-auto bg-muted/50"
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
            />
            <Button type="button" variant="outline" size="sm" onClick={onThisMonthClick}>
              Tháng Này
            </Button>
          </div>
        )}

        {!lockDept && companies.length > 0 && onCompanyChange && (
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="select-company" className="whitespace-nowrap text-muted-foreground">
              Công ty:
            </Label>
            <Select
              value={selectedCompany || ALL_COMPANIES_VALUE}
              onValueChange={(val) =>
                onCompanyChange(val === ALL_COMPANIES_VALUE ? '' : val)
              }
            >
              <SelectTrigger id="select-company" className="min-w-[190px] bg-muted/50">
                <SelectValue placeholder="-- Tất cả công ty --" />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value={ALL_COMPANIES_VALUE}>-- Tất cả công ty --</SelectItem>
                {companies.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="select-dept" className="whitespace-nowrap text-muted-foreground">
            Phòng ban:
          </Label>
          <Select
            value={selectValue}
            onValueChange={(val) => onDeptChange(val === ALL_DEPTS_VALUE ? '' : val)}
            disabled={lockDept}
          >
            <SelectTrigger id="select-dept" className="min-w-[200px] bg-muted/50">
              <SelectValue placeholder="-- Tất cả phòng ban --" />
            </SelectTrigger>
            <SelectContent position="popper">
              {!lockDept && (
                <SelectItem value={ALL_DEPTS_VALUE}>-- Tất cả phòng ban --</SelectItem>
              )}
              {deptOptions.map((dept) => (
                <SelectItem key={dept} value={dept}>
                  {dept}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="relative min-w-[240px] flex-1 sm:min-w-[260px] sm:flex-initial">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="text"
            className="bg-muted/50 pl-9"
            placeholder="Tìm tên nhân viên, mã NV..."
            aria-label="Tìm tên nhân viên, mã NV"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>

      {onExportExcel && (
        <div className="flex items-center gap-3">
          <Button
            type="button"
            onClick={onExportExcel}
            className="bg-success text-white hover:bg-success/90"
          >
            <Download size={18} aria-hidden="true" />
            <span>Xuất Báo Cáo Excel</span>
          </Button>
        </div>
      )}
    </div>
  );
}
