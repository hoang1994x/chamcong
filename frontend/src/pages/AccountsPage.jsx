import React from 'react';
import PageHeader from '../components/PageHeader';
import { UserCog, ShieldCheck, Key } from 'lucide-react';
import { ROLE_LIST } from '../config/roles';

export default function AccountsPage() {
  return (
    <div className="page">
      <PageHeader
        title="Tài khoản & Phân quyền"
        subtitle="Quản lý tài khoản đăng nhập và gán vai trò truy cập ứng dụng chấm công"
      />

      <div className="notice warn" style={{ marginBottom: '20px' }}>
        <strong>Đang chờ tích hợp Đăng nhập chung (SSO)</strong>
        <br />
        Theo quyết định chốt ở Kế hoạch (Mục 7), ứng dụng sẽ sử dụng tài khoản chung với hệ thống hiện có của DKPharma thay vì cấp tài khoản riêng. Màn hình phân quyền này sẽ tự động liên kết với danh sách tài khoản SSO ngay khi có thông số API.
      </div>

      <div className="panel" style={{ maxWidth: '750px' }}>
        <div className="panel-title">Các vai trò trong hệ thống (Đã chuẩn hóa)</div>
        <table className="mini-table">
          <thead>
            <tr>
              <th>Vai trò</th>
              <th>Mã</th>
              <th>Phạm vi xem dữ liệu</th>
              <th>Quyền hạn chính</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Nhân viên</strong></td>
              <td><code>employee</code></td>
              <td>Chỉ bản thân</td>
              <td>Xem bảng công của mình, lịch sử quẹt, theo dõi đơn từ</td>
            </tr>
            <tr>
              <td><strong>Quản lý / Trưởng phòng</strong></td>
              <td><code>manager</code></td>
              <td>Phòng ban trực thuộc</td>
              <td>Xem tình hình đi làm cả phòng, xem ai vắng/muộn, xuất Excel phòng</td>
            </tr>
            <tr>
              <td><strong>HR / Chấm công</strong></td>
              <td><code>hr</code></td>
              <td>Toàn công ty</td>
              <td>Xem & tính công toàn cty, thiết lập ca/ngày lễ, chốt công, đồng bộ HRM</td>
            </tr>
            <tr>
              <td><strong>Ban giám đốc</strong></td>
              <td><code>director</code></td>
              <td>Toàn công ty</td>
              <td>Xem dashboard thống kê, tỷ lệ đi làm các phòng ban, bảng công tổng hợp</td>
            </tr>
            <tr>
              <td><strong>Admin hệ thống</strong></td>
              <td><code>admin</code></td>
              <td>Toàn hệ thống</td>
              <td>Giám sát kết nối máy chấm công TCP/IP, cấu hình đồng bộ, phân quyền tài khoản</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

