const mysql = require('mysql2/promise');
require('dotenv').config();

async function initPayrollTables() {
  const conn = await mysql.createConnection({
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT),
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
  });

  // 1. Tạo bảng att_payroll_settings
  await conn.query(`
    CREATE TABLE IF NOT EXISTS att_payroll_settings (
      id INT PRIMARY KEY AUTO_INCREMENT,
      settingKey VARCHAR(50) UNIQUE NOT NULL,
      settingValue JSON NOT NULL,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // 2. Tạo bảng att_payroll_salaries (Lương & phụ cấp nhân viên)
  await conn.query(`
    CREATE TABLE IF NOT EXISTS att_payroll_salaries (
      employeeCode VARCHAR(50) PRIMARY KEY,
      luongCB DECIMAL(15,2) DEFAULT 0,
      luongBH DECIMAL(15,2) DEFAULT 0,
      pcChiuThue DECIMAL(15,2) DEFAULT 0,
      pcKhongThue DECIMAL(15,2) DEFAULT 730000,
      soNPT INT DEFAULT 0,
      mst VARCHAR(50) NULL,
      cccd VARCHAR(50) NULL,
      stk VARCHAR(50) NULL,
      nganHang VARCHAR(100) NULL,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // 3. Tạo bảng att_payroll_extras (Thưởng, tạm ứng, khấu trừ theo tháng)
  await conn.query(`
    CREATE TABLE IF NOT EXISTS att_payroll_extras (
      id INT PRIMARY KEY AUTO_INCREMENT,
      monthPeriod VARCHAR(7) NOT NULL,
      employeeCode VARCHAR(50) NOT NULL,
      thuong DECIMAL(15,2) DEFAULT 0,
      tamUng DECIMAL(15,2) DEFAULT 0,
      khauTru DECIMAL(15,2) DEFAULT 0,
      ghiChu TEXT NULL,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uk_emp_month (monthPeriod, employeeCode)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  const defaultPayrollSettings = {
    congChuan: 26,
    gioCong: 8,
    heSoOT: 1.5,
    luongCoSo: 2340000,
    ltVung: 5310000,
    bhxhNLD: 8,
    bhytNLD: 1.5,
    bhtnNLD: 1,
    bhxhDN: 17.5,
    bhytDN: 3,
    bhtnDN: 1,
    kpcdDN: 2,
    gtBanThan: 15500000,
    gtNPT: 6200000,
    bacThue: [
      { den: 10000000, ts: 5 },
      { den: 30000000, ts: 10 },
      { den: 60000000, ts: 20 },
      { den: 100000000, ts: 30 },
      { den: 0, ts: 35 },
    ],
  };

  await conn.query(
    `
    INSERT INTO att_payroll_settings (settingKey, settingValue)
    VALUES ('default', ?)
    ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue)
  `,
    [JSON.stringify(defaultPayrollSettings)],
  );

  // Nạp sẵn lương mẫu cho các nhân viên đang có trong NHANVIEN nếu chưa có
  const [employees] = await conn.query('SELECT MaNhanVien, TienLuong, LuongHopDong, CMND, DienThoaiLienHe, Email FROM NHANVIEN');
  for (const emp of employees) {
    const luongCB = Number(emp.LuongHopDong || emp.TienLuong || 10000000);
    const luongBH = luongCB;
    await conn.query(
      `
      INSERT IGNORE INTO att_payroll_salaries (employeeCode, luongCB, luongBH, pcChiuThue, pcKhongThue, soNPT, cccd, mst, stk, nganHang)
      VALUES (?, ?, ?, 1000000, 730000, 0, ?, NULL, NULL, 'Techcombank')
    `,
      [emp.MaNhanVien, luongCB, luongBH, emp.CMND || ''],
    );
  }

  console.log('Payroll tables initialized and default salaries seeded successfully!');
  await conn.end();
}

initPayrollTables().catch(console.error);
