const mysql = require('mysql2/promise');

async function check() {
  const pool = mysql.createPool({ host: '127.0.0.1', user: 'root', password: '123456', database: 'mitacosql' });
  const [rows] = await pool.query(`
    SELECT DISTINCT nv.ChucVu, pb.TenPhongBan, COUNT(nv.MaNhanVien) as cnt
    FROM NHANVIEN nv
    LEFT JOIN PHONGBAN pb ON nv.MaPhongBan = pb.MaPhongBan
    WHERE pb.TenPhongBan LIKE 'PX%' OR pb.TenPhongBan = 'CĐ'
    GROUP BY nv.ChucVu, pb.TenPhongBan
  `);
  console.log('Workers departments & titles:');
  console.table(rows);

  // Cập nhật isWorker cho tất cả công nhân thuộc các phân xưởng sản xuất PX1,3, PX2,4, PX5
  await pool.query(`
    UPDATE att_payroll_salaries s
    JOIN NHANVIEN nv ON s.employeeCode = nv.MaNhanVien
    JOIN PHONGBAN pb ON nv.MaPhongBan = pb.MaPhongBan
    SET s.isWorker = 1, s.skillMultiplier = 1.0, s.skillGradeCode = 'BAC_1'
    WHERE pb.TenPhongBan LIKE 'PX%' OR pb.TenPhongBan = 'CĐ' OR nv.ChucVu LIKE '%Công nhân%' OR nv.ChucVu LIKE '%CN%';
  `);

  const [marked] = await pool.query('SELECT COUNT(*) as count FROM att_payroll_salaries WHERE isWorker = 1');
  console.log(`Updated isWorker=1 for ${marked[0].count} workers!`);

  // Thêm đơn giá khoán cho các phòng ban thực tế
  const depts = [
    { name: 'PX1,3', rate: 38000, desc: 'Phân xưởng 1 và 3' },
    { name: 'PX2,4', rate: 38000, desc: 'Phân xưởng 2 và 4' },
    { name: 'PX5', rate: 36000, desc: 'Phân xưởng 5 (Đóng gói / Hoàn thiện)' },
    { name: 'CĐ', rate: 42000, desc: 'Tổ Cơ điện & Vận hành' },
    { name: 'KHKV', rate: 34000, desc: 'Kho vận & Bốc xếp' },
  ];
  for (const d of depts) {
    await pool.query(
      `INSERT INTO att_department_piecework_rates (departmentName, baseHourlyRate, description)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE baseHourlyRate = VALUES(baseHourlyRate), description = VALUES(description)`,
      [d.name, d.rate, d.desc]
    );
  }
  console.log('Updated department piecework rates for PX1,3, PX2,4, PX5, CĐ, KHKV');

  await pool.end();
}

check();
