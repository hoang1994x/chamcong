import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, MapPin, Camera, Lock, Mail, Building2 } from 'lucide-react';

export default function PrivacyPolicyPage() {
  const [lang, setLang] = useState('vi');

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#f8fafc',
        padding: '24px 16px 48px',
        paddingTop: 'max(24px, env(safe-area-inset-top))',
        color: '#0f172a',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      }}
    >
      <div
        style={{
          maxWidth: '820px',
          margin: '0 auto',
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)',
          padding: '28px 24px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '20px',
            paddingBottom: '16px',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <img
              src="/dkpharmalogo.png"
              alt="DK Pharma"
              style={{ height: '38px', width: 'auto', objectFit: 'contain' }}
            />
            <div>
              <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#065f46' }}>
                {lang === 'vi' ? 'Chính Sách Quyền Riêng Tư' : 'Privacy Policy'}
              </h1>
              <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                DKPharma Chấm Công (<code>vn.io.dkpharma.chamcong</code>)
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
              className="btn btn-secondary btn-sm"
              style={{ padding: '6px 12px', fontSize: '0.82rem' }}
            >
              {lang === 'vi' ? 'English' : 'Tiếng Việt'}
            </button>
            <Link
              to="/login"
              className="btn btn-secondary btn-sm"
              style={{ padding: '6px 12px', fontSize: '0.82rem', textDecoration: 'none' }}
            >
              <ArrowLeft size={14} /> {lang === 'vi' ? 'Quay lại' : 'Back'}
            </Link>
          </div>
        </div>

        {lang === 'vi' ? (
          <div style={{ lineHeight: 1.7, fontSize: '0.94rem', color: '#334155' }}>
            <p style={{ color: '#64748b', fontSize: '0.84rem', marginTop: 0 }}>
              Cập nhật lần cuối: 03/12/2026 • Đơn vị phát hành: <strong>Công ty Cổ phần Dược Khoa (DK Pharma)</strong>
            </p>

            <p>
              Ứng dụng <strong>DKPharma Chấm Công</strong> là phần mềm quản trị nhân sự và chấm công nội bộ dành riêng
              cho cán bộ, công nhân viên thuộc <strong>Công ty Cổ phần Dược Khoa (DK Pharma)</strong>. Chính sách này
              giải thích cách chúng tôi thu thập, sử dụng và bảo vệ thông tin khi bạn sử dụng ứng dụng trên Android, iOS
              và trình duyệt web.
            </p>

            <h2 style={{ fontSize: '1.05rem', color: '#0f172a', marginTop: '22px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={18} color="#059669" /> 1. Dữ liệu chúng tôi thu thập
            </h2>
            <ul style={{ paddingLeft: '20px', marginTop: '8px' }}>
              <li>
                <strong>Thông tin tài khoản nhân sự:</strong> Họ tên, mã nhân viên, phòng ban, chức vụ và tên đăng nhập
                do phòng Hành chính Nhân sự (HR) công ty cấp.
              </li>
              <li>
                <strong>Vị trí địa lý (GPS) – chỉ khi sử dụng ứng dụng:</strong> Ứng dụng chỉ yêu cầu đọc tọa độ GPS và
                trạng thái xác thực chống giả lập vị trí (Mock Location) tại đúng thời điểm nhân viên mở màn hình chấm
                công và nhấn nút Chấm công VÀO/RA. Ứng dụng <strong>không theo dõi vị trí chạy nền</strong>.
              </li>
              <li>
                <strong>Hình ảnh từ Camera:</strong> Ảnh chụp khuôn mặt (selfie) chỉ được chụp khi nhân viên chủ động
                thực hiện thao tác chấm công di động để làm bằng chứng xác thực ca làm việc.
              </li>
              <li>
                <strong>Thông tin thiết bị &amp; mạng:</strong> Loại thiết bị, phiên bản hệ điều hành và địa chỉ IP mạng
                tại thời điểm chấm công nhằm đảm bảo an toàn và chống gian lận chấm công.
              </li>
            </ul>

            <h2 style={{ fontSize: '1.05rem', color: '#0f172a', marginTop: '22px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MapPin size={18} color="#059669" /> 2. Mục đích sử dụng dữ liệu
            </h2>
            <ul style={{ paddingLeft: '20px', marginTop: '8px' }}>
              <li>Xác minh nhân viên đang có mặt trong bán kính nhà máy, chi nhánh hoặc văn phòng hợp lệ khi chấm công.</li>
              <li>Tổng hợp bảng công ngày/tháng, ca làm việc, đơn nghỉ phép/tăng ca và tính toán phiếu lương nội bộ.</li>
              <li>Ngăn chặn các hành vi gian lận vị trí (Fake GPS) hoặc chấm công hộ.</li>
            </ul>

            <h2 style={{ fontSize: '1.05rem', color: '#0f172a', marginTop: '22px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Lock size={18} color="#059669" /> 3. Lưu trữ, bảo mật và chia sẻ dữ liệu
            </h2>
            <ul style={{ paddingLeft: '20px', marginTop: '8px' }}>
              <li>Mọi dữ liệu truyền giữa ứng dụng và máy chủ đều được mã hóa qua giao thức <strong>HTTPS/TLS</strong>.</li>
              <li>
                Chúng tôi <strong>không bán, không cho thuê và không chia sẻ</strong> dữ liệu cá nhân, vị trí GPS hay
                hình ảnh nhân viên cho bất kỳ bên thứ ba hoặc mạng quảng cáo nào.
              </li>
              <li>
                Dữ liệu chấm công được lưu trữ trên hệ thống máy chủ nội bộ của DK Pharma theo thời hạn quy định của
                pháp luật lao động và kế toán Việt Nam.
              </li>
            </ul>

            <h2 style={{ fontSize: '1.05rem', color: '#0f172a', marginTop: '22px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Camera size={18} color="#059669" /> 4. Quyền của người dùng &amp; Yêu cầu xóa dữ liệu
            </h2>
            <p>
              Nhân viên có thể tắt quyền truy cập Vị trí hoặc Camera bất kỳ lúc nào trong phần Cài đặt của điện thoại
              (khi tắt, chức năng chấm công di động sẽ không hoạt động). Khi chấm dứt hợp đồng lao động hoặc cần yêu cầu
              chỉnh sửa/xóa tài khoản và dữ liệu cá nhân không thuộc diện lưu trữ bắt buộc theo luật định, nhân viên vui
              lòng liên hệ trực tiếp Bộ phận Nhân sự (HR) hoặc Bộ phận CNTT của công ty theo thông tin bên dưới.
            </p>

            <h2 style={{ fontSize: '1.05rem', color: '#0f172a', marginTop: '22px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Building2 size={18} color="#059669" /> 5. Thông tin liên hệ
            </h2>
            <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '14px 16px', border: '1px solid #e2e8f0' }}>
              <div><strong>Công ty Cổ phần Dược Khoa (DK Pharma)</strong></div>
              <div>Địa chỉ nhà máy: Lô III-1.3, Đường D3, KCN Quế Võ 2, TX. Quế Võ, Tỉnh Bắc Ninh, Việt Nam</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                <Mail size={14} color="#059669" /> Website: <a href="https://dkpharma.vn" target="_blank" rel="noreferrer">https://dkpharma.vn</a> • Hệ thống: <a href="https://chamcong.dkpharma.io.vn" target="_blank" rel="noreferrer">https://chamcong.dkpharma.io.vn</a>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ lineHeight: 1.7, fontSize: '0.94rem', color: '#334155' }}>
            <p style={{ color: '#64748b', fontSize: '0.84rem', marginTop: 0 }}>
              Last updated: December 3, 2026 • Publisher: <strong>DK Pharma Joint Stock Company</strong>
            </p>

            <p>
              <strong>DKPharma Chấm Công</strong> is an internal workforce attendance and HR application exclusively for
              employees of <strong>DK Pharma Joint Stock Company</strong>. This Privacy Policy describes how we collect,
              use, and safeguard information when you use our Android, iOS, and web applications.
            </p>

            <h2 style={{ fontSize: '1.05rem', color: '#0f172a', marginTop: '22px' }}>1. Information We Collect</h2>
            <ul style={{ paddingLeft: '20px', marginTop: '8px' }}>
              <li>
                <strong>Employee Account Information:</strong> Full name, employee code, department, role, and login
                credentials provisioned by DK Pharma Human Resources.
              </li>
              <li>
                <strong>Location Data (While Using the App Only):</strong> Precise GPS coordinates and mock-location
                integrity status are collected solely when an employee actively opens the attendance check-in screen and
                submits a Check-In/Check-Out punch. We do <strong>not</strong> track location in the background.
              </li>
              <li>
                <strong>Camera / Photo Data:</strong> Selfie photos are captured only when an employee initiates a
                mobile attendance punch for identity verification.
              </li>
              <li>
                <strong>Device &amp; Network Metadata:</strong> Basic device type, OS platform, and IP address at punch
                time to prevent attendance fraud.
              </li>
            </ul>

            <h2 style={{ fontSize: '1.05rem', color: '#0f172a', marginTop: '22px' }}>2. How We Use Information</h2>
            <ul style={{ paddingLeft: '20px', marginTop: '8px' }}>
              <li>Verify employee physical presence within authorized DK Pharma factory or office geofences.</li>
              <li>Record working shifts, leave/overtime requests, meal attendance, and internal payroll calculations.</li>
              <li>Detect and block simulated or spoofed GPS locations.</li>
            </ul>

            <h2 style={{ fontSize: '1.05rem', color: '#0f172a', marginTop: '22px' }}>3. Data Security &amp; Sharing</h2>
            <ul style={{ paddingLeft: '20px', marginTop: '8px' }}>
              <li>All data in transit is encrypted via <strong>HTTPS/TLS</strong>.</li>
              <li>
                We <strong>never sell, rent, or share</strong> employee personal data, GPS coordinates, or photos with
                third parties or advertising networks.
              </li>
              <li>
                Data is stored securely on internal DK Pharma servers in accordance with applicable Vietnamese labor and
                accounting retention laws.
              </li>
            </ul>

            <h2 style={{ fontSize: '1.05rem', color: '#0f172a', marginTop: '22px' }}>4. User Controls &amp; Deletion Requests</h2>
            <p>
              Employees may revoke Location or Camera permissions at any time in device settings (doing so disables
              mobile GPS check-in). To request account deactivation, data correction, or deletion of non-statutory
              personal data, employees may contact DK Pharma HR or IT Support using the details below.
            </p>

            <h2 style={{ fontSize: '1.05rem', color: '#0f172a', marginTop: '22px' }}>5. Contact Us</h2>
            <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '14px 16px', border: '1px solid #e2e8f0' }}>
              <div><strong>DK Pharma Joint Stock Company</strong></div>
              <div>Factory Address: Lot III-1.3, D3 Road, Que Vo 2 Industrial Park, Que Vo, Bac Ninh, Vietnam</div>
              <div>
                Website: <a href="https://dkpharma.vn" target="_blank" rel="noreferrer">https://dkpharma.vn</a> • Portal: <a href="https://chamcong.dkpharma.io.vn" target="_blank" rel="noreferrer">https://chamcong.dkpharma.io.vn</a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
