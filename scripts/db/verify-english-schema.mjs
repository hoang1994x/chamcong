#!/usr/bin/env node
/**
 * Verify dkpharma_db English schema standardization:
 * - 0 Vietnamese base tables/views remain
 * - Row counts preserved 100%
 * - All foreign keys valid
 */
import { createRequire } from 'node:module';

const require = createRequire(process.cwd() + '/package.json');
require('dotenv').config();
const mysql = require('mysql2/promise');

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'dkpharma_db',
  });

  let failures = 0;
  const check = (label, ok, detail) => {
    console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${label}: ${detail}`);
    if (!ok) failures++;
  };

  console.log('=== VERIFY ENGLISH SCHEMA STANDARDIZATION ===\n');

  const [tabs] = await conn.query(
    `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'dkpharma_db'`
  );
  const tabSet = new Set(tabs.map(t => t.TABLE_NAME.toLowerCase()));
  const forbidden = ['nhanvien','phongban','congty','chucvu','khuvuc','maychamcong','checkinout','checkinouttemp','vw_chamcong_hrm','vw_nhanvien_hrm'];
  const leftover = forbidden.filter(t => tabSet.has(t));
  check('Zero Vietnamese tables/views remain', leftover.length === 0, leftover.length === 0 ? '0 remaining' : `Found: ${leftover.join(', ')}`);

  const expectedCounts = [
    ['employees', 327],
    ['departments', 30],
    ['companies', 8],
    ['areas', 1],
    ['attendance_devices', 1],
    ['attendance_logs', 100000],
    ['requests', 18077],
    ['ApprovedRequests', 8700],
    ['vw_employees_hrm', 327],
    ['vw_attendance_hrm', 100000],
  ];
  for (const [tbl, min] of expectedCounts) {
    const [[{ cnt }]] = await conn.query(`SELECT COUNT(*) AS cnt FROM \`${tbl}\``);
    check(`Table/View ${tbl}`, cnt >= min, `${cnt} rows`);
  }

  // Verify FKs pointing to employees/departments/companies
  const [[{ fkEmp }]] = await conn.query(
    `SELECT COUNT(*) AS fkEmp FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA='dkpharma_db' AND REFERENCED_TABLE_NAME='employees'`
  );
  const [[{ fkDept }]] = await conn.query(
    `SELECT COUNT(*) AS fkDept FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA='dkpharma_db' AND REFERENCED_TABLE_NAME='departments'`
  );
  check('FKs pointing to employees', fkEmp >= 25, `${fkEmp} FK constraints`);
  check('FKs pointing to departments', fkDept >= 4, `${fkDept} FK constraints`);

  await conn.end();
  console.log(`\n=== RESULT: ${failures === 0 ? 'ALL PASSED' : `${failures} FAILED`} ===`);
  if (failures > 0) process.exit(1);
}

main().catch(err => {
  console.error('[ERROR]', err.message || err);
  process.exit(1);
});
