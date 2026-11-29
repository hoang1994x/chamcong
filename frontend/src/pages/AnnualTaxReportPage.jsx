import React, { useState, useEffect } from 'react';
import PageHeader from '../components/PageHeader';
import { apiGet } from '../api';
import useToast from '../hooks/useToast';
import Toast from '../components/Toast';
import {
  FileSpreadsheet,
  Printer,
  Calendar,
  Building2,
  Users,
  ShieldCheck,
  TrendingUp,
  Download,
  Search,
} from 'lucide-react';
import { formatMoney, formatVND } from '../utils/format';
import { exportToExcel } from '../utils/export';

export default function AnnualTaxReportPage() {
  const { toasts, showToast } = useToast();
  const [year, setYear] = useState('2026');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('monthly'); // 'monthly' | 'employee'
  const [searchQuery, setSearchQuery] = useState('');

  const loadReport = async () => {
    try {
      setLoading(true);
      const res = await apiGet(`/api/v1/payroll/annual-tax?year=${year}`);
      setReportData(res);
    } catch (err) {
      showToast(`Lỗi tải báo cáo: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [year]);

  const monthlySummaries = reportData?.monthlySummaries || [];
  const employeeRecords = (reportData?.employeeRecords || []).filter((r) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      r.employeeName?.toLowerCase().includes(q) ||
      r.employeeCode?.toLowerCase().includes(q) ||
      r.departmentName?.toLowerCase().includes(q)
    );
  });

  const yearTotals = monthlySummaries.reduce(
    (acc, m) => {
      acc.gross += m.totalGross;
      acc.tnct += m.totalTnChiuThue;
      acc.bhNLD += m.totalBhNLD;
      acc.bhDN += m.totalBhDN;
      acc.thue += m.totalThueTNCN;
      acc.thucLinh += m.totalThucLinh;
      return acc;
    },
    { gross: 0, tnct: 0, bhNLD: 0, bhDN: 0, thue: 0, thucLinh: 0 },
  );

  const handleExportCSV = () => {
    if (activeTab === 'monthly') {
      if (!monthlySummaries.length) {
        showToast('Không có dữ liệu 12 tháng để xuất', 'warning');
        return;
      }
      const headers = ['Tháng', 'Số NV', 'Tổng thu nhập (Gross)', 'Thu nhập chịu thuế', 'BH NLĐ (10.5%)', 'BH + KPCĐ DN (23.5%)', 'Thuế TNCN', 'Thực lĩnh'];
      const rows = monthlySummaries.map((m) => [
        m.monthName,
        m.employeeCount,
        m.totalGross,
        m.totalTnChiuThue,
        m.totalBhNLD,
        m.totalBhDN,
        m.totalThueTNCN,
        m.totalThucLinh,
      ]);
      exportToExcel(`Bao_Cao_Tong_Hop_12_Thang_${year}`, headers, rows, 'Tong_Hop_12_Thang');
      showToast('Đã xuất báo cáo Excel 12 tháng thành công', 'success');
    } else {
      if (!filteredEmployees.length) {
        showToast('Không có dữ liệu nhân viên để xuất', 'warning');
        return;
      }
      const headers = ['Mã NV', 'Họ và tên', 'Phòng ban', 'Mã số thuế', 'Số NPT', 'Số tháng làm việc', 'Tổng Gross năm', 'TN chịu thuế năm', 'BH NLĐ cả năm', 'Tổng giảm trừ gia cảnh', 'Tổng thuế TNCN đã nộp', 'Tổng thực lĩnh'];
      const rows = filteredEmployees.map((e) => [
        e.employeeCode,
        e.employeeName,
        e.departmentName,
        e.mst || '',
        e.soNPT || 0,
        e.monthsWorked,
        e.totalGross,
        e.totalTnChiuThue,
        e.totalBhNLD,
        e.totalGiamTru,
        e.totalThueTNCN,
        e.totalThucLinh,
      ]);
      exportToExcel(`Quyet_Toan_Thue_Nhan_Vien_${year}`, headers, rows, 'Quyet_Toan_Thue');
      showToast('Đã xuất báo cáo Excel quyết toán thuế thành công', 'success');
    }
  };

  return (
    <div className="workspace-page">
      <PageHeader
        title={`Báo cáo quyết toán thuế TNCN & Bảo hiểm năm ${year}`}
        subtitle="Tổng hợp trích nộp bảo hiểm bắt buộc theo 12 tháng & Quyết toán thuế thu nhập cá nhân theo từng người lao động"
      />

      {/* KPI năm */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '20px' }}>
        <div className="panel" style={{ padding: '16px', borderLeft: '4px solid #2563eb' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.85rem' }}>
            <span>TỔNG THU NHẬP NĂM</span>
            <TrendingUp size={18} style={{ color: '#2563eb' }} />
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#2563eb', margin: '8px 0 4px' }}>
            {formatMoney(yearTotals.gross)} <small style={{ fontSize: '0.9rem' }}>đ</small>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Thu nhập chịu thuế: {formatMoney(yearTotals.tnct)} đ
          </div>
        </div>

        <div className="panel" style={{ padding: '16px', borderLeft: '4px solid #7c3aed' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.85rem' }}>
            <span>BẢO HIỂM TRÍCH NỘP CẢ NĂM</span>
            <ShieldCheck size={18} style={{ color: '#7c3aed' }} />
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#7c3aed', margin: '8px 0 4px' }}>
            {formatMoney(yearTotals.bhNLD + yearTotals.bhDN)} <small style={{ fontSize: '0.9rem' }}>đ</small>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            NLĐ: {formatMoney(yearTotals.bhNLD)} đ · DN: {formatMoney(yearTotals.bhDN)} đ
          </div>
        </div>

        <div className="panel" style={{ padding: '16px', borderLeft: '4px solid #ea580c' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.85rem' }}>
            <span>THUẾ TNCN ĐÃ KHẤU TRỪ</span>
            <Building2 size={18} style={{ color: '#ea580c' }} />
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#ea580c', margin: '8px 0 4px' }}>
            {formatMoney(yearTotals.thue)} <small style={{ fontSize: '0.9rem' }}>đ</small>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Giảm trừ bản thân 15.5tr · NPT 6.2tr
          </div>
        </div>

        <div className="panel" style={{ padding: '16px', borderLeft: '4px solid #059669' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.85rem' }}>
            <span>TỔNG THỰC LĨNH CHI TRẢ</span>
            <FileSpreadsheet size={18} style={{ color: '#059669' }} />
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#059669', margin: '8px 0 4px' }}>
            {formatMoney(yearTotals.thucLinh)} <small style={{ fontSize: '0.9rem' }}>đ</small>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            {employeeRecords.length} cán bộ nhân viên
          </div>
        </div>
      </div>

      {/* Toolbar & Chuyển Tab */}
      <div className="toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#64748b' }}>Năm:</span>
            <select
              className="form-control"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            >
              <option value="2026">2026</option>
              <option value="2025">2025</option>
              <option value="2024">2024</option>
            </select>
          </div>

          <div style={{ display: 'flex', background: '#f1f5f9', padding: '3px', borderRadius: '8px', gap: '4px' }}>
            <button
              className={`btn btn-sm ${activeTab === 'monthly' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('monthly')}
            >
              Tổng hợp 12 Tháng
            </button>
            <button
              className={`btn btn-sm ${activeTab === 'employee' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('employee')}
            >
              Quyết toán theo Nhân viên ({employeeRecords.length})
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {activeTab === 'employee' && (
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94a3b8' }} />
              <input
                type="text"
                className="form-control"
                style={{ paddingLeft: '32px', width: '200px' }}
                placeholder="Tìm nhân viên..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          )}

          <button className="btn btn-secondary btn-sm" onClick={handleExportCSV}>
            <Download size={14} /> Xuất Excel
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> In báo cáo
          </button>
        </div>
      </div>

      {/* Tab 1: Tổng hợp 12 tháng trong năm */}
      {activeTab === 'monthly' && (
        <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive-box">
            <table className="mini-table" style={{ fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
              <thead>
                <tr style={{ background: '#f8fafc' }}>
                  <th style={{ width: '120px' }}>Tháng</th>
                  <th style={{ textAlign: 'center' }}>Số NV</th>
                  <th style={{ textAlign: 'right' }}>Tổng thu nhập (Gross)</th>
                  <th style={{ textAlign: 'right' }}>TN chịu thuế</th>
                  <th style={{ textAlign: 'right', color: '#7c3aed' }}>BH NLĐ (Trích đóng)</th>
                  <th style={{ textAlign: 'right', color: '#7c3aed' }}>BH + KPCĐ DN (23.5%)</th>
                  <th style={{ textAlign: 'right', color: '#ea580c' }}>Thuế TNCN</th>
                  <th style={{ textAlign: 'right', fontWeight: 800, color: '#059669', background: '#ecfdf5' }}>
                    Thực lĩnh chi trả
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                      Đang tổng hợp số liệu 12 tháng...
                    </td>
                  </tr>
                ) : monthlySummaries.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                      Chưa có dữ liệu tính lương trong năm {year}
                    </td>
                  </tr>
                ) : (
                  monthlySummaries.map((m) => (
                    <tr key={m.month}>
                      <td><strong>{m.monthName}</strong></td>
                      <td style={{ textAlign: 'center' }}>{m.employeeCount}</td>
                      <td style={{ textAlign: 'right' }}>{formatMoney(m.totalGross)}</td>
                      <td style={{ textAlign: 'right' }}>{formatMoney(m.totalTnChiuThue)}</td>
                      <td style={{ textAlign: 'right', color: '#7c3aed' }}>{formatMoney(m.totalBhNLD)}</td>
                      <td style={{ textAlign: 'right', color: '#7c3aed' }}>{formatMoney(m.totalBhDN)}</td>
                      <td style={{ textAlign: 'right', color: m.totalThueTNCN > 0 ? '#ea580c' : '#94a3b8' }}>
                        {formatMoney(m.totalThueTNCN)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#059669', background: '#ecfdf5' }}>
                        {formatMoney(m.totalThucLinh)} đ
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {monthlySummaries.length > 0 && (
                <tfoot>
                  <tr style={{ background: '#f8fafc', fontWeight: 800, borderTop: '2px solid #cbd5e1' }}>
                    <td>TỔNG CỘNG ({monthlySummaries.length} tháng)</td>
                    <td style={{ textAlign: 'center' }}>-</td>
                    <td style={{ textAlign: 'right' }}>{formatMoney(yearTotals.gross)}</td>
                    <td style={{ textAlign: 'right' }}>{formatMoney(yearTotals.tnct)}</td>
                    <td style={{ textAlign: 'right', color: '#7c3aed' }}>{formatMoney(yearTotals.bhNLD)}</td>
                    <td style={{ textAlign: 'right', color: '#7c3aed' }}>{formatMoney(yearTotals.bhDN)}</td>
                    <td style={{ textAlign: 'right', color: '#ea580c' }}>{formatMoney(yearTotals.thue)}</td>
                    <td style={{ textAlign: 'right', color: '#059669', fontSize: '0.95rem', background: '#ecfdf5' }}>
                      {formatMoney(yearTotals.thucLinh)} đ
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Quyết toán thuế theo từng nhân viên */}
      {activeTab === 'employee' && (
        <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive-box">
            <table className="mini-table" style={{ fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
              <thead>
                <tr style={{ background: '#f8fafc' }}>
                  <th style={{ width: '40px', textAlign: 'center' }}>STT</th>
                  <th style={{ width: '80px' }}>Mã NV</th>
                  <th>Họ và tên</th>
                  <th>Phòng ban</th>
                  <th style={{ textAlign: 'center' }}>Số tháng</th>
                  <th style={{ textAlign: 'center' }}>Số NPT</th>
                  <th style={{ textAlign: 'right' }}>Tổng thu nhập (Gross)</th>
                  <th style={{ textAlign: 'right' }}>TN chịu thuế</th>
                  <th style={{ textAlign: 'right', color: '#7c3aed' }}>BH bắt buộc</th>
                  <th style={{ textAlign: 'right' }}>Giảm trừ gia cảnh</th>
                  <th style={{ textAlign: 'right', fontWeight: 700, color: '#ea580c' }}>Thuế đã khấu trừ</th>
                  <th style={{ textAlign: 'right', fontWeight: 800, color: '#059669', background: '#ecfdf5' }}>
                    Tổng thực lĩnh
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="12" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                      Đang tính toán quyết toán...
                    </td>
                  </tr>
                ) : employeeRecords.length === 0 ? (
                  <tr>
                    <td colSpan="12" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                      Không có dữ liệu nhân viên
                    </td>
                  </tr>
                ) : (
                  employeeRecords.map((r, idx) => (
                    <tr key={r.employeeCode}>
                      <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td><strong>{r.employeeCode}</strong></td>
                      <td><strong>{r.employeeName}</strong></td>
                      <td>{r.departmentName}</td>
                      <td style={{ textAlign: 'center' }}>{r.monthsWorked} tháng</td>
                      <td style={{ textAlign: 'center' }}>{r.soNPT}</td>
                      <td style={{ textAlign: 'right' }}>{formatMoney(r.totalGross)}</td>
                      <td style={{ textAlign: 'right' }}>{formatMoney(r.totalTnChiuThue)}</td>
                      <td style={{ textAlign: 'right', color: '#7c3aed' }}>{formatMoney(r.totalBhNLD)}</td>
                      <td style={{ textAlign: 'right' }}>{formatMoney(r.totalGiamTru)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: r.totalThueTNCN > 0 ? '#ea580c' : '#94a3b8' }}>
                        {formatMoney(r.totalThueTNCN)} đ
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#059669', background: '#ecfdf5' }}>
                        {formatMoney(r.totalThucLinh)} đ
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Toast toasts={toasts} />
    </div>
  );
}
