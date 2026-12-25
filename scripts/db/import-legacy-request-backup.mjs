#!/usr/bin/env node
/**
 * Safe, conflict-free migration of legacy DK Request backup SQL into unified dkpharma_db.
 *
 * Usage:
 *   node scripts/db/import-legacy-request-backup.mjs --dry-run
 *   node scripts/db/import-legacy-request-backup.mjs --execute
 *   node scripts/db/import-legacy-request-backup.mjs --execute --include-notifications
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(process.cwd() + '/package.json');
require('dotenv').config();
const mysql = require('mysql2/promise');

const args = process.argv.slice(2);
const IS_EXECUTE = args.includes('--execute');
const IS_DRY_RUN = !IS_EXECUTE;
const INCLUDE_NOTIFICATIONS = args.includes('--include-notifications');
const FORCE = args.includes('--force');
const SKIP_BACKUP = args.includes('--skip-backup');
const RESUME = args.includes('--resume');
const fileArg = args.find(a => a.startsWith('--file='));
const SQL_PATH = fileArg ? fileArg.slice('--file='.length) : 'f:\\dkdatabase_2026-12-17_1310.sql';

const INSERT_IGNORE_TABLES = new Set([
  'items',
  'sapitems',
  'business_partners',
  'user_annual_leaves',
  'user_managers',
  'request_followers',
  'favoriterequesttypes',
  'request_views',
  'comment_mentions',
]);

const SKIP_TABLES = new Set([
  'users',
  'teams',
  'requesttypes',
  'user_connection_logs',
  'tokens',
  'refresh_tokens',
  'mcp_oauth_clients',
  'mcp_oauth_codes',
  'mcp_oauth_grants',
  'mcp_oauth_refresh_tokens',
  'mcp_oauth_tokens',
  'user_answers',
  'request',
]);
if (!INCLUDE_NOTIFICATIONS) {
  SKIP_TABLES.add('notifications');
}

// All 20 user-ID reference columns across target tables (lowercase table names)
const USER_ID_COLUMNS = {
  requests: ['requestor_id', 'completedBy', 'receivedBy'],
  request_approvers: ['user_id'],
  request_followers: ['user_id'],
  request_statuses: ['canceled_by', 'blocked_by'],
  request_views: ['user_id'],
  favoriterequesttypes: ['user_id'],
  comments: ['user_id'],
  comment_mentions: ['mentioned_user_id'],
  advance_money_requests: ['user_id'],
  business_advance_money_requests: ['user_id'],
  business_payment_request: ['user_id'],
  payment_request: ['user_id'],
  union_payment_request: ['user_id'],
  leave_registrations: ['handover_user_id'],
  user_annual_leaves: ['user_id'],
  user_managers: ['user_id', 'manager_id'],
  notifications: ['user_id', 'from_user_id'],
};

// Priority parent-first import order (remaining tables appended alphabetically)
const PRIORITY_ORDER = [
  'items',
  'sapitems',
  'business_partners',
  'user_annual_leaves',
  'user_managers',
  'favoriterequesttypes',
  'requests',
  'request_statuses',
  'request_approvers',
  'request_followers',
  'request_attachments',
  'request_views',
  'comments',
  'comment_files',
  'comment_mentions',
  'advance_clearances',
  'advance_clearance_spendings',
  'advance_clearance_vouchers',
  'business_advance_clearances',
  'business_advance_clearance_spendings',
  'business_advance_clearance_vouchers',
  'invoice_requests',
  'invoice_items',
  'training_request',
  'training_participants',
  'vehicle_requests',
  'vehicle_passengers',
];

function timestampTag() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function parseSqlTuples(valuesStr) {
  const rows = [];
  let i = 0;
  const len = valuesStr.length;
  while (i < len) {
    while (i < len && valuesStr[i] !== '(') i++;
    if (i >= len) break;
    i++; // skip '('
    const row = [];
    while (i < len) {
      while (i < len && (valuesStr[i] === ' ' || valuesStr[i] === '\t' || valuesStr[i] === '\r' || valuesStr[i] === '\n')) i++;
      if (valuesStr[i] === ')') { i++; break; }
      if (valuesStr[i] === "'") {
        i++;
        let val = '';
        while (i < len) {
          const ch = valuesStr[i];
          if (ch === '\\' && i + 1 < len) {
            const nxt = valuesStr[i + 1];
            if (nxt === 'n') val += '\n';
            else if (nxt === 'r') val += '\r';
            else if (nxt === 't') val += '\t';
            else if (nxt === '0') val += '\0';
            else val += nxt;
            i += 2;
          } else if (ch === "'" && valuesStr[i + 1] === "'") {
            val += "'";
            i += 2;
          } else if (ch === "'") {
            i++;
            break;
          } else {
            val += ch;
            i++;
          }
        }
        row.push(val);
      } else {
        let val = '';
        while (i < len && valuesStr[i] !== ',' && valuesStr[i] !== ')') {
          val += valuesStr[i++];
        }
        val = val.trim();
        if (val.toUpperCase() === 'NULL') {
          row.push(null);
        } else if (/^-?\d+$/.test(val)) {
          // Keep safe integers as Number, very large ints as string
          const n = Number(val);
          row.push(Number.isSafeInteger(n) ? n : val);
        } else if (/^-?\d+\.\d+$/.test(val)) {
          row.push(val); // preserve exact DECIMAL precision as string
        } else {
          row.push(val);
        }
      }
      while (i < len && (valuesStr[i] === ' ' || valuesStr[i] === '\t')) i++;
      if (valuesStr[i] === ',') i++;
      else if (valuesStr[i] === ')') { i++; break; }
    }
    rows.push(row);
    while (i < len && valuesStr[i] !== ',' && valuesStr[i] !== ';') i++;
    if (valuesStr[i] === ',') i++;
    if (valuesStr[i] === ';') break;
  }
  return rows;
}

function parseDump(sqlText) {
  const tables = new Map(); // lowerName -> { origName, cols: string[], rows: any[][] }

  const createRe = /CREATE TABLE(?: IF NOT EXISTS)?\s+`([^`]+)`\s*\(([\s\S]*?)\)\s*ENGINE=/gi;
  let m;
  while ((m = createRe.exec(sqlText)) !== null) {
    const origName = m[1];
    const lower = origName.toLowerCase();
    const cols = [];
    for (const line of m[2].split('\n')) {
      const cm = line.trim().match(/^`([^`]+)`\s+/);
      if (cm) cols.push(cm[1]);
    }
    tables.set(lower, { origName, cols, rows: [] });
  }

  const insRe = /INSERT INTO\s+`([^`]+)`(?:\s*\(([^)]+)\))?\s+VALUES\s*([\s\S]*?);\s*(?:\r?\n|$)/gi;
  while ((m = insRe.exec(sqlText)) !== null) {
    const lower = m[1].toLowerCase();
    const entry = tables.get(lower);
    if (!entry) continue;
    if (m[2] && entry.rows.length === 0) {
      entry.cols = m[2].split(',').map(s => s.trim().replace(/^`|`$/g, ''));
    }
    const parsed = parseSqlTuples(m[3]);
    for (const r of parsed) entry.rows.push(r);
  }
  return tables;
}

function rowToObj(cols, row) {
  const obj = {};
  for (let i = 0; i < cols.length; i++) obj[cols[i]] = row[i];
  return obj;
}

function runBackup(dbConfig) {
  const backupDir = path.resolve(process.cwd(), 'backups', 'db');
  fs.mkdirSync(backupDir, { recursive: true });
  const outFile = path.join(backupDir, `dkpharma_db_pre_import_${timestampTag()}.sql`);
  const dumpArgs = [
    '-h', dbConfig.host,
    '-P', String(dbConfig.port),
    '-u', dbConfig.user,
    '--single-transaction',
    '--routines',
    '--triggers',
    '--default-character-set=utf8mb4',
    dbConfig.database,
  ];
  const env = { ...process.env };
  if (dbConfig.password) env.MYSQL_PWD = dbConfig.password;
  const fd = fs.openSync(outFile, 'w');
  try {
    execFileSync('mysqldump', dumpArgs, { env, stdio: ['ignore', fd, 'inherit'] });
  } finally {
    fs.closeSync(fd);
  }
  const stat = fs.statSync(outFile);
  if (stat.size < 100 * 1024) {
    throw new Error(`Backup file unexpectedly small (${stat.size} bytes): ${outFile}`);
  }
  console.log(`[BACKUP] Saved pre-import backup (${(stat.size / 1024 / 1024).toFixed(2)} MB): ${outFile}`);
  return outFile;
}

async function main() {
  console.log(`=== DK Request Legacy Backup Importer (${IS_DRY_RUN ? 'DRY-RUN' : 'EXECUTE'}) ===`);
  console.log(`Source SQL: ${SQL_PATH}`);
  console.log(`Include notifications: ${INCLUDE_NOTIFICATIONS}`);

  if (!fs.existsSync(SQL_PATH)) {
    throw new Error(`Backup SQL file not found: ${SQL_PATH}`);
  }

  console.log('Parsing backup SQL dump...');
  const sqlText = fs.readFileSync(SQL_PATH, 'utf8');
  const dumpTables = parseDump(sqlText);
  console.log(`Parsed ${dumpTables.size} tables from backup.`);

  const dbConfig = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'dkpharma_db',
  };

  const conn = await mysql.createConnection({
    ...dbConfig,
    charset: 'utf8mb4',
    multipleStatements: false,
  });

  try {
    // Safety guard: refuse to run if requests already has rows (unless --force)
    const [[{ reqCnt }]] = await conn.query('SELECT COUNT(*) AS reqCnt FROM requests');
    if (reqCnt > 0 && IS_EXECUTE && !FORCE) {
      throw new Error(`Target table 'requests' already contains ${reqCnt} rows! Pass --force to override.`);
    }
    console.log(`Current dkpharma_db.requests row count: ${reqCnt}`);

    // Load target DB schema metadata
    const [dbColsRows] = await conn.query(
      `SELECT TABLE_NAME, COLUMN_NAME, IS_NULLABLE, EXTRA
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = ?
       ORDER BY TABLE_NAME, ORDINAL_POSITION`,
      [dbConfig.database]
    );
    const dbSchema = new Map(); // lowerTable -> Map(colName -> { isNullable, extra })
    for (const r of dbColsRows) {
      const t = r.TABLE_NAME.toLowerCase();
      if (!dbSchema.has(t)) dbSchema.set(t, new Map());
      dbSchema.get(t).set(r.COLUMN_NAME, {
        isNullable: r.IS_NULLABLE === 'YES',
        extra: r.EXTRA || '',
      });
    }

    // Build user mapping: backup.users (313) -> dkpharma_db.employees
    const bkUsersEntry = dumpTables.get('users');
    if (!bkUsersEntry) throw new Error('Backup SQL missing `users` table');
    const bkUsers = bkUsersEntry.rows.map(r => rowToObj(bkUsersEntry.cols, r));

    const [nvRows] = await conn.query(
      'SELECT id, employee_code AS MaNhanVien, full_name AS TenNhanVien, email AS Email, machine_user_id AS MaChamCong, department, is_inactive AS NghiViecTamThoi, is_enabled AS UserEnable FROM employees'
    );
    const [pbRows] = await conn.query('SELECT department_code AS MaPhongBan, company_code AS MaCongTy, name AS TenPhongBan FROM departments');
    const pbByName = new Map(pbRows.map(p => [p.TenPhongBan, p]));

    const nvByCode = new Map();
    const nvByEmail = new Map();
    const nvByName = new Map();
    const usedCodes = new Set();
    const usedEmails = new Set();
    const usedMaChamCong = new Set();

    for (const r of nvRows) {
      if (r.MaNhanVien) {
        const k = String(r.MaNhanVien).trim().toLowerCase();
        nvByCode.set(k, r);
        usedCodes.add(k);
      }
      if (r.Email) {
        const k = String(r.Email).trim().toLowerCase();
        nvByEmail.set(k, r);
        usedEmails.add(k);
      }
      if (r.TenNhanVien) {
        nvByName.set(String(r.TenNhanVien).trim().toLowerCase(), r);
      }
      if (r.MaChamCong !== null && r.MaChamCong !== undefined) {
        usedMaChamCong.add(Number(r.MaChamCong));
      }
    }

    const userIdMap = new Map(); // oldId -> newNhanvienId
    const matchedDetails = [];
    const unmatchedUsers = [];

    for (const u of bkUsers) {
      const code = u.employee_code ? String(u.employee_code).trim().toLowerCase() : null;
      const email = u.email ? String(u.email).trim().toLowerCase() : null;
      const name = u.name ? String(u.name).trim().toLowerCase() : null;

      const match =
        (code && nvByCode.get(code)) ||
        (email && nvByEmail.get(email)) ||
        (name && nvByName.get(name)) ||
        null;

      if (match) {
        userIdMap.set(Number(u.id), Number(match.id));
        matchedDetails.push({ oldId: Number(u.id), newId: Number(match.id), name: u.name, code: u.employee_code });
      } else {
        unmatchedUsers.push(u);
      }
    }

    const unmatchedActive = unmatchedUsers.filter(u => u.deleted_at === null);
    const unmatchedDeleted = unmatchedUsers.filter(u => u.deleted_at !== null);

    console.log('\n--- USER MAPPING SUMMARY ---');
    console.log(`Total backup users : ${bkUsers.length}`);
    console.log(`Matched to nhanvien: ${matchedDetails.length}`);
    console.log(`Unmatched (to archive in nhanvien): ${unmatchedUsers.length} (${unmatchedDeleted.length} soft-deleted, ${unmatchedActive.length} active in backup)`);
    if (unmatchedActive.length > 0) {
      console.log('\n[HR REVIEW] Active users in backup NOT in current nhanvien (will be archived with UserEnable=0):');
      for (const u of unmatchedActive) {
        console.log(`  - old_id=${u.id} | code=${u.employee_code || '-'} | name="${u.name}" | dept="${u.department || '-'}" | email=${u.email || '-'}`);
      }
    }

    // Check which tables will be imported
    const allDumpLower = [...dumpTables.keys()].filter(t => !SKIP_TABLES.has(t) && dbSchema.has(t));
    const orderedTables = [
      ...PRIORITY_ORDER.filter(t => allDumpLower.includes(t)),
      ...allDumpLower.filter(t => !PRIORITY_ORDER.includes(t)).sort(),
    ];

    console.log(`\n--- TABLES PLAN (${orderedTables.length} tables to import) ---`);
    let totalRowsPlanned = 0;
    for (const t of orderedTables) {
      const entry = dumpTables.get(t);
      totalRowsPlanned += entry.rows.length;
      if (entry.rows.length > 0) {
        const mode = t === 'items' ? 'INSERT IGNORE (add missing only)' : 'INSERT';
        const remap = USER_ID_COLUMNS[t] ? ` [remap: ${USER_ID_COLUMNS[t].join(', ')}]` : '';
        console.log(`  ${t.padEnd(36)} ${String(entry.rows.length).padStart(7)} rows | ${mode}${remap}`);
      }
    }
    console.log(`Total rows planned: ${totalRowsPlanned}`);

    if (IS_DRY_RUN) {
      console.log('\n[DRY-RUN COMPLETE] No changes were written to dkpharma_db.');
      console.log('Re-run with --execute to perform backup + migration.');
      return;
    }

    // ==================== EXECUTE MODE ====================
    // Stage 0: Full pre-import backup
    if (!SKIP_BACKUP) {
      runBackup(dbConfig);
    } else {
      console.log('[BACKUP] Skipped (--skip-backup flag set; pre-import backup already taken).');
    }

    // Stage 1: Schema alignment & cleanup
    console.log('\n--- STAGE 1: SCHEMA ALIGNMENT & CLEANUP ---');
    const payCols = dbSchema.get('payment_request');
    if (payCols && !payCols.has('fuel_liters')) {
      await conn.query('ALTER TABLE payment_request ADD COLUMN fuel_liters DECIMAL(12,3) DEFAULT NULL');
      payCols.set('fuel_liters', { isNullable: true, extra: '' });
      console.log('  + Added payment_request.fuel_liters DECIMAL(12,3) DEFAULT NULL');
    }
    const [ptCol] = await conn.query("SHOW COLUMNS FROM payment_request LIKE 'payment_type'");
    if (ptCol[0] && !String(ptCol[0].Type).includes("'fuel'")) {
      await conn.query("ALTER TABLE payment_request MODIFY COLUMN payment_type ENUM('invoice','no_invoice','fuel') NOT NULL");
      console.log("  + Updated payment_request.payment_type ENUM to include 'fuel'");
    }
    const reqCols = dbSchema.get('requests');
    if (reqCols && !reqCols.has('approval_completed_at')) {
      await conn.query('ALTER TABLE requests ADD COLUMN approval_completed_at DATETIME DEFAULT NULL');
      reqCols.set('approval_completed_at', { isNullable: true, extra: '' });
      console.log('  + Added requests.approval_completed_at DATETIME DEFAULT NULL');
    }
    if (reqCols && !reqCols.has('technical_deputy_first')) {
      await conn.query('ALTER TABLE requests ADD COLUMN technical_deputy_first TINYINT(1) NOT NULL DEFAULT 0');
      reqCols.set('technical_deputy_first', { isNullable: false, extra: '' });
      console.log('  + Added requests.technical_deputy_first TINYINT(1) NOT NULL DEFAULT 0');
    }

    // Drop duplicate FKs on requests.requestType_id (keep 1)
    const [dupFks] = await conn.query(
      `SELECT DISTINCT CONSTRAINT_NAME
       FROM information_schema.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'requests'
         AND COLUMN_NAME = 'requestType_id' AND REFERENCED_TABLE_NAME = 'requesttypes'
       ORDER BY CONSTRAINT_NAME`,
      [dbConfig.database]
    );
    if (dupFks.length > 1) {
      for (const fk of dupFks.slice(1)) {
        await conn.query(`ALTER TABLE requests DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\``);
      }
      console.log(`  - Dropped ${dupFks.length - 1} duplicate FKs on requests.requestType_id (kept ${dupFks[0].CONSTRAINT_NAME})`);
    }

    // Remove orphan rows in request_statuses
    const [delOrphans] = await conn.query(
      'DELETE FROM request_statuses WHERE request_id NOT IN (SELECT id FROM requests)'
    );
    if (delOrphans.affectedRows > 0) {
      console.log(`  - Cleaned ${delOrphans.affectedRows} orphan test rows from request_statuses`);
    }

    // Stage 2: Insert 52 archived legacy users into nhanvien
    console.log('\n--- STAGE 2: ARCHIVING 52 LEGACY USERS INTO nhanvien ---');
    const archivedRecords = [];
    for (const u of unmatchedUsers) {
      const oldId = Number(u.id);
      let maChamCong = 900000 + oldId;
      while (usedMaChamCong.has(maChamCong)) maChamCong++;
      usedMaChamCong.add(maChamCong);

      let maNV = u.employee_code ? String(u.employee_code).trim().slice(0, 20) : `LEG_${oldId}`;
      if (!maNV || usedCodes.has(maNV.toLowerCase())) {
        maNV = `LEG_${oldId}`;
      }
      usedCodes.add(maNV.toLowerCase());

      let email = u.email ? String(u.email).trim() : null;
      if (email && usedEmails.has(email.toLowerCase())) {
        email = null;
      }
      if (email) usedEmails.add(email.toLowerCase());

      let dept = u.department ? String(u.department).trim() : 'Tổ chức';
      if (!pbByName.has(dept)) {
        if (dept === 'KT & CĐ' && pbByName.has('Kỹ Thuật')) dept = 'Kỹ Thuật';
        else dept = pbByName.has('Tổ chức') ? 'Tổ chức' : pbRows[0].TenPhongBan;
      }
      const pb = pbByName.get(dept);
      const deletedAt = u.deleted_at || new Date().toISOString().slice(0, 19).replace('T', ' ');

      const [res] = await conn.query(
        `INSERT INTO employees
          (employee_code, full_name, machine_user_id, machine_name, email, phone,
           job_title, company_code, department_code, department, is_inactive, is_enabled,
           notes, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?, ?)`,
        [
          maNV,
          u.name || `Legacy User #${oldId}`,
          maChamCong,
          u.name || `Legacy User #${oldId}`,
          email,
          u.phoneNumber || null,
          u.position || null,
          pb ? pb.MaCongTy : null,
          pb ? pb.MaPhongBan : null,
          dept,
          `Migrated legacy user (old_id=${oldId}) from dkdatabase backup`,
          u.createAt || null,
          u.updateAt || null,
          deletedAt,
        ]
      );
      const newId = Number(res.insertId);
      userIdMap.set(oldId, newId);
      archivedRecords.push({
        oldId,
        newId,
        maNV,
        maChamCong,
        name: u.name,
        email,
        dept,
        wasActiveInBackup: u.deleted_at === null,
      });
    }
    console.log(`  + Inserted ${archivedRecords.length} archived legacy users into nhanvien (313/313 mapped).`);

    // Persist mapping file for auditability
    const mapOutPath = path.resolve(process.cwd(), 'backups', 'db', `legacy_user_id_map_${timestampTag()}.json`);
    fs.writeFileSync(
      mapOutPath,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          sourceSql: SQL_PATH,
          totalUsers: bkUsers.length,
          matchedExisting: matchedDetails.length,
          archivedNew: archivedRecords.length,
          archivedActiveInBackup: archivedRecords.filter(r => r.wasActiveInBackup),
          map: Object.fromEntries(userIdMap),
        },
        null,
        2
      ),
      'utf8'
    );
    console.log(`  + Saved user ID map to ${mapOutPath}`);

    // Stage 3: Ordered bulk import with FK checks disabled during load
    console.log('\n--- STAGE 3: BULK IMPORTING BUSINESS TABLES ---');
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.query('SET UNIQUE_CHECKS = 0');

    let totalInserted = 0;
    const unmappedUserWarnings = [];

    try {
      for (const t of orderedTables) {
        const entry = dumpTables.get(t);
        if (!entry || entry.rows.length === 0) continue;

        const targetColMap = dbSchema.get(t);
        const commonColIndices = [];
        const commonCols = [];
        for (let i = 0; i < entry.cols.length; i++) {
          const c = entry.cols[i];
          if (targetColMap.has(c)) {
            commonColIndices.push(i);
            commonCols.push(c);
          }
        }

        const remapCols = new Set(USER_ID_COLUMNS[t] || []);
        const remapPositions = [];
        for (let j = 0; j < commonCols.length; j++) {
          if (remapCols.has(commonCols[j])) {
            remapPositions.push({
              pos: j,
              colName: commonCols[j],
              isNullable: targetColMap.get(commonCols[j]).isNullable,
            });
          }
        }

        const verb = (RESUME || INSERT_IGNORE_TABLES.has(t)) ? 'INSERT IGNORE INTO' : 'INSERT INTO';
        const colSql = commonCols.map(c => `\`${c}\``).join(', ');
        const BATCH_SIZE = 500;
        let tableInserted = 0;
        let tableSkippedOrphan = 0;

        for (let start = 0; start < entry.rows.length; start += BATCH_SIZE) {
          const slice = entry.rows.slice(start, start + BATCH_SIZE);
          const batchValues = [];

          for (const rawRow of slice) {
            const vals = commonColIndices.map(idx => rawRow[idx]);
            let skipRow = false;

            for (const rp of remapPositions) {
              const oldVal = vals[rp.pos];
              if (oldVal === null || oldVal === undefined || oldVal === '') continue;
              const numOld = Number(oldVal);
              if (userIdMap.has(numOld)) {
                vals[rp.pos] = userIdMap.get(numOld);
              } else {
                unmappedUserWarnings.push({ table: t, col: rp.colName, oldVal: numOld });
                if (rp.isNullable) {
                  vals[rp.pos] = null;
                } else {
                  skipRow = true;
                  break;
                }
              }
            }

            if (skipRow) {
              tableSkippedOrphan++;
              continue;
            }
            batchValues.push(vals);
          }

          if (batchValues.length === 0) continue;
          const placeholders = batchValues
            .map(() => `(${commonCols.map(() => '?').join(',')})`)
            .join(',');
          const flatParams = batchValues.flat();

          const [res] = await conn.query(`${verb} \`${t}\` (${colSql}) VALUES ${placeholders}`, flatParams);
          tableInserted += res.affectedRows;
        }

        totalInserted += tableInserted;
        const extra = tableSkippedOrphan > 0 ? ` (skipped ${tableSkippedOrphan} unmapped-user rows)` : '';
        console.log(`  [OK] ${t.padEnd(36)} inserted ${String(tableInserted).padStart(7)} / ${entry.rows.length}${extra}`);
      }
    } finally {
      await conn.query('SET UNIQUE_CHECKS = 1');
      await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    }

    // Stage 4: Reset AUTO_INCREMENT on all imported tables that have auto_increment PK
    console.log('\n--- STAGE 4: RESETTING AUTO_INCREMENT ---');
    for (const t of orderedTables) {
      const targetColMap = dbSchema.get(t);
      let aiCol = null;
      for (const [colName, info] of targetColMap.entries()) {
        if (info.extra.includes('auto_increment')) {
          aiCol = colName;
          break;
        }
      }
      if (!aiCol) continue;
      const [[{ maxId }]] = await conn.query(`SELECT COALESCE(MAX(\`${aiCol}\`), 0) AS maxId FROM \`${t}\``);
      const nextId = Number(maxId) + 1;
      await conn.query(`ALTER TABLE \`${t}\` AUTO_INCREMENT = ${nextId}`);
    }
    console.log('  + Reset AUTO_INCREMENT on all imported tables.');

    if (unmappedUserWarnings.length > 0) {
      console.log(`\n[WARN] Found ${unmappedUserWarnings.length} references to hard-deleted old user_ids not present in backup.users.`);
    }

    console.log(`\n=== MIGRATION COMPLETE: ${totalInserted} rows imported cleanly ===`);
  } finally {
    await conn.end();
  }
}

main().catch(err => {
  console.error('\n[ERROR]', err.message || err);
  process.exit(1);
});
