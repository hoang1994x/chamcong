import React, { useState, useEffect } from 'react';
import PageHeader from '../components/PageHeader';
import { apiGet, apiPost } from '../api';
import useToast from '../hooks/useToast';
import Toast from '../components/Toast';
import {
  Wallet,
  Download,
  Receipt,
  Search,
  Filter,
  DollarSign,
  TrendingUp,
  ShieldCheck,
  Building,
  UserCheck,
  Clock,
  Printer,
  Edit2,
  Check,
  X,
  Target,
  Sliders,
  Sparkles,
  Layers,
  Award,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatMoney, formatVND } from '../utils/format';
import { exportToExcel } from '../utils/export';

export default function PayrollPage() {
  const { toasts, showToast } = useToast();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [department, setDepartment] = useState('');
  const [departments, setDepartments] = useState([]);
  const [payrollData, setPayrollData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal Sửa Thưởng / Tạm ứng
  const [editingExtra, setEditingExtra] = useState(null);
  const [extraForm, setExtraForm] = useState({ thuong: 0, tamUng: 0, khauTru: 0, ghiChu: '' });

  // Modal Phiếu lương preview
  const [selectedPayslip, setSelectedPayslip] = useState(null);

  // Modal Thiết lập KPI Tháng (KPI Cá nhân & KPI Bộ phận)
  const [kpiModalOpen, setKpiModalOpen] = useState(false);
  const [deptKpiInputs, setDeptKpiInputs] = useState({});
  const [empKpiInputs, setEmpKpiInputs] = useState({});
  const [kpiSearchEmp, setKpiSearchEmp] = useState('');
  const [kpiSaving, setKpiSaving] = useState(false);

  const loadPayroll = async () => {
    try {
      setLoading(true);
      const url = `/api/v1/payroll/monthly?month=${month}${department ? `&department=${encodeURIComponent(department)}` : ''}`;
      const res = await apiGet(url);
      setPayrollData(res);
      if (res?.departments) setDepartments(res.departments);
    } catch (err) {
      showToast(`Lỗi tải bảng lương: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadKpis = async () => {
    try {
      const res = await apiGet(`/api/v1/payroll/monthly-kpi?month=${month}`);
      const deptMap = {};
      const empMap = {};
      (res || []).forEach((item) => {
        if (item.departmentName && item.deptKpiRate != null) {
          deptMap[item.departmentName] = Math.round(item.deptKpiRate * 100);
        }
        if (item.employeeCode && item.personalKpiRate != null) {
          empMap[item.employeeCode] = Math.round(item.personalKpiRate * 100);
        }
      });
      // Khởi tạo 100% cho các phòng ban chưa có
      departments.forEach((d) => {
        if (deptMap[d] === undefined) deptMap[d] = 100;
      });
      setDeptKpiInputs(deptMap);
      setEmpKpiInputs(empMap);
    } catch (err) {
      showToast(`Lỗi tải KPI tháng: ${err.message}`, 'error');
    }
  };

  const handleOpenKpiModal = async () => {
    await loadKpis();
    setKpiModalOpen(true);
  };

  const handleSaveKpis = async (e) => {
    e.preventDefault();
    try {
      setKpiSaving(true);
      const items = [];
      // Bộ phận
      Object.entries(deptKpiInputs).forEach(([deptName, pct]) => {
        items.push({
          departmentName: deptName,
          deptKpiRate: Number(pct) / 100,
        });
      });
      // Cá nhân
      Object.entries(empKpiInputs).forEach(([empCode, pct]) => {
        items.push({
          employeeCode: empCode,
          personalKpiRate: Number(pct) / 100,
        });
      });

      await apiPost('/api/v1/payroll/monthly-kpi/batch', {
        monthPeriod: month,
        items,
      });

      showToast(`Đã lưu KPI tháng ${month} thành công!`, 'success');
      setKpiModalOpen(false);
      loadPayroll();
    } catch (err) {
      showToast(`Lỗi lưu KPI: ${err.message}`, 'error');
    } finally {
      setKpiSaving(false);
    }
  };

  useEffect(() => {
    loadPayroll();
  }, [month, department]);

  const handleOpenEditExtra = (row) => {
    setEditingExtra(row);
    setExtraForm({
      thuong: row.thuong || 0,
      tamUng: row.tamUng || 0,
      khauTru: row.khauTru || 0,
      ghiChu: '',
    });
  };

  const handleSaveExtra = async (e) => {
    e.preventDefault();
    if (!editingExtra) return;
    try {
      await apiPost('/api/v1/payroll/extra', {
        monthPeriod: month,
        employeeCode: editingExtra.employeeCode,
        thuong: Number(extraForm.thuong),
        tamUng: Number(extraForm.tamUng),
        khauTru: Number(extraForm.khauTru),
        ghiChu: extraForm.ghiChu,
      });
      showToast(`Đã cập nhật thưởng/tạm ứng cho ${editingExtra.employeeName}`, 'success');
      setEditingExtra(null);
      loadPayroll();
    } catch (err) {
      showToast(`Lỗi lưu: ${err.message}`, 'error');
    }
  };

  const filteredRecords = (payrollData?.records || []).filter((r) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      r.employeeName?.toLowerCase().includes(q) ||
      r.employeeCode?.toLowerCase().includes(q) ||
      r.departmentName?.toLowerCase().includes(q)
    );
  });

  const handleExportCSV = () => {
    if (!payrollData?.records?.length) {
      showToast('Không có dữ liệu để xuất', 'warning');
      return;
    }
    const headers = [
      'STT',
      'Mã NV',
      'Họ và tên',
      'Phòng ban',
      'Vai trò',
      'Lương ngạch (P1)',
      'Tỷ lệ %P2',
      'KPI cá nhân (%)',
      'KPI bộ phận (%)',
      'Công hưởng lương',
      'Lương hành chính (HC)',
      'Bậc tay nghề',
      'Hệ số bậc',
      'Đơn giá khoán (đ/h)',
      'Giờ HC (set)',
      'Giờ khoán SP',
      'Lương khoán SP (SP)',
      'PC chịu thuế',
      'PC không thuế',
      'Giờ OT',
      'Tiền OT',
      'Giờ Làm thêm CN',
      'Tiền Làm thêm CN',
      'Giờ Làm thêm Lễ',
      'Tiền Làm thêm Lễ',
      'Thưởng',
      'Tổng Gross',
      'Lương đóng BH',
      'BHXH (8%)',
      'BHYT (1.5%)',
      'BHTN (1%)',
      'Tổng BH NLĐ',
      'Giảm trừ gia cảnh',
      'Thu nhập tính thuế',
      'Thuế TNCN',
      'Tạm ứng',
      'Khấu trừ khác',
      'THỰC LĨNH',
      'Chi phí Doanh nghiệp',
    ];
    const rows = filteredRecords.map((r, i) => [
      i + 1,
      r.employeeCode,
      r.employeeName,
      r.departmentName,
      r.positionName || (r.isWorker ? 'Công nhân' : 'Nhân viên'),
      r.salaryP1 || r.luongCB,
      r.p2Percent,
      Math.round(r.kpiCN * 100),
      Math.round(r.kpiBP * 100),
      r.congHuongLuong,
      r.luongHC,
      r.isWorker ? (r.skillGradeName || r.skillGradeCode) : '—',
      r.isWorker ? r.skillMultiplier : '—',
      r.isWorker ? r.pieceworkRate : 0,
      r.isWorker ? (r.gioHCSet || 0) : 0,
      r.isWorker ? (r.gioSP ?? r.tongGio) : 0,
      r.luongSP,
      r.pcChiuThue,
      r.pcKhongThue,
      r.gioOT,
      r.tienOT,
      r.gioCN || 0,
      r.tienCN || 0,
      r.gioLe || 0,
      r.tienLe || 0,
      r.thuong,
      r.gross,
      r.luongBH,
      r.bhxhNLD,
      r.bhytNLD,
      r.bhtnNLD,
      r.tongBhNLD,
      r.giamTruGiaCanh,
      r.tnTinhThue,
      r.thueTNCN,
      r.tamUng,
      r.khauTru,
      r.thucLinh,
      r.chiPhiDN,
    ]);
    exportToExcel(`Bang_Luong_DKPharma_${month}`, headers, rows, `Bang_Luong_${month}`);
    showToast('Đã xuất file Excel (.xlsx) thành công', 'success');
  };

  const totals = payrollData?.totals || {};

  return (
    <div className="workspace-page">
      <PageHeader
        title="Bảng thanh toán tiền lương"
        subtitle={`Kỳ lương tháng ${month} · Tích hợp Lương Hành Chính (HC) + Lương Khoán Sản Phẩm (SP) & Thuế TNCN 2026`}
      />

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <div className="panel" style={{ padding: '16px', borderLeft: '4px solid #059669' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.85rem' }}>
            <span>TỔNG THỰC LĨNH</span>
            <Wallet size={18} style={{ color: '#059669' }} />
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#059669', margin: '6px 0 2px' }}>
            {formatMoney(totals.totalThucLinh)} <small style={{ fontSize: '0.85rem' }}>đ</small>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
            {totals.totalEmployees || 0} người hưởng lương ({totals.totalWorkers || 0} công nhân)
          </div>
        </div>

        <div className="panel" style={{ padding: '16px', borderLeft: '4px solid #2563eb' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.85rem' }}>
            <span>TỔNG GROSS (THU NHẬP)</span>
            <TrendingUp size={18} style={{ color: '#2563eb' }} />
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#2563eb', margin: '6px 0 2px' }}>
            {formatMoney(totals.totalGross)} <small style={{ fontSize: '0.85rem' }}>đ</small>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
            Bình quân: {formatMoney(totals.totalEmployees ? totals.totalGross / totals.totalEmployees : 0)} đ/người
          </div>
        </div>

        <div className="panel" style={{ padding: '16px', borderLeft: '4px solid #0284c7' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.85rem' }}>
            <span>🏭 LƯƠNG KHOÁN SP</span>
            <Award size={18} style={{ color: '#0284c7' }} />
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0284c7', margin: '6px 0 2px' }}>
            {formatMoney(totals.totalLuongSP)} <small style={{ fontSize: '0.85rem' }}>đ</small>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
            Áp dụng cho {totals.totalWorkers || 0} công nhân theo giờ công
          </div>
        </div>

        <div className="panel" style={{ padding: '16px', borderLeft: '4px solid #7c3aed' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.85rem' }}>
            <span>📌 LƯƠNG HÀNH CHÍNH (HC)</span>
            <Layers size={18} style={{ color: '#7c3aed' }} />
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#7c3aed', margin: '6px 0 2px' }}>
            {formatMoney(totals.totalLuongHC)} <small style={{ fontSize: '0.85rem' }}>đ</small>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
            Theo Ngạch P1 × %P2 × KPI cá nhân & BP
          </div>
        </div>

        <div className="panel" style={{ padding: '16px', borderLeft: '4px solid #ea580c' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.85rem' }}>
            <span>CHI PHÍ DOANH NGHIỆP</span>
            <Building size={18} style={{ color: '#ea580c' }} />
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#ea580c', margin: '6px 0 2px' }}>
            {formatMoney(totals.totalChiPhiDN)} <small style={{ fontSize: '0.85rem' }}>đ</small>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
            BH trích nộp: {formatMoney(totals.totalBhDN || 0)} đ
          </div>
        </div>
      </div>

      {/* Bộ lọc thanh công cụ */}
      <div className="toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#64748b' }}>Kỳ lương:</span>
            <input
              type="month"
              className="form-control"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#64748b' }}>Phòng ban:</span>
            <select
              className="form-control"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            >
              <option value="">Tất cả phòng ban</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94a3b8' }} />
            <input
              type="text"
              className="form-control"
              style={{ paddingLeft: '32px', width: '220px' }}
              placeholder="Tìm theo tên, mã NV..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            className="btn btn-primary btn-sm"
            onClick={handleOpenKpiModal}
            style={{ background: '#059669', borderColor: '#059669', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Target size={14} /> Nhập KPI Tháng
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={handleExportCSV}
          >
            <Download size={14} /> Xuất Excel
          </button>
          <Link to="/tinh-gross-net" className="btn btn-secondary btn-sm">
            Gross ⇄ Net
          </Link>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => window.print()}
          >
            <Printer size={14} /> In
          </button>
        </div>
      </div>

      {/* Bảng lương chi tiết */}
      <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-responsive-box">
          <table className="mini-table" style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                <th style={{ width: '40px', textAlign: 'center', position: 'sticky', left: 0, background: '#f8fafc', zIndex: 3 }}>STT</th>
                <th style={{ width: '75px', position: 'sticky', left: '40px', background: '#f8fafc', zIndex: 3 }}>Mã NV</th>
                <th style={{ width: '150px', position: 'sticky', left: '115px', background: '#f8fafc', zIndex: 3, boxShadow: '2px 0 4px rgba(0,0,0,0.04)' }}>Họ và tên</th>
                <th>Phòng ban</th>
                <th style={{ textAlign: 'center' }}>Vai trò</th>
                <th style={{ textAlign: 'right' }}>Ngạch (P1)</th>
                <th style={{ textAlign: 'center' }}>%P2</th>
                <th style={{ textAlign: 'center' }}>Công</th>
                <th style={{ textAlign: 'right', background: '#f0fdf4', color: '#166534', fontWeight: 700 }}>Lương HC</th>
                <th style={{ textAlign: 'right', background: '#f0f9ff', color: '#0369a1', fontWeight: 700 }}>Khoán SP</th>
                <th style={{ textAlign: 'center' }}>Giờ OT</th>
                <th style={{ textAlign: 'right' }}>Tiền OT</th>
                <th style={{ textAlign: 'center', background: '#fff7ed', color: '#c2410c' }}>Làm thêm CN</th>
                <th style={{ textAlign: 'center', background: '#fef2f2', color: '#dc2626' }}>Làm thêm Lễ</th>
                <th style={{ textAlign: 'right', background: '#fef3c7' }}>Thưởng</th>
                <th style={{ textAlign: 'right', fontWeight: 800, color: '#2563eb' }}>Tổng Gross</th>
                <th style={{ textAlign: 'right' }}>Lương BH</th>
                <th style={{ textAlign: 'right', color: '#7c3aed' }}>
                  BH NLĐ ({payrollData?.settings ? (Number(payrollData.settings.bhxhNLD ?? 8) + Number(payrollData.settings.bhytNLD ?? 1.5) + Number(payrollData.settings.bhtnNLD ?? 1)) : 10.5}%)
                </th>
                <th style={{ textAlign: 'right' }}>Thuế TNCN</th>
                <th style={{ textAlign: 'right', background: '#fee2e2' }}>Tạm ứng</th>
                <th style={{ textAlign: 'right', background: '#fee2e2' }}>Khấu trừ</th>
                <th style={{ textAlign: 'right', fontWeight: 800, color: '#059669', fontSize: '0.9rem', background: '#ecfdf5' }}>THỰC LĨNH</th>
                <th style={{ textAlign: 'right' }}>Chi phí DN</th>
                <th style={{ textAlign: 'center' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="22" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                    Đang tính toán bảng lương theo kết quả chấm công...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan="22" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                    Không có bản ghi nào phù hợp
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r, idx) => (
                  <tr key={r.employeeCode} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ textAlign: 'center', position: 'sticky', left: 0, background: '#fff', zIndex: 2 }}>{idx + 1}</td>
                    <td style={{ position: 'sticky', left: '40px', background: '#fff', zIndex: 2 }}><strong>{r.employeeCode}</strong></td>
                    <td style={{ position: 'sticky', left: '115px', background: '#fff', zIndex: 2, fontWeight: 600, boxShadow: '2px 0 4px rgba(0,0,0,0.04)' }}>
                      {r.employeeName}
                    </td>
                    <td>{r.departmentName}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span style={{
                        padding: '2px 8px',
                        borderRadius: '6px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        background: r.isWorker ? '#dcfce7' : '#f1f5f9',
                        color: r.isWorker ? '#15803d' : '#475569',
                        border: r.isWorker ? '1px solid #86efac' : '1px solid #e2e8f0',
                      }}>
                        {r.positionName || (r.isWorker ? 'Công nhân' : 'Nhân viên')}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>{formatMoney(r.salaryP1 || r.luongCB)}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span style={{ fontWeight: 700, color: (r.p2Percent ?? 0) >= 100 ? '#059669' : '#64748b' }}>
                        {r.p2Percent ?? 0}%
                      </span>
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>
                      <span className="badge-count" style={{ background: '#ecfdf5', color: '#059669' }}>
                        {r.congHuongLuong}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', background: '#f0fdf4', fontWeight: 700, color: '#166534' }}>
                      <span title={`HC = (${r.congHuongLuong}/26) × ${formatMoney(r.salaryP1)} × ${r.p2Percent}% × KPI cá nhân (${Math.round(r.kpiCN * 100)}%) × KPI BP (${Math.round(r.kpiBP * 100)}%)`}>
                        {formatMoney(r.luongHC)}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', background: '#f0f9ff', fontWeight: 700, color: r.isWorker ? '#0284c7' : '#94a3b8' }}>
                      {r.isWorker ? (
                        <span title={`SP = Đơn giá: ${formatVND(r.pieceworkRate)}/h × Bậc thợ (${r.skillGradeName}): x${r.skillMultiplier} × ${r.tongGio} giờ làm`}>
                          {formatMoney(r.luongSP)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td style={{ textAlign: 'center' }}>{r.gioOT > 0 ? `${r.gioOT}h` : '-'}</td>
                    <td style={{ textAlign: 'right' }}>{formatMoney(r.tienOT)}</td>
                    <td style={{ textAlign: 'right', background: '#fff7ed', color: '#c2410c' }}>
                      {r.gioCN > 0 ? (
                        <div>
                          <div style={{ fontWeight: 700 }}>{formatMoney(r.tienCN || 0)}</div>
                          <div style={{ fontSize: '0.7rem' }}>({r.gioCN}h)</div>
                        </div>
                      ) : '-'}
                    </td>
                    <td style={{ textAlign: 'right', background: '#fef2f2', color: '#dc2626' }}>
                      {r.gioLe > 0 ? (
                        <div>
                          <div style={{ fontWeight: 700 }}>{formatMoney(r.tienLe || 0)}</div>
                          <div style={{ fontSize: '0.7rem' }}>({r.gioLe}h)</div>
                        </div>
                      ) : '-'}
                    </td>
                    <td style={{ textAlign: 'right', background: '#fffbeb', fontWeight: 600 }}>{formatMoney(r.thuong)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: '#2563eb' }}>{formatMoney(r.gross)}</td>
                    <td style={{ textAlign: 'right' }}>{formatMoney(r.luongBH)}</td>
                    <td style={{ textAlign: 'right', color: '#7c3aed' }}>
                      {r.noBH ? (
                        <span className="badge-status status-absent" style={{ fontSize: '0.7rem' }}>Không đóng</span>
                      ) : (
                        formatMoney(r.tongBhNLD)
                      )}
                    </td>
                    <td style={{ textAlign: 'right', color: r.thueTNCN > 0 ? '#ea580c' : '#94a3b8' }}>
                      {formatMoney(r.thueTNCN)}
                    </td>
                    <td style={{ textAlign: 'right', background: '#fef2f2' }}>{formatMoney(r.tamUng)}</td>
                    <td style={{ textAlign: 'right', background: '#fef2f2' }}>{formatMoney(r.khauTru)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: '#059669', fontSize: '0.9rem', background: '#ecfdf5' }}>
                      {formatMoney(r.thucLinh)} đ
                    </td>
                    <td style={{ textAlign: 'right', color: '#64748b' }}>{formatMoney(r.chiPhiDN)}</td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '3px 6px' }}
                          title="Nhập thưởng & Tạm ứng"
                          onClick={() => handleOpenEditExtra(r)}
                        >
                          <Edit2 size={13} style={{ color: '#2563eb' }} />
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '3px 6px' }}
                          title="Xem Phiếu Lương"
                          onClick={() => setSelectedPayslip(r)}
                        >
                          <Receipt size={13} style={{ color: '#059669' }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredRecords.length > 0 && (
              <tfoot>
                <tr style={{ background: '#f8fafc', fontWeight: 800, borderTop: '2px solid #cbd5e1' }}>
                  <td colSpan="5" style={{ textAlign: 'center', position: 'sticky', left: 0, background: '#f8fafc', zIndex: 3 }}>
                    TỔNG CỘNG ({filteredRecords.length} người · {totals.totalWorkers || 0} công nhân)
                  </td>
                  <td style={{ textAlign: 'right' }}>-</td>
                  <td style={{ textAlign: 'center' }}>-</td>
                  <td style={{ textAlign: 'center' }}>-</td>
                  <td style={{ textAlign: 'right', background: '#f0fdf4', color: '#166534' }}>{formatMoney(totals.totalLuongHC)}</td>
                  <td style={{ textAlign: 'right', background: '#f0f9ff', color: '#0284c7' }}>{formatMoney(totals.totalLuongSP)}</td>
                  <td style={{ textAlign: 'center' }}>{totals.totalGioOT}h</td>
                  <td style={{ textAlign: 'right' }}>{formatMoney(totals.totalTienOT)}</td>
                  <td style={{ textAlign: 'right', background: '#fff7ed', color: '#c2410c' }}>-</td>
                  <td style={{ textAlign: 'right', background: '#fef2f2', color: '#dc2626' }}>-</td>
                  <td style={{ textAlign: 'right', background: '#fef3c7' }}>-</td>
                  <td style={{ textAlign: 'right', color: '#2563eb' }}>{formatMoney(totals.totalGross)}</td>
                  <td style={{ textAlign: 'right' }}>-</td>
                  <td style={{ textAlign: 'right', color: '#7c3aed' }}>{formatMoney(totals.totalBhNLD)}</td>
                  <td style={{ textAlign: 'right', color: '#ea580c' }}>{formatMoney(totals.totalThueTNCN)}</td>
                  <td style={{ textAlign: 'right', background: '#fee2e2' }}>{formatMoney(totals.totalTamUng)}</td>
                  <td style={{ textAlign: 'right', background: '#fee2e2' }}>{formatMoney(totals.totalKhauTru)}</td>
                  <td style={{ textAlign: 'right', color: '#059669', fontSize: '0.95rem', background: '#ecfdf5' }}>
                    {formatMoney(totals.totalThucLinh)} đ
                  </td>
                  <td style={{ textAlign: 'right' }}>{formatMoney(totals.totalChiPhiDN)}</td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Modal Cập nhật Thưởng / Tạm ứng */}
      {editingExtra && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '420px' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '1rem' }}>Thưởng / Tạm ứng tháng {month}</strong>
              <button className="icon-btn" onClick={() => setEditingExtra(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveExtra} style={{ padding: '20px' }}>
              <div style={{ marginBottom: '12px' }}>
                <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Nhân viên:</span>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>{editingExtra.employeeName} ({editingExtra.employeeCode})</div>
              </div>

              <div className="form-group" style={{ marginBottom: '12px' }}>
                <label className="form-label">Tiền thưởng tháng (đ)</label>
                <input
                  type="number"
                  step="50000"
                  className="form-control"
                  value={extraForm.thuong}
                  onChange={(e) => setExtraForm({ ...extraForm, thuong: e.target.value })}
                />
              </div>

              <div className="form-group" style={{ marginBottom: '12px' }}>
                <label className="form-label">Tạm ứng trong tháng (đ)</label>
                <input
                  type="number"
                  step="50000"
                  className="form-control"
                  value={extraForm.tamUng}
                  onChange={(e) => setExtraForm({ ...extraForm, tamUng: e.target.value })}
                />
              </div>

              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label className="form-label">Khấu trừ khác (đ)</label>
                <input
                  type="number"
                  step="50000"
                  className="form-control"
                  value={extraForm.khauTru}
                  onChange={(e) => setExtraForm({ ...extraForm, khauTru: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingExtra(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary">
                  <Check size={16} /> Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Thiết Lập KPI Tháng (KPI Cá Nhân & KPI Bộ Phận) */}
      {kpiModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '680px', width: '95%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Target size={18} color="#059669" />
                <strong style={{ fontSize: '1.05rem', color: '#0f172a' }}>
                  Thiết Lập KPI Tháng {month} (Cá Nhân & Bộ Phận)
                </strong>
              </div>
              <button className="icon-btn" onClick={() => setKpiModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveKpis} style={{ padding: '20px' }}>
              <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px', fontSize: '0.8rem', color: '#475569' }}>
                💡 <b>Nguyên tắc tính lương HC:</b> <code>HC = (Công/26) × Ngạch × %P2 × KPI Cá nhân × KPI Bộ phận</code>. Mức mặc định là <b>100%</b>.
              </div>

              {/* Phần 1: KPI Bộ Phận */}
              <div style={{ marginBottom: '20px' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '0.92rem', fontWeight: 800, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Building size={15} color="#2563eb" />
                  1. Tỷ Lệ KPI Theo Phòng Ban / Phân Xưởng (%)
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px' }}>
                  {departments.map((d) => (
                    <div key={d} style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#0f172a', marginBottom: '4px' }}>{d}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <input
                          type="number"
                          className="form-control"
                          style={{ width: '80px', padding: '3px 6px', fontSize: '0.82rem', textAlign: 'right', fontWeight: 700 }}
                          value={deptKpiInputs[d] ?? 100}
                          onChange={(e) => setDeptKpiInputs({ ...deptKpiInputs, [d]: Number(e.target.value) })}
                          min={0}
                          max={200}
                        />
                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Phần 2: KPI Cá Nhân */}
              <div style={{ marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Users size={15} color="#059669" />
                    2. Tỷ Lệ KPI Riêng Theo Cá Nhân (%)
                  </h4>
                  <input
                    type="text"
                    className="form-control"
                    style={{ width: '190px', padding: '3px 8px', fontSize: '0.78rem' }}
                    placeholder="Tìm tên, mã NV..."
                    value={kpiSearchEmp}
                    onChange={(e) => setKpiSearchEmp(e.target.value)}
                  />
                </div>

                <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <table className="mini-table" style={{ width: '100%', fontSize: '0.8rem' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc' }}>
                        <th style={{ padding: '6px 10px', textAlign: 'left' }}>Nhân viên</th>
                        <th style={{ padding: '6px 10px', textAlign: 'left' }}>Phòng ban</th>
                        <th style={{ padding: '6px 10px', textAlign: 'right', width: '130px' }}>KPI Cá nhân (%)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(payrollData?.records || [])
                        .filter((r) => {
                          if (!kpiSearchEmp) return true;
                          const q = kpiSearchEmp.toLowerCase();
                          return r.employeeName?.toLowerCase().includes(q) || r.employeeCode?.toLowerCase().includes(q);
                        })
                        .slice(0, 30)
                        .map((r) => (
                          <tr key={r.employeeCode} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '6px 10px' }}>
                              <strong>{r.employeeCode}</strong> - {r.employeeName}
                            </td>
                            <td style={{ padding: '6px 10px', color: '#64748b' }}>{r.departmentName}</td>
                            <td style={{ padding: '6px 10px', textAlign: 'right' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <input
                                  type="number"
                                  className="form-control"
                                  style={{ width: '70px', padding: '2px 6px', fontSize: '0.78rem', textAlign: 'right', fontWeight: 700 }}
                                  value={empKpiInputs[r.employeeCode] ?? Math.round(r.kpiCN * 100)}
                                  onChange={(e) => setEmpKpiInputs({ ...empKpiInputs, [r.employeeCode]: Number(e.target.value) })}
                                  min={0}
                                  max={200}
                                />
                                <span>%</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', paddingTop: '10px', borderTop: '1px solid #e2e8f0' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setKpiModalOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={kpiSaving} style={{ background: '#059669', borderColor: '#059669' }}>
                  <Check size={16} /> {kpiSaving ? 'Đang lưu...' : 'Lưu KPI & Tính Lại Lương'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Xem Phiếu Lương Chi Tiết Chuẩn A4 */}
      {selectedPayslip && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '680px', width: '95%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '1.05rem', color: '#059669' }}>PHIẾU LƯƠNG NHÂN VIÊN - THÁNG {month}</strong>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button className="btn btn-secondary btn-sm" onClick={() => window.print()}>
                  <Printer size={14} /> In phiếu
                </button>
                <button className="icon-btn" onClick={() => setSelectedPayslip(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div style={{ padding: '24px' }}>
              {/* Header phiếu lương */}
              <div style={{ textAlign: 'center', marginBottom: '18px' }}>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#059669', letterSpacing: '1px' }}>
                  CÔNG TY CỔ PHẦN DƯỢC KHOA (DK PHARMA)
                </div>
                <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                  Lô III-1.3, đường D3, KCN Quế Võ 2, Đào Viên, Quế Võ, Bắc Ninh
                </div>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', marginTop: '10px' }}>
                  PHIẾU THANH TOÁN TIỀN LƯƠNG
                </div>
                <div style={{ fontSize: '0.85rem', color: '#059669', fontStyle: 'italic' }}>
                  Kỳ lương: Tháng {month.slice(5)}/{month.slice(0, 4)}
                </div>
              </div>

              {/* Thông tin nhân viên */}
              <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.85rem' }}>
                <div>Họ và tên: <strong>{selectedPayslip.employeeName}</strong></div>
                <div>Mã nhân viên: <strong>{selectedPayslip.employeeCode}</strong></div>
                <div>Phòng ban: <strong>{selectedPayslip.departmentName}</strong></div>
                <div>Đối tượng: <strong>{selectedPayslip.isWorker ? 'Công nhân sản xuất' : 'Nhân viên văn phòng'}</strong></div>
                <div>Số người phụ thuộc: <strong>{selectedPayslip.soNPT}</strong></div>
                <div>Số tài khoản: <strong>{selectedPayslip.stk || 'Tiền mặt'}</strong></div>
                <div>Ngân hàng: <strong>{selectedPayslip.nganHang || '-'}</strong></div>
                <div>Bậc thợ / Hệ số: <strong>{selectedPayslip.isWorker ? `${selectedPayslip.skillGradeName || 'Bậc 1/7'} (x${selectedPayslip.skillMultiplier})` : '—'}</strong></div>
              </div>

              {/* Tóm tắt công */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px', marginBottom: '16px', textAlign: 'center' }}>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '6px', padding: '6px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Công chuẩn</span>
                  <div style={{ fontWeight: 800, fontSize: '1rem' }}>26</div>
                </div>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '6px', padding: '6px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Đi làm</span>
                  <div style={{ fontWeight: 800, fontSize: '1rem', color: '#059669' }}>{selectedPayslip.congThucTe}</div>
                </div>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '6px', padding: '6px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Phép</span>
                  <div style={{ fontWeight: 800, fontSize: '1rem' }}>{selectedPayslip.congNghiPhep}</div>
                </div>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '6px', padding: '6px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Làm thêm</span>
                  <div style={{ fontWeight: 800, fontSize: '1rem', color: '#2563eb' }}>{selectedPayslip.gioOT}h</div>
                </div>
                <div style={{ border: '1px solid #059669', background: '#ecfdf5', borderRadius: '6px', padding: '6px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 600 }}>Công hưởng</span>
                  <div style={{ fontWeight: 800, fontSize: '1rem', color: '#059669' }}>{selectedPayslip.congHuongLuong}</div>
                </div>
              </div>

              {/* Bảng chi tiết tiền */}
              <table className="mini-table" style={{ fontSize: '0.85rem', marginBottom: '16px' }}>
                <thead>
                  <tr style={{ background: '#f1f5f9' }}>
                    <th>Khoản mục</th>
                    <th style={{ textAlign: 'right' }}>Số tiền (VNĐ)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ background: '#f8fafc', fontWeight: 700 }}><td colSpan="2">A. THU NHẬP (GROSS)</td></tr>
                  <tr>
                    <td>
                      <div><strong>1. Lương Hành Chính (HC)</strong></div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                        = ({selectedPayslip.congHuongLuong}/26) × Ngạch: {formatMoney(selectedPayslip.salaryP1)} đ × P2: {selectedPayslip.p2Percent}% × KPI CN: {Math.round(selectedPayslip.kpiCN * 100)}% × KPI BP: {Math.round(selectedPayslip.kpiBP * 100)}%
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: '#166534' }}>
                      {formatMoney(selectedPayslip.luongHC)}
                    </td>
                  </tr>

                  <tr>
                    <td>
                      <div><strong>2. Lương Khoán Sản Phẩm (SP)</strong></div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                        {selectedPayslip.isWorker ? (
                          `= Đơn giá: ${formatVND(selectedPayslip.pieceworkRate)}/h × Bậc (${selectedPayslip.skillGradeName}): x${selectedPayslip.skillMultiplier} × Tổng giờ: ${selectedPayslip.tongGio}h`
                        ) : (
                          'Khối văn phòng / gián tiếp không áp dụng lương khoán SP'
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: selectedPayslip.isWorker ? '#0284c7' : '#94a3b8' }}>
                      {selectedPayslip.isWorker ? formatMoney(selectedPayslip.luongSP) : '0'}
                    </td>
                  </tr>

                  <tr>
                    <td>
                      <div><strong>3. Tiền làm thêm giờ (OT)</strong></div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                        {selectedPayslip.isWorker ? (
                          `= ${selectedPayslip.gioOT}h tăng ca × 50% × ${formatVND(selectedPayslip.pieceworkRate)}/h (Mặc định khoán)`
                        ) : (
                          `= ${selectedPayslip.gioOT}h tăng ca × 150% × Lương giờ hành chính`
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>
                      {formatMoney(selectedPayslip.tienOT)}
                    </td>
                  </tr>

                  <tr><td>4. Phụ cấp chịu thuế (trách nhiệm, xăng xe)</td><td style={{ textAlign: 'right' }}>{formatMoney(selectedPayslip.pcChiuThue)}</td></tr>
                  <tr><td>5. Phụ cấp không chịu thuế (ăn trưa)</td><td style={{ textAlign: 'right' }}>{formatMoney(selectedPayslip.pcKhongThue)}</td></tr>
                  <tr><td>6. Thưởng</td><td style={{ textAlign: 'right' }}>{formatMoney(selectedPayslip.thuong)}</td></tr>
                  <tr style={{ fontWeight: 800, color: '#2563eb', borderTop: '1px solid #cbd5e1', fontSize: '0.92rem' }}>
                    <td>TỔNG THU NHẬP (GROSS) (A)</td><td style={{ textAlign: 'right' }}>{formatMoney(selectedPayslip.gross)} đ</td>
                  </tr>

                  <tr style={{ background: '#f8fafc', fontWeight: 700 }}><td colSpan="2">B. CÁC KHOẢN TRÍCH TRỪ</td></tr>
                  <tr><td>1. Bảo hiểm xã hội (8%) [Lương BH: {formatMoney(selectedPayslip.luongBH)}]</td><td style={{ textAlign: 'right' }}>{formatMoney(selectedPayslip.bhxhNLD)}</td></tr>
                  <tr><td>2. Bảo hiểm y tế (1.5%)</td><td style={{ textAlign: 'right' }}>{formatMoney(selectedPayslip.bhytNLD)}</td></tr>
                  <tr><td>3. Bảo hiểm thất nghiệp (1%)</td><td style={{ textAlign: 'right' }}>{formatMoney(selectedPayslip.bhtnNLD)}</td></tr>
                  <tr><td>4. Thuế thu nhập cá nhân (Biểu thuế 2026)</td><td style={{ textAlign: 'right' }}>{formatMoney(selectedPayslip.thueTNCN)}</td></tr>
                  <tr><td>5. Tạm ứng trong tháng</td><td style={{ textAlign: 'right' }}>{formatMoney(selectedPayslip.tamUng)}</td></tr>
                  <tr><td>6. Khấu trừ khác</td><td style={{ textAlign: 'right' }}>{formatMoney(selectedPayslip.khauTru)}</td></tr>
                  <tr style={{ fontWeight: 700, color: '#dc2626', borderTop: '1px solid #cbd5e1' }}>
                    <td>TỔNG KHẤU TRỪ (B)</td>
                    <td style={{ textAlign: 'right' }}>
                      {formatMoney(selectedPayslip.tongBhNLD + selectedPayslip.thueTNCN + selectedPayslip.tamUng + selectedPayslip.khauTru)} đ
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Thực lĩnh Banner */}
              <div style={{ background: 'linear-gradient(135deg, #059669 0%, #047857 100%)', color: '#fff', padding: '14px 20px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>THỰC LĨNH CHUYỂN KHOẢN (A - B)</div>
                  <small style={{ fontStyle: 'italic', opacity: 0.9 }}>Đã đối soát đầy đủ Lương HC, Lương Khoán SP, OT và Bảo hiểm</small>
                </div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>
                  {formatMoney(selectedPayslip.thucLinh)} đ
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <Toast toasts={toasts} />
    </div>
  );
}
