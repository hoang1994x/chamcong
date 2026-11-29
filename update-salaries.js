const mysql = require('mysql2/promise');
require('dotenv').config();

async function updateSalaries() {
  const conn = await mysql.createConnection({
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT),
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
  });
  await conn.query(`
    UPDATE att_payroll_salaries 
    SET luongCB = 12000000, luongBH = 12000000, pcChiuThue = 1500000, pcKhongThue = 730000 
    WHERE luongCB = 0 OR luongCB IS NULL
  `);
  console.log('Salaries updated successfully!');
  await conn.end();
}

updateSalaries().catch(console.error);
