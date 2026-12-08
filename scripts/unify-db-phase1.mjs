import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import mysql from 'mysql2/promise';

const HOST = process.env.MYSQL_HOST || process.env.DB_HOST || '127.0.0.1';
const PORT = String(process.env.MYSQL_PORT || process.env.DB_PORT || '3306');
const USER = process.env.MYSQL_USER || process.env.DB_USER || 'root';
const PASSWORD = process.env.MYSQL_PASSWORD ?? process.env.DB_PASSWORD ?? '';

const SRC_ATT_DB = process.env.SOURCE_ATTENDANCE_DB || 'mitacosql';
const SRC_REQ_DB = process.env.SOURCE_REQUEST_DB || 'dkdatabase';
const TARGET_DB = process.env.TARGET_UNIFIED_DB || 'dkpharma_db';
const RECREATE = process.argv.includes('--recreate');

function stamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function runMysqlTool(bin, args, inputBuffer = null) {
  const res = spawnSync(bin, args, {
    env: { ...process.env, MYSQL_PWD: PASSWORD },
    input: inputBuffer ?? undefined,
    maxBuffer: 512 * 1024 * 1024,
  });
  if (res.error) throw res.error;
  if (res.status !== 0) {
    const errText = res.stderr ? res.stderr.toString('utf8') : `Exit code ${res.status}`;
    throw new Error(`${bin} failed: ${errText}`);
  }
  return res.stdout;
}

function sanitizeDumpForTargetDb(sqlText, srcDbName) {
  let out = sqlText;
  // Loại bỏ DEFINER cứng và thay tên DB nguồn nếu có trong View/Routine
  out = out.replace(/DEFINER=`[^`]+`@`[^`]+`\s*/g, '');
  out = out.replace(new RegExp('`' + srcDbName + '`\\.', 'g'), '`' + TARGET_DB + '`.');
  return `SET FOREIGN_KEY_CHECKS=0;\nSET SQL_MODE='NO_AUTO_VALUE_ON_ZERO';\n${out}\nSET FOREIGN_KEY_CHECKS=1;\n`;
}

async function main() {
  const backupDir = join(process.cwd(), 'data', 'db-backups');
  mkdirSync(backupDir, { recursive: true });
  const ts = stamp();

  console.log(`=== PHASE 1: UNIFY DATABASE (${SRC_ATT_DB} + ${SRC_REQ_DB} -> ${TARGET_DB}) ===`);
  console.log(`Host: ${HOST}:${PORT} | User: ${USER}`);

  // 1. Dump backups (read-only on source DBs)
  const attBackupFile = join(backupDir, `backup_${SRC_ATT_DB}_${ts}.sql`);
  const reqBackupFile = join(backupDir, `backup_${SRC_REQ_DB}_${ts}.sql`);

  const commonDumpArgs = [
    `-h${HOST}`,
    `-P${PORT}`,
    `-u${USER}`,
    '--single-transaction',
    '--routines',
    '--triggers',
    '--hex-blob',
    '--set-gtid-purged=OFF',
    '--default-character-set=utf8mb4',
  ];

  console.log(`[1/5] Backing up ${SRC_ATT_DB} -> ${attBackupFile}`);
  const attDumpBuf = runMysqlTool('mysqldump', [...commonDumpArgs, SRC_ATT_DB]);
  writeFileSync(attBackupFile, attDumpBuf);
  console.log(`      Saved ${(attDumpBuf.length / 1024 / 1024).toFixed(2)} MB`);

  console.log(`[1/5] Backing up ${SRC_REQ_DB} -> ${reqBackupFile}`);
  const reqDumpBuf = runMysqlTool('mysqldump', [...commonDumpArgs, SRC_REQ_DB]);
  writeFileSync(reqBackupFile, reqDumpBuf);
  console.log(`      Saved ${(reqDumpBuf.length / 1024 / 1024).toFixed(2)} MB`);

  // 2. Create target DB
  const conn = await mysql.createConnection({
    host: HOST,
    port: Number(PORT),
    user: USER,
    password: PASSWORD,
    multipleStatements: true,
  });

  const [existing] = await conn.query(
    `SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?`,
    [TARGET_DB],
  );
  if (existing.length > 0) {
    if (!RECREATE) {
      throw new Error(
        `Database '${TARGET_DB}' đã tồn tại! Nếu muốn tạo lại từ đầu, chạy kèm cờ --recreate.`,
      );
    }
    console.log(`[2/5] Dropping existing ${TARGET_DB} (--recreate)...`);
    await conn.query(`DROP DATABASE \`${TARGET_DB}\``);
  }

  console.log(`[2/5] Creating database ${TARGET_DB} (utf8mb4_unicode_ci)...`);
  await conn.query(
    `CREATE DATABASE \`${TARGET_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );

  // 3. Import both dumps into TARGET_DB
  const mysqlArgs = [`-h${HOST}`, `-P${PORT}`, `-u${USER}`, '--default-character-set=utf8mb4', TARGET_DB];

  console.log(`[3/5] Importing ${SRC_ATT_DB} into ${TARGET_DB}...`);
  const attSanitized = sanitizeDumpForTargetDb(readFileSync(attBackupFile, 'utf8'), SRC_ATT_DB);
  runMysqlTool('mysql', mysqlArgs, Buffer.from(attSanitized, 'utf8'));

  console.log(`[3/5] Importing ${SRC_REQ_DB} into ${TARGET_DB}...`);
  const reqSanitized = sanitizeDumpForTargetDb(readFileSync(reqBackupFile, 'utf8'), SRC_REQ_DB);
  runMysqlTool('mysql', mysqlArgs, Buffer.from(reqSanitized, 'utf8'));

  // 4. Normalize all base tables to utf8mb4_unicode_ci
  console.log(`[4/5] Normalizing table collations in ${TARGET_DB} to utf8mb4_unicode_ci...`);
  const [nonUnicodeTables] = await conn.query(
    `SELECT TABLE_NAME, TABLE_COLLATION
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE' AND TABLE_COLLATION <> 'utf8mb4_unicode_ci'
     ORDER BY TABLE_NAME`,
    [TARGET_DB],
  );

  await conn.query('SET FOREIGN_KEY_CHECKS = 0');
  let converted = 0;
  for (const row of nonUnicodeTables) {
    await conn.query(
      `ALTER TABLE \`${TARGET_DB}\`.\`${row.TABLE_NAME}\` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    converted += 1;
  }
  await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  console.log(`      Converted ${converted} tables to utf8mb4_unicode_ci.`);

  // 5. Verification audit
  console.log(`[5/5] Verifying schema & exact row counts...`);
  const [[srcAttStats]] = await conn.query(
    `SELECT
       SUM(TABLE_TYPE = 'BASE TABLE') AS tables,
       SUM(TABLE_TYPE = 'VIEW') AS views
     FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`,
    [SRC_ATT_DB],
  );
  const [[srcReqStats]] = await conn.query(
    `SELECT
       SUM(TABLE_TYPE = 'BASE TABLE') AS tables,
       SUM(TABLE_TYPE = 'VIEW') AS views
     FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`,
    [SRC_REQ_DB],
  );
  const [[tgtStats]] = await conn.query(
    `SELECT
       SUM(TABLE_TYPE = 'BASE TABLE') AS tables,
       SUM(TABLE_TYPE = 'VIEW') AS views
     FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`,
    [TARGET_DB],
  );
  const [[remainingMismatch]] = await conn.query(
    `SELECT COUNT(*) AS c
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE' AND TABLE_COLLATION <> 'utf8mb4_unicode_ci'`,
    [TARGET_DB],
  );

  console.log(
    `      Expected: ${Number(srcAttStats.tables) + Number(srcReqStats.tables)} tables, ${Number(srcAttStats.views) + Number(srcReqStats.views)} views`,
  );
  console.log(`      Actual  : ${tgtStats.tables} tables, ${tgtStats.views} views`);
  console.log(`      Collation mismatches remaining: ${remainingMismatch.c}`);

  const checkPairs = [
    [SRC_ATT_DB, 'nhanvien'],
    [SRC_ATT_DB, 'phongban'],
    [SRC_ATT_DB, 'checkinout'],
    [SRC_ATT_DB, 'att_payroll_salaries'],
    [SRC_ATT_DB, 'att_meal_daily_records'],
    [SRC_ATT_DB, 'att_locations'],
    [SRC_REQ_DB, 'users'],
    [SRC_REQ_DB, 'teams'],
    [SRC_REQ_DB, 'requesttypes'],
    [SRC_REQ_DB, 'approval_workflows'],
    [SRC_REQ_DB, 'items'],
    [SRC_REQ_DB, 'roles'],
    [SRC_REQ_DB, 'permissions'],
    [SRC_REQ_DB, 'audit_logs'],
  ];

  let allMatch = true;
  for (const [srcDb, tbl] of checkPairs) {
    const [[r1]] = await conn.query(`SELECT COUNT(*) AS c FROM \`${srcDb}\`.\`${tbl}\``);
    const [[r2]] = await conn.query(`SELECT COUNT(*) AS c FROM \`${TARGET_DB}\`.\`${tbl}\``);
    const ok = Number(r1.c) === Number(r2.c);
    if (!ok) allMatch = false;
    console.log(`      ${ok ? 'OK' : 'MISMATCH'} | ${tbl}: ${srcDb}=${r1.c} vs ${TARGET_DB}=${r2.c}`);
  }

  for (const vw of ['vw_chamcong_hrm', 'vw_nhanvien_hrm']) {
    const [[vr]] = await conn.query(`SELECT COUNT(*) AS c FROM \`${TARGET_DB}\`.\`${vw}\``);
    console.log(`      VIEW OK | ${vw}: ${vr.c} rows`);
  }

  await conn.end();
  if (!allMatch) {
    throw new Error('Row count mismatch detected!');
  }
  console.log('=== PHASE 1 COMPLETED 100% CLEANLY! ===');
}

main().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
