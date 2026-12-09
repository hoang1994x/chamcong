import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, MapPin, Camera, Lock, Mail, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

type PolicyLanguage = 'vi' | 'en';

interface ContactCardProps {
  companyName: string;
  address: string;
  portalLabel: string;
  showMailIcon?: boolean;
}

const PROSE_ARTICLE_CLASS =
  'text-[0.94rem] leading-[1.7] text-slate-700 dark:text-slate-300 ' +
  '[&_p]:mt-0 [&_p]:mb-3 ' +
  '[&_h2]:mt-[22px] [&_h2]:mb-2 [&_h2]:flex [&_h2]:items-center [&_h2]:gap-2 [&_h2]:text-[1.05rem] [&_h2]:font-bold [&_h2]:text-foreground ' +
  '[&_ul]:my-2 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 ' +
  '[&_strong]:font-semibold [&_strong]:text-foreground ' +
  '[&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:text-primary/80';

const SECTION_ICON_CLASS = 'size-[18px] shrink-0 text-success';

function ContactCard({ companyName, address, portalLabel, showMailIcon = false }: ContactCardProps) {
  return (
    <div className="mt-2 space-y-1 rounded-[10px] border border-border bg-muted px-4 py-3.5">
      <div>
        <strong>{companyName}</strong>
      </div>
      <div>{address}</div>
      <div className={showMailIcon ? 'flex flex-wrap items-center gap-1.5 pt-0.5' : undefined}>
        {showMailIcon && <Mail className="size-3.5 shrink-0 text-success" aria-hidden="true" />}
        <span>
          Website:{' '}
          <a href="https://dkpharma.vn" target="_blank" rel="noreferrer">
            https://dkpharma.vn
          </a>{' '}
          • {portalLabel}:{' '}
          <a href="https://chamcong.dkpharma.io.vn" target="_blank" rel="noreferrer">
            https://chamcong.dkpharma.io.vn
          </a>
        </span>
      </div>
    </div>
  );
}

/** Trang chính sách quyền riêng tư song ngữ Việt / Anh của DKPharma Chấm Công */
export default function PrivacyPolicyPage() {
  const [lang, setLang] = useState<PolicyLanguage>('vi');

  return (
    <main className="min-h-screen bg-muted px-4 pb-12 pt-[max(24px,env(safe-area-inset-top))] font-sans text-foreground">
      <Card className="mx-auto max-w-[820px] gap-0 rounded-2xl border-border bg-card py-7 shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
        <CardContent className="px-6">
          <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <img
                src="/dkpharmalogo.png"
                alt="DK Pharma"
                className="h-[38px] w-auto object-contain"
              />
              <div>
                <h1 className="m-0 font-heading text-xl font-extrabold text-emerald-800 dark:text-emerald-400">
                  {lang === 'vi' ? 'Chính Sách Quyền Riêng Tư' : 'Privacy Policy'}
                </h1>
                <div className="text-[0.82rem] text-muted-foreground">
                  DKPharma Chấm Công (
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs text-foreground">
                    vn.io.dkpharma.chamcong
                  </code>
                  )
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
              >
                {lang === 'vi' ? 'English' : 'Tiếng Việt'}
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link to="/login" className="no-underline">
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  {lang === 'vi' ? 'Quay lại' : 'Back'}
                </Link>
              </Button>
            </div>
          </header>

          {lang === 'vi' ? (
            <article lang="vi" className={PROSE_ARTICLE_CLASS}>
              <p className="text-[0.84rem] text-muted-foreground">
                Cập nhật lần cuối: 03/12/2026 • Đơn vị phát hành:{' '}
                <strong>Công ty Cổ phần Dược Khoa (DK Pharma)</strong>
              </p>

              <p>
                Ứng dụng <strong>DKPharma Chấm Công</strong> là phần mềm quản trị nhân sự và chấm công nội bộ dành riêng
                cho cán bộ, công nhân viên thuộc <strong>Công ty Cổ phần Dược Khoa (DK Pharma)</strong>. Chính sách này
                giải thích cách chúng tôi thu thập, sử dụng và bảo vệ thông tin khi bạn sử dụng ứng dụng trên Android, iOS
                và trình duyệt web.
              </p>

              <h2>
                <ShieldCheck className={SECTION_ICON_CLASS} aria-hidden="true" /> 1. Dữ liệu chúng tôi thu thập
              </h2>
              <ul>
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

              <h2>
                <MapPin className={SECTION_ICON_CLASS} aria-hidden="true" /> 2. Mục đích sử dụng dữ liệu
              </h2>
              <ul>
                <li>Xác minh nhân viên đang có mặt trong bán kính nhà máy, chi nhánh hoặc văn phòng hợp lệ khi chấm công.</li>
                <li>Tổng hợp bảng công ngày/tháng, ca làm việc, đơn nghỉ phép/tăng ca và tính toán phiếu lương nội bộ.</li>
                <li>Ngăn chặn các hành vi gian lận vị trí (Fake GPS) hoặc chấm công hộ.</li>
              </ul>

              <h2>
                <Lock className={SECTION_ICON_CLASS} aria-hidden="true" /> 3. Lưu trữ, bảo mật và chia sẻ dữ liệu
              </h2>
              <ul>
                <li>
                  Mọi dữ liệu truyền giữa ứng dụng và máy chủ đều được mã hóa qua giao thức <strong>HTTPS/TLS</strong>.
                </li>
                <li>
                  Chúng tôi <strong>không bán, không cho thuê và không chia sẻ</strong> dữ liệu cá nhân, vị trí GPS hay
                  hình ảnh nhân viên cho bất kỳ bên thứ ba hoặc mạng quảng cáo nào.
                </li>
                <li>
                  Dữ liệu chấm công được lưu trữ trên hệ thống máy chủ nội bộ của DK Pharma theo thời hạn quy định của
                  pháp luật lao động và kế toán Việt Nam.
                </li>
              </ul>

              <h2>
                <Camera className={SECTION_ICON_CLASS} aria-hidden="true" /> 4. Quyền của người dùng &amp; Yêu cầu xóa dữ
                liệu
              </h2>
              <p>
                Nhân viên có thể tắt quyền truy cập Vị trí hoặc Camera bất kỳ lúc nào trong phần Cài đặt của điện thoại
                (khi tắt, chức năng chấm công di động sẽ không hoạt động). Khi chấm dứt hợp đồng lao động hoặc cần yêu cầu
                chỉnh sửa/xóa tài khoản và dữ liệu cá nhân không thuộc diện lưu trữ bắt buộc theo luật định, nhân viên vui
                lòng liên hệ trực tiếp Bộ phận Nhân sự (HR) hoặc Bộ phận CNTT của công ty theo thông tin bên dưới.
              </p>

              <h2>
                <Building2 className={SECTION_ICON_CLASS} aria-hidden="true" /> 5. Thông tin liên hệ
              </h2>
              <ContactCard
                companyName="Công ty Cổ phần Dược Khoa (DK Pharma)"
                address="Địa chỉ nhà máy: Lô III-1.3, Đường D3, KCN Quế Võ 2, TX. Quế Võ, Tỉnh Bắc Ninh, Việt Nam"
                portalLabel="Hệ thống"
                showMailIcon
              />
            </article>
          ) : (
            <article lang="en" className={PROSE_ARTICLE_CLASS}>
              <p className="text-[0.84rem] text-muted-foreground">
                Last updated: December 3, 2026 • Publisher: <strong>DK Pharma Joint Stock Company</strong>
              </p>

              <p>
                <strong>DKPharma Chấm Công</strong> is an internal workforce attendance and HR application exclusively for
                employees of <strong>DK Pharma Joint Stock Company</strong>. This Privacy Policy describes how we collect,
                use, and safeguard information when you use our Android, iOS, and web applications.
              </p>

              <h2>1. Information We Collect</h2>
              <ul>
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

              <h2>2. How We Use Information</h2>
              <ul>
                <li>Verify employee physical presence within authorized DK Pharma factory or office geofences.</li>
                <li>Record working shifts, leave/overtime requests, meal attendance, and internal payroll calculations.</li>
                <li>Detect and block simulated or spoofed GPS locations.</li>
              </ul>

              <h2>3. Data Security &amp; Sharing</h2>
              <ul>
                <li>
                  All data in transit is encrypted via <strong>HTTPS/TLS</strong>.
                </li>
                <li>
                  We <strong>never sell, rent, or share</strong> employee personal data, GPS coordinates, or photos with
                  third parties or advertising networks.
                </li>
                <li>
                  Data is stored securely on internal DK Pharma servers in accordance with applicable Vietnamese labor and
                  accounting retention laws.
                </li>
              </ul>

              <h2>4. User Controls &amp; Deletion Requests</h2>
              <p>
                Employees may revoke Location or Camera permissions at any time in device settings (doing so disables
                mobile GPS check-in). To request account deactivation, data correction, or deletion of non-statutory
                personal data, employees may contact DK Pharma HR or IT Support using the details below.
              </p>

              <h2>5. Contact Us</h2>
              <ContactCard
                companyName="DK Pharma Joint Stock Company"
                address="Factory Address: Lot III-1.3, D3 Road, Que Vo 2 Industrial Park, Que Vo, Bac Ninh, Vietnam"
                portalLabel="Portal"
              />
            </article>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
