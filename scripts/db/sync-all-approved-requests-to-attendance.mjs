#!/usr/bin/env node
/**
 * Fast bulk sync of ALL approved attendance-impacting requests (#3 Leave, #7 OT, #8 Work Confirm, #27 Lunch Stop)
 * from `dkpharma_db.requests` into `dkpharma_db.ApprovedRequests`.
 *
 * Uses the exact same symbol detection (detectLeaveTypeFromReason, detectWorkConfirmCode) as RequestIntegrationService.
 */
import { createRequire } from 'node:module';

const require = createRequire(process.cwd() + '/package.json');
require('dotenv').config();
const mysql = require('mysql2/promise');
const {
  detectLeaveTypeFromReason,
  detectWorkConfirmCode,
} = require('./dist/attendance/constants/attendance-symbols.constants.js');

function formatVnDate(dateVal) {
  if (!dateVal) return null;
  const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function formatVnTime(dateVal) {
  if (!dateVal) return '08:00';
  const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '08:00';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const hh = parts.find(p => p.type === 'hour')?.value ?? '08';
  const mm = parts.find(p => p.type === 'minute')?.value ?? '00';
  return `${hh}:${mm}`;
}

function expandDateRange(startStr, endStr) {
  const dates = [];
  if (!startStr) return dates;
  const s = new Date(`${startStr}T00:00:00Z`);
  const e = new Date(`${endStr || startStr}T00:00:00Z`);
  if (Number.isNaN(s.getTime())) return dates;
  const end = Number.isNaN(e.getTime()) || e < s ? s : e;
  const cur = new Date(s.getTime());
  let guard = 0;
  while (cur <= end && guard < 90) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard += 1;
  }
  return dates;
}

function resolveLeaveDates(startStr, endStr, hours, leaveType) {
  let dates = expandDateRange(startStr, endStr);
  if (dates.length <= 1) return dates;
  const isMaternity = String(leaveType || '').toUpperCase() === 'MATERNITY';
  if (!isMaternity) {
    const nonSundays = dates.filter(d => new Date(`${d}T00:00:00Z`).getUTCDay() !== 0);
    if (nonSundays.length > 0) dates = nonSundays;
    const numHours = Number(hours || 0);
    if (numHours > 0) {
      const expectedDays = Math.max(1, Math.ceil(numHours / 8));
      if (dates.length > expectedDays + 1) {
        dates = dates.slice(0, expectedDays);
      }
    }
  }
  return dates;
}

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'dkpharma_db',
    charset: 'utf8mb4',
  });

  try {
    // 1. Ensure ApprovedRequests table exists
    await conn.query(`
      CREATE TABLE IF NOT EXISTS ApprovedRequests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        requestId VARCHAR(50) NOT NULL UNIQUE,
        requestType VARCHAR(30) NOT NULL,
        employeeCode VARCHAR(20) NOT NULL,
        machineUserId INT NOT NULL,
        requestDate DATE NOT NULL,
        leaveType VARCHAR(20) NULL,
        timeRange VARCHAR(20) NULL,
        approvedOtHours DECIMAL(5,2) DEFAULT 0,
        otRate DECIMAL(3,2) DEFAULT 1.5,
        confirmedCheckIn VARCHAR(10) NULL,
        confirmedCheckOut VARCHAR(10) NULL,
        approvedBy VARCHAR(100) NULL,
        note TEXT NULL,
        approvedAt DATETIME NULL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_req_emp_date (machineUserId, requestDate),
        INDEX idx_req_date (requestDate)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 2. Fetch all fully-approved, non-canceled, non-blocked requests of types 3, 7, 8, 27
    const [approvedReqs] = await conn.query(`
      SELECT
        r.id,
        r.requestType_id,
        r.requestName,
        r.description,
        r.approval_completed_at,
        r.createAt,
        n.employee_code AS employeeCode,
        n.machine_user_id AS machineUserId,
        (
          SELECT MAX(a.approved_at)
          FROM request_approvers a
          WHERE a.request_id = r.id
        ) AS lastApprovedAt,
        (
          SELECT n2.full_name
          FROM request_approvers a2
          JOIN employees n2 ON n2.id = a2.user_id
          WHERE a2.request_id = r.id AND a2.status = 'approved'
          ORDER BY a2.step DESC, a2.id DESC
          LIMIT 1
        ) AS lastApproverName
      FROM requests r
      JOIN employees n ON n.id = r.requestor_id
      LEFT JOIN request_statuses s ON s.request_id = r.id
      WHERE r.requestType_id IN (3, 7, 8, 27)
        AND COALESCE(s.isCanceled, 0) = 0
        AND COALESCE(s.isBlocked, 0) = 0
        AND EXISTS (SELECT 1 FROM request_approvers a WHERE a.request_id = r.id)
        AND NOT EXISTS (SELECT 1 FROM request_approvers a WHERE a.request_id = r.id AND a.status <> 'approved')
        AND n.machine_user_id > 0
        AND n.employee_code <> ''
      ORDER BY r.id ASC
    `);

    console.log(`Found ${approvedReqs.length} fully-approved attendance requests (#3, #7, #8, #27).`);

    // 3. Load detail tables into maps keyed by request_id
    const [leaves] = await conn.query('SELECT request_id, start_time, end_time, hours, reason FROM leave_registrations');
    const [ots] = await conn.query('SELECT request_id, start_time, end_time, hours, reason FROM overtime_registrations');
    const [tasks] = await conn.query('SELECT request_id, start_time, end_time, hours, reason FROM task_registrations');
    const [lunches] = await conn.query('SELECT request_id, from_date, to_date, reason FROM lunch_stop_requests');

    const groupBy = rows => {
      const map = new Map();
      for (const r of rows) {
        const k = Number(r.request_id);
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(r);
      }
      return map;
    };
    const leaveMap = groupBy(leaves);
    const otMap = groupBy(ots);
    const taskMap = groupBy(tasks);
    const lunchMap = groupBy(lunches);

    // 4. Build rows for ApprovedRequests
    const upsertRows = [];
    const stats = { LEAVE: 0, OT: 0, WORK_CONFIRM: 0, MEAL_CUT: 0 };

    for (const req of approvedReqs) {
      const reqId = Number(req.id);
      const typeId = Number(req.requestType_id);
      const employeeCode = String(req.employeeCode).trim().slice(0, 20);
      const machineUserId = Number(req.machineUserId);
      const approvedBy = (req.lastApproverName || 'Hệ thống DK Request').slice(0, 100);
      const approvedDateObj = req.approval_completed_at || req.lastApprovedAt || req.createAt || new Date();
      const approvedAt = (approvedDateObj instanceof Date ? approvedDateObj : new Date(approvedDateObj))
        .toISOString()
        .slice(0, 19)
        .replace('T', ' ');

      if (typeId === 3) {
        const rows = leaveMap.get(reqId) || [];
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const startDate = formatVnDate(row.start_time);
          const endDate = formatVnDate(row.end_time);
          const leaveType = detectLeaveTypeFromReason(row.reason || req.description);
          const dates = resolveLeaveDates(startDate, endDate, row.hours, leaveType);
          const inStr = formatVnTime(row.start_time);
          const outStr = formatVnTime(row.end_time);

          for (const d of dates) {
            let timeRange = 'FULL_DAY';
            if (dates.length === 1 && row.hours && Number(row.hours) <= 4.5) {
              const startHour = Number(inStr.split(':')[0] || 8);
              timeRange = startHour >= 12 ? 'AFTERNOON' : 'MORNING';
            }
            upsertRows.push([
              `DKREQ-${reqId}-L-${i + 1}-${d}`,
              'LEAVE',
              employeeCode,
              machineUserId,
              d,
              leaveType,
              timeRange,
              0,
              1.5,
              inStr,
              outStr,
              approvedBy,
              `[#${reqId}] ${row.reason || req.requestName || ''}`,
              approvedAt,
            ]);
            stats.LEAVE++;
          }
        }
      } else if (typeId === 7) {
        const rows = otMap.get(reqId) || [];
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const d = formatVnDate(row.start_time);
          if (!d) continue;
          const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
          const otRate = dow === 0 ? 2.0 : 1.5;
          const hours = Math.min(999.99, Math.max(0, Number(row.hours || 0)));
          upsertRows.push([
            `DKREQ-${reqId}-OT-${i + 1}-${d}`,
            'OT',
            employeeCode,
            machineUserId,
            d,
            null,
            null,
            hours,
            otRate,
            formatVnTime(row.start_time),
            formatVnTime(row.end_time),
            approvedBy,
            `[#${reqId}] ${row.reason || req.requestName || ''}`,
            approvedAt,
          ]);
          stats.OT++;
        }
      } else if (typeId === 8) {
        const rows = taskMap.get(reqId) || [];
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const startDate = formatVnDate(row.start_time);
          const endDate = formatVnDate(row.end_time);
          const dates = expandDateRange(startDate, endDate);
          const inStr = formatVnTime(row.start_time);
          const outStr = formatVnTime(row.end_time);
          const workCode = detectWorkConfirmCode(row.reason || req.requestName);

          for (const d of dates) {
            let timeRange = 'FULL_DAY';
            if (dates.length === 1 && row.hours && Number(row.hours) <= 4.5) {
              const startHour = Number(inStr.split(':')[0] || 8);
              timeRange = startHour >= 12 ? 'AFTERNOON' : 'MORNING';
            }
            upsertRows.push([
              `DKREQ-${reqId}-WC-${i + 1}-${d}`,
              'WORK_CONFIRM',
              employeeCode,
              machineUserId,
              d,
              workCode,
              timeRange,
              0,
              1.5,
              inStr,
              outStr,
              approvedBy,
              `[#${reqId}] ${row.reason || req.requestName || ''}`,
              approvedAt,
            ]);
            stats.WORK_CONFIRM++;
          }
        }
      } else if (typeId === 27) {
        const rows = lunchMap.get(reqId) || [];
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const startDate = formatVnDate(row.from_date);
          const endDate = formatVnDate(row.to_date || row.from_date);
          const dates = expandDateRange(startDate, endDate);
          const reasonText = row.reason || req.requestName || 'Đề nghị dừng ăn trưa';

          for (const d of dates) {
            upsertRows.push([
              `DKREQ-${reqId}-MC-${i + 1}-${d}`,
              'MEAL_CUT',
              employeeCode,
              machineUserId,
              d,
              null,
              null,
              0,
              1.5,
              null,
              null,
              approvedBy,
              `[#${reqId}] ${reasonText}`,
              approvedAt,
            ]);
            stats.MEAL_CUT++;
          }
        }
      }
    }

    console.log(`Prepared ${upsertRows.length} daily ApprovedRequests rows:`, stats);

    // 5. Clear previous DKREQ-* rows before batch upserting so corrected/typo dates are removed cleanly
    const [delRes] = await conn.query("DELETE FROM ApprovedRequests WHERE requestId LIKE 'DKREQ-%'");
    console.log(`Cleared ${delRes.affectedRows} previous DKREQ-* rows before fresh sync.`);

    // 6. Batch upsert into ApprovedRequests (500 rows per batch)
    const BATCH = 500;
    let processed = 0;
    for (let i = 0; i < upsertRows.length; i += BATCH) {
      const slice = upsertRows.slice(i, i + BATCH);
      const placeholders = slice.map(() => '(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').join(',');
      await conn.query(
        `INSERT INTO ApprovedRequests (
          requestId, requestType, employeeCode, machineUserId, requestDate,
          leaveType, timeRange, approvedOtHours, otRate,
          confirmedCheckIn, confirmedCheckOut, approvedBy, note, approvedAt
        ) VALUES ${placeholders}
        ON DUPLICATE KEY UPDATE
          requestType = VALUES(requestType),
          employeeCode = VALUES(employeeCode),
          machineUserId = VALUES(machineUserId),
          requestDate = VALUES(requestDate),
          leaveType = VALUES(leaveType),
          timeRange = VALUES(timeRange),
          approvedOtHours = VALUES(approvedOtHours),
          otRate = VALUES(otRate),
          confirmedCheckIn = VALUES(confirmedCheckIn),
          confirmedCheckOut = VALUES(confirmedCheckOut),
          approvedBy = VALUES(approvedBy),
          note = VALUES(note),
          approvedAt = VALUES(approvedAt)`,
        slice.flat()
      );
      processed += slice.length;
    }

    const [[{ totalInDb }]] = await conn.query('SELECT COUNT(*) AS totalInDb FROM ApprovedRequests');
    const [byType] = await conn.query(
      'SELECT requestType, COUNT(*) AS cnt, MIN(requestDate) AS minDate, MAX(requestDate) AS maxDate FROM ApprovedRequests GROUP BY requestType ORDER BY requestType'
    );
    console.log(`\n=== BULK SYNC COMPLETE: ${processed} rows processed, ${totalInDb} total in ApprovedRequests ===`);
    for (const row of byType) {
      console.log(`  ${row.requestType.padEnd(14)} ${String(row.cnt).padStart(6)} days (${formatVnDate(row.minDate)} -> ${formatVnDate(row.maxDate)})`);
    }
  } finally {
    await conn.end();
  }
}

main().catch(err => {
  console.error('[ERROR]', err.message || err);
  process.exit(1);
});
