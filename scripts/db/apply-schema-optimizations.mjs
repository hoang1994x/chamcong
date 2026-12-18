#!/usr/bin/env node
/**
 * Idempotent schema/index optimizations for dkpharma_db. Safe to run multiple times.
 * Run on any new environment AFTER migrate-schema-to-english.mjs:
 *   node scripts/db/apply-schema-optimizations.mjs
 */
import { createRequire } from 'node:module';

const require = createRequire(process.cwd() + '/package.json');
require('dotenv').config();
const mysql = require('mysql2/promise');

const conn = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'dkpharma_db',
});

async function hasIndex(table, name) {
  const [rows] = await conn.query(`SHOW INDEX FROM \`${table}\` WHERE Key_name = ?`, [name]);
  return rows.length > 0;
}
async function hasColumn(table, col) {
  const [rows] = await conn.query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [col]);
  return rows.length > 0;
}
async function tableExists(table) {
  const [rows] = await conn.query('SHOW TABLES LIKE ?', [table]);
  return rows.length > 0;
}

const steps = [
  {
    name: 'ADD INDEX request_approvers.idx_approvers_req_status (request_id, status)',
    run: async () => {
      if (!(await tableExists('request_approvers')) || (await hasIndex('request_approvers', 'idx_approvers_req_status'))) return false;
      await conn.query('ALTER TABLE request_approvers ADD INDEX idx_approvers_req_status (request_id, status)');
      return true;
    },
  },
  {
    name: 'DROP redundant INDEX employees.idx_NHANVIEN_MaNhanVien',
    run: async () => {
      if (!(await tableExists('employees')) || !(await hasIndex('employees', 'idx_NHANVIEN_MaNhanVien'))) return false;
      await conn.query('ALTER TABLE employees DROP INDEX idx_NHANVIEN_MaNhanVien');
      return true;
    },
  },
  {
    name: 'ADD COLUMN payment_request.fuel_liters',
    run: async () => {
      if (!(await tableExists('payment_request')) || (await hasColumn('payment_request', 'fuel_liters'))) return false;
      await conn.query('ALTER TABLE payment_request ADD COLUMN fuel_liters DECIMAL(12,3) DEFAULT NULL');
      return true;
    },
  },
  {
    name: "EXTEND payment_request.payment_type ENUM with 'fuel'",
    run: async () => {
      if (!(await tableExists('payment_request'))) return false;
      const [rows] = await conn.query("SHOW COLUMNS FROM payment_request LIKE 'payment_type'");
      if (!rows[0] || String(rows[0].Type).includes("'fuel'")) return false;
      await conn.query("ALTER TABLE payment_request MODIFY COLUMN payment_type ENUM('invoice','no_invoice','fuel') NOT NULL");
      return true;
    },
  },
  {
    name: 'ADD COLUMN requests.approval_completed_at',
    run: async () => {
      if (!(await tableExists('requests')) || (await hasColumn('requests', 'approval_completed_at'))) return false;
      await conn.query('ALTER TABLE requests ADD COLUMN approval_completed_at DATETIME DEFAULT NULL');
      return true;
    },
  },
  {
    name: 'ADD COLUMN requests.technical_deputy_first',
    run: async () => {
      if (!(await tableExists('requests')) || (await hasColumn('requests', 'technical_deputy_first'))) return false;
      await conn.query('ALTER TABLE requests ADD COLUMN technical_deputy_first TINYINT(1) NOT NULL DEFAULT 0');
      return true;
    },
  },
];

try {
  for (const step of steps) {
    const changed = await step.run();
    console.log(`${changed ? '[APPLIED]' : '[SKIPPED]'} ${step.name}`);
  }
  console.log('\nDone. Re-running this script is safe.');
} finally {
  await conn.end();
}
