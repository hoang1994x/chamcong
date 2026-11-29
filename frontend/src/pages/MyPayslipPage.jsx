import React, { useState, useEffect } from 'react';
import PageHeader from '../components/PageHeader';
import { apiGet } from '../api';
import { useAuth } from '../context/AuthContext';
import useToast from '../hooks/useToast';
import Toast from '../components/Toast';
import { Receipt, Printer, Calendar, Wallet, TrendingUp, ShieldCheck, CheckCircle2, Lock, RefreshCw } from 'lucide-react';
import { formatMoney, formatVND } from '../utils/format';

export default function MyPayslipPage() {
  const { user } = useAuth();
  const { toasts, showToast } = useToast();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [payslipData, setPayslipData] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadPayslip = async () => {
    const code = user?.employeeCode || (user?.machineUserId ? String(user.machineUserId) : null);
    if (!code) return;
    try {
      setLoading(true);
      const res = await apiGet(`/api/v1/payroll/payslip/${code}?month=${month}`);
      setPayslipData(res);
    } catch (err) {
      setPayslipData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayslip();
  }, [user, month]);

  const record = payslipData?.record;

  return (
    <div className="workspace-page">
      <PageHeader
        title="Phiếu lương của tôi"
        subtitle="Tra cứu chi tiết thu nhập, tiền công thực tế, bảo hiểm và thuế TNCN theo tháng"
      />

      <div className="toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#64748b' }}>Chọn tháng:</span>
          <input
            type="month"
            className="form-control"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </div>

        {record && (
          <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> In phiếu lương A4
          </button>
        )}
      </div>

      {loading ? (
        <div className="panel" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
          Đang tải dữ liệu phiếu lương...
        </div>
      ) : payslipData?.locked ? (
        <div
          className="panel"
          style={{
            textAlign: 'center',
            padding: '48px 24px',
            maxWidth: '620px',
            margin: '0 auto',
            border: '1px solid #fed7aa',
            background: '#fff7ed',
          }}
        >
          <Lock size={44} style={{ color: '#ea580c', marginBottom: '14px' }} />
          <h3 style={{ fontSize: '1.15rem', margin: '0 0 8px', color: '#9a3412', fontWeight: 800 }}>
            Phiếu lương tháng {month} chưa được mở xem
          </h3>
          <p style={{ color: '#c2410c', fontSize: '0.88rem', margin: '0 0 16px', lineHeight: 1.5 }}>
            {payslipData.lockReason ||
              'Phiếu lương kỳ này đang được khóa để tổng hợp và kiểm tra. Vui lòng quay lại sau khi Admin kích hoạt mở xem.'}
          </p>
          <button type="button" className="btn btn-sm btn-secondary" onClick={loadPayslip}>
            <RefreshCw size={14} /> Kiểm tra lại trạng thái
          </button>
        </div>
      ) : !record ? (
        <div className="panel" style={{ textAlign: 'center', padding: '40px' }}>
          <Receipt size={40} style={{ color: '#cbd5e1', marginBottom: '12px' }} />
          <h3 style={{ fontSize: '1.1rem', margin: '0 0 6px' }}>Chưa có phiếu lương tháng {month}</h3>
          <p style={{ color: '#64748b', fontSize: '0.85rem', margin: 0 }}>
            Phòng nhân sự chưa chốt bảng lương kỳ này hoặc tài khoản của bạn chưa được liên kết mã nhân viên.
          </p>
        </div>
      ) : (
        <div className="panel" style={{ maxWidth: '780px', margin: '0 auto', padding: '30px' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#059669', letterSpacing: '1px' }}>
              CÔNG TY CỔ PHẦN DƯỢC KHOA (DK PHARMA)
            </div>
            <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
              Lô III-1.3, đường D3, KCN Quế Võ 2, Phường Đào Viên, Thị xã Quế Võ, Tỉnh Bắc Ninh
            </div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', marginTop: '12px' }}>
              PHIẾU THANH TOÁN TIỀN LƯƠNG
            </div>
            <div style={{ fontSize: '0.9rem', color: '#059669', fontStyle: 'italic' }}>
              Kỳ lương: Tháng {month.slice(5)}/{month.slice(0, 4)}
            </div>
          </div>

          {/* Thông tin nhân viên */}
          <div style={{ background: '#f8fafc', padding: '14px 18px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', fontSize: '0.88rem' }}>
            <div>Họ và tên: <strong>{record.employeeName}</strong></div>
            <div>Mã nhân viên: <strong>{record.employeeCode}</strong></div>
            <div>Phòng ban: <strong>{record.departmentName}</strong></div>
            <div>Số NPT giảm trừ: <strong>{record.soNPT} người</strong></div>
            <div>Tài khoản nhận: <strong>{record.stk ? `${record.nganHang} - ${record.stk}` : 'Tiền mặt'}</strong></div>
          </div>

          {/* Card tổng kết ngày công */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px', marginBottom: '20px', textAlign: 'center' }}>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px' }}>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Công chuẩn</span>
              <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>26</div>
            </div>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px' }}>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Ngày đi làm</span>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#059669' }}>{record.congThucTe}</div>
            </div>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px' }}>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Nghỉ phép/Lễ</span>
              <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{record.congNghiPhep}</div>
            </div>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px' }}>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Giờ làm thêm</span>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#2563eb' }}>{record.gioOT}h</div>
            </div>
            <div style={{ border: '1px solid #059669', background: '#ecfdf5', borderRadius: '8px', padding: '8px' }}>
              <span style={{ fontSize: '0.78rem', color: '#059669', fontWeight: 600 }}>Công hưởng</span>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#059669' }}>{record.congHuongLuong}</div>
            </div>
          </div>

          {/* Bảng kê chi tiết thu nhập & trích trừ */}
          <table className="mini-table" style={{ fontSize: '0.88rem', marginBottom: '20px' }}>
            <thead>
              <tr style={{ background: '#f1f5f9' }}>
                <th>Khoản mục</th>
                <th style={{ textAlign: 'right' }}>Số tiền (VNĐ)</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ background: '#f8fafc', fontWeight: 700 }}><td colSpan="2">A. CÁC KHOẢN THU NHẬP</td></tr>
              <tr><td>1. Lương theo ngày công ({formatMoney(record.luongCB)} ÷ 26 × {record.congHuongLuong})</td><td style={{ textAlign: 'right' }}>{formatMoney(record.luongCong)}</td></tr>
              <tr><td>2. Phụ cấp chịu thuế (trách nhiệm, xăng xe)</td><td style={{ textAlign: 'right' }}>{formatMoney(record.pcChiuThue)}</td></tr>
              <tr><td>3. Phụ cấp không chịu thuế (ăn trưa theo quy chế)</td><td style={{ textAlign: 'right' }}>{formatMoney(record.pcKhongThue)}</td></tr>
              <tr><td>4. Tiền làm thêm giờ ({record.gioOT}h × 1.5)</td><td style={{ textAlign: 'right' }}>{formatMoney(record.tienOT)}</td></tr>
              <tr><td>5. Tiền thưởng tháng</td><td style={{ textAlign: 'right' }}>{formatMoney(record.thuong)}</td></tr>
              <tr style={{ fontWeight: 700, color: '#2563eb', borderTop: '1px solid #cbd5e1' }}>
                <td>TỔNG THU NHẬP (A)</td>
                <td style={{ textAlign: 'right' }}>{formatMoney(record.gross)} đ</td>
              </tr>

              <tr style={{ background: '#f8fafc', fontWeight: 700 }}><td colSpan="2">B. CÁC KHOẢN KHẤU TRỪ</td></tr>
              <tr><td>1. Bảo hiểm xã hội (8% lương đóng BH)</td><td style={{ textAlign: 'right' }}>{formatMoney(record.bhxhNLD)}</td></tr>
              <tr><td>2. Bảo hiểm y tế (1.5% lương đóng BH)</td><td style={{ textAlign: 'right' }}>{formatMoney(record.bhytNLD)}</td></tr>
              <tr><td>3. Bảo hiểm thất nghiệp (1% lương đóng BH)</td><td style={{ textAlign: 'right' }}>{formatMoney(record.bhtnNLD)}</td></tr>
              <tr><td>4. Thuế thu nhập cá nhân (theo biểu thuế 2026)</td><td style={{ textAlign: 'right' }}>{formatMoney(record.thueTNCN)}</td></tr>
              <tr><td>5. Tạm ứng trong tháng</td><td style={{ textAlign: 'right' }}>{formatMoney(record.tamUng)}</td></tr>
              <tr><td>6. Khấu trừ khác</td><td style={{ textAlign: 'right' }}>{formatMoney(record.khauTru)}</td></tr>
              <tr style={{ fontWeight: 700, color: '#dc2626', borderTop: '1px solid #cbd5e1' }}>
                <td>TỔNG KHẤU TRỪ (B)</td>
                <td style={{ textAlign: 'right' }}>
                  {formatMoney(record.tongBhNLD + record.thueTNCN + record.tamUng + record.khauTru)} đ
                </td>
              </tr>
            </tbody>
          </table>

          {/* Banner Thực lĩnh lớn */}
          <div style={{ background: 'linear-gradient(135deg, #059669 0%, #047857 100%)', color: '#fff', padding: '18px 24px', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div>
              <div style={{ fontSize: '0.9rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                THỰC LĨNH NHẬN VỀ (A - B)
              </div>
              <small style={{ fontStyle: 'italic', opacity: 0.9 }}>
                Đã trừ toàn bộ bảo hiểm bắt buộc và thuế thu nhập cá nhân
              </small>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 800 }}>
              {formatMoney(record.thucLinh)} đ
            </div>
          </div>

          <div style={{ fontSize: '0.8rem', color: '#94a3b8', fontStyle: 'italic', textAlign: 'center' }}>
            * Phiếu lương là thông tin bảo mật cá nhân. Mọi thắc mắc xin phản hồi lại phòng Kế toán - Nhân sự trong vòng 03 ngày làm việc.
          </div>
        </div>
      )}

      <Toast toasts={toasts} />
    </div>
  );
}
