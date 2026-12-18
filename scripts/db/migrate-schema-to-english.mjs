#!/usr/bin/env node
/**
 * Standardize the 8 legacy Vietnamese Mitaco tables + columns + 2 views in dkpharma_db
 * to clean English snake_case.
 *
 * Usage:
 *   node scripts/db/migrate-schema-to-english.mjs --dry-run
 *   node scripts/db/migrate-schema-to-english.mjs --execute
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

const TABLE_RENAMES = [
  ['congty', 'companies'],
  ['khuvuc', 'areas'],
  ['phongban', 'departments'],
  ['chucvu', 'job_titles'],
  ['nhanvien', 'employees'],
  ['maychamcong', 'attendance_devices'],
  ['checkinout', 'attendance_logs'],
  ['checkinouttemp', 'attendance_logs_temp'],
];

const COLUMN_RENAMES = {
  companies: [
    ['MaCongTy', 'company_code'],
    ['TenCongTy', 'name'],
    ['DiaChi', 'address'],
    ['DienThoai', 'phone'],
    ['Fax', 'fax'],
    ['MaSoThue', 'tax_code'],
    ['Website', 'website'],
    ['Email', 'email'],
    ['Logo', 'logo_url'],
  ],
  areas: [
    ['MaKhuVuc', 'area_code'],
    ['MaCongTy', 'company_code'],
    ['TenKhuVuc', 'name'],
    ['DiaChiKhuVuc', 'address'],
    ['NguoiLienHe', 'contact_person'],
    ['DienThoaiLienHe', 'contact_phone'],
  ],
  departments: [
    ['MaPhongBan', 'department_code'],
    ['MaCongTy', 'company_code'],
    ['MaKhuVuc', 'area_code'],
    ['TenPhongBan', 'name'],
    ['SoTienSanLuong', 'piecework_amount'],
    ['team_leader', 'team_leader_id'],
  ],
  job_titles: [
    ['MaChucVu', 'job_title_code'],
    ['MaCongTy', 'company_code'],
    ['MaKhuVuc', 'area_code'],
    ['MaPhongBan', 'department_code'],
    ['TenChucVu', 'name'],
  ],
  employees: [
    ['MaNhanVien', 'employee_code'],
    ['TenNhanVien', 'full_name'],
    ['MaChamCong', 'machine_user_id'],
    ['TenChamCong', 'machine_name'],
    ['MaThe', 'card_code'],
    ['UserPassWord', 'device_password'],
    ['PhanQuyen', 'device_privilege'],
    ['UserEnable', 'is_enabled'],
    ['GioiTinh', 'gender_code'],
    ['NgayVaoLamViec', 'hire_date'],
    ['ChucVu', 'job_title'],
    ['NgaySinh', 'birth_date'],
    ['NoiSinh', 'birth_place'],
    ['LoaiNhanVien', 'employee_type'],
    ['NgayKyHopDong', 'contract_signed_date'],
    ['ThoiHanHopDong', 'contract_term'],
    ['CMND', 'national_id'],
    ['NgayCap', 'national_id_date'],
    ['NoiCap', 'national_id_place'],
    ['DienThoaiLienHe', 'phone'],
    ['Email', 'email'],
    ['NgayPhep', 'annual_leave_days'],
    ['HinhAnh', 'photo_url'],
    ['TienLuong', 'base_salary'],
    ['LuongHopDong', 'contract_salary'],
    ['DanToc', 'ethnicity'],
    ['QuocTich', 'nationality'],
    ['TrinhDo', 'education_level'],
    ['Skype', 'skype'],
    ['Yahoo', 'yahoo'],
    ['Facebook', 'facebook'],
    ['MaCongTy', 'company_code'],
    ['MaKhuVuc', 'area_code'],
    ['MaPhongBan', 'department_code'],
    ['MaChucVu', 'job_title_code'],
    ['PassWord', 'password_hash'],
    ['DangThamGiaBaoHiem', 'has_social_insurance'],
    ['NghiViecTamThoi', 'is_inactive'],
    ['TinhLuongTheo', 'salary_mode'],
    ['SanPhamOrCongDoan', 'piecework_mode'],
    ['NhanVienMoi', 'is_new_employee'],
    ['GhiChu', 'notes'],
    ['createAt', 'created_at'],
    ['updateAt', 'updated_at'],
  ],
  attendance_devices: [
    ['MaMCC', 'device_code'],
    ['TenMCC', 'name'],
    ['IDMCC', 'device_id'],
    ['KieuKetNoi', 'connection_type'],
    ['DiaChiIP', 'ip_address'],
    ['Port', 'port'],
    ['CongCOM', 'com_port'],
    ['TocDoTruyen', 'baud_rate'],
    ['DiaChiWeb', 'web_address'],
    ['NgayDangKyTenMien', 'domain_registered_at'],
    ['SuDungWeb', 'use_web'],
    ['Serial', 'serial_number'],
    ['SoDangKy', 'registration_number'],
    ['TrangThai', 'is_active'],
    ['TrangThaiMay', 'device_status'],
  ],
  attendance_logs: [
    ['ID', 'id'],
    ['MaChamCong', 'machine_user_id'],
    ['NgayCham', 'punch_date'],
    ['GioCham', 'punch_time'],
    ['KieuCham', 'punch_type'],
    ['NguonCham', 'punch_source'],
    ['MaSoMay', 'device_number'],
    ['TenMay', 'device_name'],
  ],
  attendance_logs_temp: [
    ['ID', 'id'],
    ['MaChamCong', 'machine_user_id'],
    ['NgayCham', 'punch_date'],
    ['GioCham', 'punch_time'],
    ['KieuCham', 'punch_type'],
    ['NguonCham', 'punch_source'],
    ['MaSoMay', 'device_number'],
    ['TenMay', 'device_name'],
  ],
};

function timestampTag() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function runBackup(dbConfig) {
  const backupDir = path.resolve(process.cwd(), 'backups', 'db');
  fs.mkdirSync(backupDir, { recursive: true });
  const outFile = path.join(backupDir, `dkpharma_db_pre_english_schema_${timestampTag()}.sql`);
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
  console.log(`[BACKUP] Saved pre-migration backup (${(stat.size / 1024 / 1024).toFixed(2)} MB): ${outFile}`);
  return outFile;
}

async function main() {
  console.log(`=== English Schema Standardization (${IS_DRY_RUN ? 'DRY-RUN' : 'EXECUTE'}) ===`);

  const dbConfig = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'dkpharma_db',
  };

  const conn = await mysql.createConnection({ ...dbConfig, charset: 'utf8mb4' });

  try {
    const [existingTables] = await conn.query(
      `SELECT TABLE_NAME, TABLE_TYPE FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`,
      [dbConfig.database]
    );
    const tableSet = new Set(existingTables.map(t => t.TABLE_NAME.toLowerCase()));

    console.log('\nPlanned table renames:');
    for (const [oldT, newT] of TABLE_RENAMES) {
      const hasOld = tableSet.has(oldT);
      const hasNew = tableSet.has(newT);
      console.log(`  ${oldT.padEnd(18)} -> ${newT.padEnd(22)} (old=${hasOld}, new=${hasNew})`);
    }

    if (IS_DRY_RUN) {
      console.log('\n[DRY-RUN COMPLETE] No changes written. Re-run with --execute.');
      return;
    }

    // 1. Full backup before touching schema
    runBackup(dbConfig);

    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    try {
      // 2. Drop legacy Vietnamese views
      await conn.query('DROP VIEW IF EXISTS `vw_chamcong_hrm`');
      await conn.query('DROP VIEW IF EXISTS `vw_nhanvien_hrm`');
      console.log('  - Dropped legacy views vw_chamcong_hrm, vw_nhanvien_hrm');

      // 3. Rename all 8 tables
      for (const [oldT, newT] of TABLE_RENAMES) {
        if (tableSet.has(oldT) && !tableSet.has(newT)) {
          await conn.query(`RENAME TABLE \`${oldT}\` TO \`${newT}\``);
          console.log(`  + Renamed table ${oldT} -> ${newT}`);
        }
      }

      // 4. Rename columns on each table (idempotent: only rename if old exact column exists and differs from new)
      for (const [tableName, pairs] of Object.entries(COLUMN_RENAMES)) {
        const [cols] = await conn.query(`SHOW COLUMNS FROM \`${tableName}\``);
        const colMap = new Map(cols.map(c => [c.Field.toLowerCase(), c.Field]));

        const alterClauses = [];
        for (const [oldCol, newCol] of pairs) {
          const actualOld = colMap.get(oldCol.toLowerCase());
          if (!actualOld) continue;
          if (actualOld === newCol) continue; // already exact match
          alterClauses.push(`RENAME COLUMN \`${actualOld}\` TO \`${newCol}\``);
        }

        if (alterClauses.length > 0) {
          await conn.query(`ALTER TABLE \`${tableName}\` ${alterClauses.join(', ')}`);
          console.log(`  + Renamed ${alterClauses.length} columns on ${tableName}`);
        } else {
          console.log(`  = ${tableName} columns already standardized`);
        }
      }

      // 5. Create clean English views
      await conn.query(`
        CREATE OR REPLACE VIEW \`vw_employees_hrm\` AS
        SELECT
          e.machine_user_id,
          e.employee_code,
          e.full_name,
          e.machine_name,
          e.card_code,
          e.phone,
          e.email,
          e.hire_date,
          e.birth_date,
          e.employee_type,
          e.job_title,
          e.company_code,
          c.name AS company_name,
          e.area_code,
          a.name AS area_name,
          e.department_code,
          d.name AS department_name,
          e.job_title_code,
          jt.name AS job_title_name,
          e.has_social_insurance,
          e.is_inactive,
          e.salary_mode,
          e.is_new_employee,
          e.notes
        FROM employees e
        LEFT JOIN companies c ON c.company_code = e.company_code
        LEFT JOIN areas a ON a.area_code = e.area_code
        LEFT JOIN departments d ON d.department_code = e.department_code
        LEFT JOIN job_titles jt ON jt.job_title_code = e.job_title_code
      `);

      await conn.query(`
        CREATE OR REPLACE VIEW \`vw_attendance_hrm\` AS
        SELECT
          al.id,
          al.machine_user_id,
          e.employee_code,
          e.full_name,
          e.machine_name,
          al.punch_date,
          al.punch_time,
          al.punch_type,
          al.punch_source,
          al.device_number,
          al.device_name,
          e.company_code,
          c.name AS company_name,
          e.area_code,
          a.name AS area_name,
          e.department_code,
          d.name AS department_name
        FROM attendance_logs al
        LEFT JOIN employees e ON e.machine_user_id = al.machine_user_id
        LEFT JOIN companies c ON c.company_code = e.company_code
        LEFT JOIN areas a ON a.area_code = e.area_code
        LEFT JOIN departments d ON d.department_code = e.department_code
      `);
      console.log('  + Created English views vw_employees_hrm, vw_attendance_hrm');
    } finally {
      await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    }

    console.log('\n=== ENGLISH SCHEMA MIGRATION COMPLETE ===');
  } finally {
    await conn.end();
  }
}

main().catch(err => {
  console.error('[ERROR]', err.message || err);
  process.exit(1);
});
