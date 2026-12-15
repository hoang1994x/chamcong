const mysql = require('mysql2/promise');

async function migrate() {
  const pool = mysql.createPool({
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '123456',
    database: process.env.MYSQL_DATABASE || 'mitacosql',
  });

  try {
    console.log('1. Creating att_department_piecework_rates...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS att_department_piecework_rates (
        id INT AUTO_INCREMENT PRIMARY KEY,
        departmentName VARCHAR(100) NOT NULL UNIQUE,
        baseHourlyRate DECIMAL(15,2) NOT NULL DEFAULT 35000,
        description VARCHAR(255) NULL,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    console.log('2. Creating att_skill_grades...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS att_skill_grades (
        id INT AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(50) NOT NULL UNIQUE,
        name VARCHAR(100) NOT NULL,
        multiplier DECIMAL(5,2) NOT NULL DEFAULT 1.0,
        description VARCHAR(255) NULL,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    console.log('3. Creating att_payroll_monthly_kpi...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS att_payroll_monthly_kpi (
        id INT AUTO_INCREMENT PRIMARY KEY,
        monthPeriod VARCHAR(7) NOT NULL,
        employeeCode VARCHAR(50) NOT NULL,
        departmentName VARCHAR(100) NULL,
        personalKpiRate DECIMAL(5,4) NOT NULL DEFAULT 1.0000,
        deptKpiRate DECIMAL(5,4) NOT NULL DEFAULT 1.0000,
        note VARCHAR(255) NULL,
        UNIQUE KEY uk_emp_month (employeeCode, monthPeriod)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    console.log('4. Altering att_payroll_salaries...');
    const alterCols = [
      `ALTER TABLE att_payroll_salaries ADD COLUMN isWorker TINYINT(1) NOT NULL DEFAULT 0`,
      `ALTER TABLE att_payroll_salaries ADD COLUMN skillGradeCode VARCHAR(50) NULL`,
      `ALTER TABLE att_payroll_salaries ADD COLUMN skillMultiplier DECIMAL(5,2) NOT NULL DEFAULT 1.0`,
      `ALTER TABLE att_payroll_salaries ADD COLUMN customPieceworkHourlyRate DECIMAL(15,2) NULL`,
    ];
    for (const sql of alterCols) {
      try {
        await pool.query(sql);
      } catch (e) {
        // ignore if column exists
      }
    }

    console.log('5. Seeding default skill grades...');
    const defaultSkillGrades = [
      { code: 'BAC_1', name: 'Bậc 1 (Tập sự / Mới vào)', multiplier: 1.0, description: 'Công nhân mới tiếp nhận công việc' },
      { code: 'BAC_2', name: 'Bậc 2 (Sơ cấp)', multiplier: 1.1, description: 'Vận hành cơ bản dưới sự hướng dẫn' },
      { code: 'BAC_3', name: 'Bậc 3 (Trung cấp)', multiplier: 1.2, description: 'Làm việc độc lập các công đoạn chuẩn' },
      { code: 'BAC_4', name: 'Bậc 4 (Khá)', multiplier: 1.35, description: 'Thao tác thành thạo, xử lý sự cố nhỏ' },
      { code: 'BAC_5', name: 'Bậc 5 (Cao cấp)', multiplier: 1.5, description: 'Lành nghề, năng suất vượt trội' },
      { code: 'BAC_6', name: 'Bậc 6 (Chuyên viên xưởng)', multiplier: 1.7, description: 'Kỹ thuật viên đứng máy chính xưởng' },
      { code: 'BAC_7', name: 'Bậc 7 (Nghệ nhân / Trưởng nhóm thợ)', multiplier: 1.9, description: 'Kèm cặp và kiểm soát chất lượng dây chuyền' },
    ];
    for (const s of defaultSkillGrades) {
      await pool.query(
        `INSERT INTO att_skill_grades (code, name, multiplier, description)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name), multiplier = VALUES(multiplier), description = VALUES(description)`,
        [s.code, s.name, s.multiplier, s.description],
      );
    }

    console.log('6. Seeding default department piecework rates...');
    const [deptRows] = await pool.query('SELECT DISTINCT TenPhongBan FROM PHONGBAN WHERE TenPhongBan IS NOT NULL');
    for (const d of deptRows) {
      const name = d.TenPhongBan;
      let rate = 35000;
      if (name.includes('SX') || name.includes('Sản xuất') || name.includes('Chiết xuất')) rate = 38000;
      if (name.includes('Đóng gói') || name.includes('Hoàn thiện')) rate = 35000;
      if (name.includes('Cơ điện') || name.includes('Bảo trì')) rate = 40000;
      if (name.includes('Kho')) rate = 33000;

      await pool.query(
        `INSERT INTO att_department_piecework_rates (departmentName, baseHourlyRate, description)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE baseHourlyRate = VALUES(baseHourlyRate)`,
        [name, rate, `Mức lương khoán giờ xưởng ${name}`],
      );
    }

    console.log('7. Marking Workers based on Position / Dept...');
    await pool.query(`
      UPDATE att_payroll_salaries s
      JOIN NHANVIEN nv ON s.employeeCode = nv.MaNhanVien
      LEFT JOIN PHONGBAN pb ON nv.MaPhongBan = pb.MaPhongBan
      SET s.isWorker = 1, s.skillMultiplier = 1.0, s.skillGradeCode = 'BAC_1'
      WHERE nv.ChucVu LIKE '%Công nhân%' 
         OR nv.ChucVu LIKE '%CN%' 
         OR nv.ChucVu LIKE '%Thợ%' 
         OR nv.ChucVu LIKE '%Đóng gói%' 
         OR nv.ChucVu LIKE '%Sản xuất%'
         OR pb.TenPhongBan IN ('SX', 'Xưởng Sản xuất', 'Xưởng Chiết xuất', 'Xưởng Đóng gói', 'Cơ điện');
    `);

    const [workers] = await pool.query('SELECT COUNT(*) as count FROM att_payroll_salaries WHERE isWorker = 1');
    console.log(`Success! Total workers marked: ${workers[0].count}`);
  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    await pool.end();
  }
}

migrate();
