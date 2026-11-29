import React, { useState } from 'react';
import PageHeader from '../components/PageHeader';
import { apiPost } from '../api';
import useToast from '../hooks/useToast';
import Toast from '../components/Toast';
import { Calculator, ArrowRightLeft, DollarSign, ShieldAlert, Building2, User } from 'lucide-react';
import { formatMoney, formatVND } from '../utils/format';

export default function GrossNetCalculatorPage() {
  const { toasts, showToast } = useToast();
  const [amount, setAmount] = useState('30000000');
  const [type, setType] = useState('gross');
  const [luongBH, setLuongBH] = useState('');
  const [soNPT, setSoNPT] = useState('0');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleCalculate = async (e) => {
    if (e) e.preventDefault();
    try {
      setLoading(true);
      const res = await apiPost('/api/v1/payroll/calculate-gross-net', {
        amount: Number(amount) || 0,
        type,
        luongBH: luongBH ? Number(luongBH) : undefined,
        soNPT: Number(soNPT) || 0,
      });
      setResult(res);
    } catch (err) {
      showToast(`Lỗi tính toán: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Tính ngay lần đầu
  React.useEffect(() => {
    handleCalculate();
  }, [type]);

  return (
    <div className="workspace-page">
      <PageHeader
        title="Công cụ tính nhanh Lương Gross ⇄ Net (Quy định 2026)"
        subtitle="Áp dụng mức giảm trừ gia cảnh mới (Bản thân: 15.5 triệu · Người phụ thuộc: 6.2 triệu) & Biểu thuế lũy tiến từng phần"
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px' }}>
        {/* Form nhập liệu */}
        <div className="panel">
          <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calculator size={18} style={{ color: '#059669' }} /> Nhập thông số tính lương
          </div>

          <form onSubmit={handleCalculate}>
            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label className="form-label">Loại lương nhập vào</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  type="button"
                  className={`btn ${type === 'gross' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setType('gross')}
                >
                  Lương GROSS
                </button>
                <button
                  type="button"
                  className={`btn ${type === 'net' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setType('net')}
                >
                  Lương NET
                </button>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label className="form-label">
                Số tiền ({type === 'gross' ? 'Gross' : 'Net'}) (VNĐ)
              </label>
              <input
                type="number"
                step="500000"
                className="form-control"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <small style={{ color: '#64748b' }}>
                = {formatMoney(amount)} đồng
              </small>
            </div>

            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label className="form-label">Lương đóng bảo hiểm (VNĐ)</label>
              <input
                type="number"
                step="500000"
                className="form-control"
                placeholder="Để trống nếu đóng trên 100% lương Gross"
                value={luongBH}
                onChange={(e) => setLuongBH(e.target.value)}
              />
              <small style={{ color: '#64748b' }}>
                {luongBH ? `= ${formatMoney(luongBH)} đồng` : 'Mặc định bằng mức lương Gross'}
              </small>
            </div>

            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label className="form-label">Số người phụ thuộc (NPT)</label>
              <input
                type="number"
                min="0"
                max="10"
                className="form-control"
                value={soNPT}
                onChange={(e) => setSoNPT(e.target.value)}
              />
              <small style={{ color: '#64748b' }}>
                Giảm trừ: {formatMoney(Number(soNPT || 0) * 6200000)} đ/tháng
              </small>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '12px' }} disabled={loading}>
              <ArrowRightLeft size={16} /> {loading ? 'Đang quy đổi...' : `Quy đổi sang ${type === 'gross' ? 'NET' : 'GROSS'}`}
            </button>
          </form>
        </div>

        {/* Kết quả quy đổi chi tiết */}
        <div className="panel" style={{ background: '#fafbfc' }}>
          <div className="panel-title">Kết quả phân tích chi tiết</div>

          {result ? (
            <div>
              {/* Highlight 2 số lớn */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '18px' }}>
                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '16px', textAlign: 'center' }}>
                  <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>LƯƠNG GROSS</span>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#2563eb', marginTop: '4px' }}>
                    {formatMoney(result.gross)} đ
                  </div>
                </div>

                <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '10px', padding: '16px', textAlign: 'center' }}>
                  <span style={{ fontSize: '0.8rem', color: '#059669', fontWeight: 600 }}>LƯƠNG THỰC LĨNH (NET)</span>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#059669', marginTop: '4px' }}>
                    {formatMoney(result.net)} đ
                  </div>
                </div>
              </div>

              {/* Chi tiết khấu trừ người lao động */}
              <div className="detail-list" style={{ marginBottom: '16px' }}>
                <div>
                  <span>Bảo hiểm xã hội (8%)</span>
                  <strong>- {formatMoney(result.bhNLD?.bhxh)} đ</strong>
                </div>
                <div>
                  <span>Bảo hiểm y tế (1.5%)</span>
                  <strong>- {formatMoney(result.bhNLD?.bhyt)} đ</strong>
                </div>
                <div>
                  <span>Bảo hiểm thất nghiệp (1%)</span>
                  <strong>- {formatMoney(result.bhNLD?.bhtn)} đ</strong>
                </div>
                <div style={{ color: '#7c3aed' }}>
                  <strong>Tổng BH người lao động đóng (10.5%)</strong>
                  <strong>- {formatMoney(result.bhNLD?.total)} đ</strong>
                </div>
                <div>
                  <span>Giảm trừ gia cảnh bản thân</span>
                  <span>- 15.500.000 đ</span>
                </div>
                <div>
                  <span>Giảm trừ người phụ thuộc ({soNPT} NPT)</span>
                  <span>- {formatMoney(Number(soNPT || 0) * 6200000)} đ</span>
                </div>
                <div>
                  <span>Thu nhập tính thuế (sau giảm trừ)</span>
                  <strong>{formatMoney(result.tnTinhThue)} đ</strong>
                </div>
                <div style={{ color: '#ea580c' }}>
                  <strong>Thuế thu nhập cá nhân (TNCN)</strong>
                  <strong>- {formatMoney(result.thueTNCN)} đ</strong>
                </div>
              </div>

              {/* Chi phí doanh nghiệp phải bỏ ra */}
              <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '10px', padding: '14px 16px', marginTop: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong style={{ color: '#c2410c', fontSize: '0.9rem' }}>Tổng chi phí DN cho nhân sự này:</strong>
                    <div style={{ fontSize: '0.78rem', color: '#9a3412' }}>
                      Bao gồm Gross + 23.5% Bảo hiểm & Kinh phí công đoàn phần DN đóng ({formatMoney(result.bhDN?.total)} đ)
                    </div>
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#c2410c' }}>
                    {formatMoney(result.chiPhiDN)} đ
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="panel-empty">Nhập số tiền và nhấn Quy đổi để xem kết quả</div>
          )}
        </div>
      </div>

      <Toast toasts={toasts} />
    </div>
  );
}
