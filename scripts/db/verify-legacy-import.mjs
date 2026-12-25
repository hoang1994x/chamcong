#!/usr/bin/env node
/**
 * Post-import integrity verification for legacy DK Request data in dkpharma_db.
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

  console.log('=== POST-IMPORT INTEGRITY VERIFICATION ===\n');

  // 1. Key business table row counts
  const expectedMin = {
    requests: 18000,
    request_statuses: 18000,
    request_approvers: 31000,
    request_attachments: 7000,
    request_followers: 7000,
    leave_registrations: 5500,
    payment_request: 4300,
    supply_stationery: 2200,
    invoice_requests: 2200,
    invoice_items: 5100,
    task_registrations: 1700,
    overtime_registrations: 1400,
    comments: 1200,
    sapitems: 7200,
    business_partners: 1400,
    items: 280,
  };
  console.log('1. Row Counts:');
  for (const [tbl, min] of Object.entries(expectedMin)) {
    const [[{ cnt }]] = await conn.query(`SELECT COUNT(*) AS cnt FROM \`${tbl}\``);
    check(tbl, cnt >= min, `${cnt} rows (expected >= ${min})`);
  }

  // 2. Referential integrity (0 orphan FKs)
  console.log('\n2. Referential Integrity (0 orphans):');
  const fkChecks = [
    ['requests.requestor_id -> employees.id', 'SELECT COUNT(*) AS cnt FROM requests r LEFT JOIN employees n ON r.requestor_id = n.id WHERE n.id IS NULL'],
    ['requests.requestType_id -> requesttypes.id', 'SELECT COUNT(*) AS cnt FROM requests r LEFT JOIN requesttypes rt ON r.requestType_id = rt.id WHERE rt.id IS NULL'],
    ['request_approvers.user_id -> employees.id', 'SELECT COUNT(*) AS cnt FROM request_approvers a LEFT JOIN employees n ON a.user_id = n.id WHERE n.id IS NULL'],
    ['request_approvers.request_id -> requests.id', 'SELECT COUNT(*) AS cnt FROM request_approvers a LEFT JOIN requests r ON a.request_id = r.id WHERE r.id IS NULL'],
    ['request_statuses.request_id -> requests.id', 'SELECT COUNT(*) AS cnt FROM request_statuses s LEFT JOIN requests r ON s.request_id = r.id WHERE r.id IS NULL'],
    ['comments.user_id -> employees.id', 'SELECT COUNT(*) AS cnt FROM comments c LEFT JOIN employees n ON c.user_id = n.id WHERE n.id IS NULL'],
    ['payment_request.user_id -> employees.id', 'SELECT COUNT(*) AS cnt FROM payment_request p LEFT JOIN employees n ON p.user_id = n.id WHERE p.user_id IS NOT NULL AND n.id IS NULL'],
  ];
  for (const [label, sql] of fkChecks) {
    const [[{ cnt }]] = await conn.query(sql);
    check(label, cnt === 0, `${cnt} orphan rows`);
  }

  // 3. Attendance / HR / RequestTypes untouched check
  console.log('\n3. Core HR & Attendance Preservation:');
  const [[{ activeNv }]] = await conn.query('SELECT COUNT(*) AS activeNv FROM employees WHERE deleted_at IS NULL AND is_inactive = 0');
  const [[{ archivedNv }]] = await conn.query("SELECT COUNT(*) AS archivedNv FROM employees WHERE notes LIKE 'Migrated legacy user%'");
  const [[{ checkins }]] = await conn.query('SELECT COUNT(*) AS checkins FROM attendance_logs');
  const [[{ rtCount }]] = await conn.query('SELECT COUNT(*) AS rtCount FROM requesttypes');
  const [[{ reqFks }]] = await conn.query(
    `SELECT COUNT(DISTINCT CONSTRAINT_NAME) AS reqFks
     FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = 'dkpharma_db' AND TABLE_NAME = 'requests'
       AND COLUMN_NAME = 'requestType_id' AND REFERENCED_TABLE_NAME = 'requesttypes'`
  );
  check('Active employees untouched', activeNv > 0, `${activeNv} active employees`);
  check('Archived legacy users isolated', archivedNv === 52, `${archivedNv} archived (is_enabled=0, is_inactive=1)`);
  check('attendance_logs untouched', checkins >= 105640, `${checkins} punch rows`);
  check('requesttypes preserved (incl. #34, #37)', rtCount === 29, `${rtCount} request types`);
  check('requests.requestType_id duplicate FKs cleaned', reqFks === 1, `${reqFks} FK constraint`);

  // 4. Sample historical requests spot check
  console.log('\n4. Sample Historical Requests (latest 5):');
  const [samples] = await conn.query(`
    SELECT r.id, r.createAt, rt.name AS type_name, rt.despartmentName AS dept_group,
           n.full_name AS requestor, n.employee_code
    FROM requests r
    JOIN requesttypes rt ON r.requestType_id = rt.id
    JOIN employees n ON r.requestor_id = n.id
    ORDER BY r.id DESC
    LIMIT 5
  `);
  for (const s of samples) {
    console.log(`  #${s.id} | ${s.createAt?.toISOString?.().slice(0, 10) || s.createAt} | [${s.dept_group}] ${s.type_name} | ${s.requestor} (${s.employee_code})`);
  }

  // 5. Check live AUTO_INCREMENT on requests via SHOW CREATE TABLE (avoids MySQL 8 info_schema stats cache)
  const [[createRow]] = await conn.query('SHOW CREATE TABLE requests');
  const aiMatch = createRow['Create Table'].match(/AUTO_INCREMENT=(\d+)/);
  const liveAi = aiMatch ? Number(aiMatch[1]) : 0;
  const [[{ maxReqId }]] = await conn.query('SELECT MAX(id) AS maxReqId FROM requests');
  check('requests live AUTO_INCREMENT > MAX(id)', liveAi > Number(maxReqId), `AUTO_INCREMENT=${liveAi}, MAX(id)=${maxReqId}`);

  await conn.end();

  console.log(`\n=== VERIFICATION RESULT: ${failures === 0 ? 'ALL PASSED' : `${failures} FAILED`} ===`);
  if (failures > 0) process.exit(1);
}

main().catch(err => {
  console.error('[ERROR]', err.message || err);
  process.exit(1);
});
