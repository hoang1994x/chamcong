import React from 'react';
import PageHeader from '../components/PageHeader';
import BrandLogo from '../components/BrandLogo';
import { Building2, CheckCircle2, ShieldCheck, Cpu } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="page">
      <PageHeader
        title="Giới thiệu hệ thống"
        subtitle="Hệ thống Chấm công Trực tiếp & Đồng bộ Dữ liệu Nội bộ - DK Pharma"
      />

      <div className="panel" style={{ maxWidth: '800px', lineHeight: '1.7' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px' }}>
          <BrandLogo />
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0 }}>HỆ THỐNG CHẤM CÔNG NỘI BỘ DK PHARMA</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>Phiên bản 1.0 (Web & Mobile PWA)</p>
          </div>
        </div>

        <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '8px' }}>Tính năng cốt lõi:</h3>
        <ul style={{ paddingLeft: '20px', marginBottom: '20px' }}>
          <li><strong>Đồng bộ trực tiếp máy chấm công:</strong> Kết nối TCP/IP trực tiếp với máy Ronald Jack 9300 Pro Wifi qua giao thức Timmy/ZKTeco.</li>
          <li><strong>Tự động nhận diện thời gian thực:</strong> Nhân viên vừa quẹt thẻ trên máy là dữ liệu xuất hiện ngay trên hệ thống.</li>
          <li><strong>Liên thông App Request:</strong> Đơn xin nghỉ phép, làm thêm OT, bù chấm công, công tác sau khi duyệt bên App Request được tự động tính vào bảng công.</li>
          <li><strong>Đồng bộ nhân sự HRM:</strong> Cập nhật liên tục danh sách nhân viên mới, phòng ban từ hệ thống quản lý nhân sự.</li>
          <li><strong>Phân quyền 5 vai trò:</strong> Tách biệt giao diện và dữ liệu theo Nhân viên, Trưởng phòng, HR, Ban giám đốc và Admin.</li>
          <li><strong>Xuất báo cáo chuẩn Excel:</strong> Hỗ trợ xuất bảng ký hiệu công và bảng tổng số giờ làm việc theo tháng chuẩn xác cho kế toán.</li>
        </ul>

        <div className="notice info">
          <strong>Hỗ trợ kỹ thuật:</strong> Nếu có thắc mắc hoặc cần hỗ trợ về thiết bị máy chấm công / tài khoản, vui lòng liên hệ bộ phận IT / Kỹ thuật nội bộ.
        </div>
      </div>
    </div>
  );
}

