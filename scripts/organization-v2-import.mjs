import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import mysql from 'mysql2/promise';

const text = (value) => String(value ?? '').trim();
const key = (value) => text(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const nullableText = (value) => value == null ? null : String(value);

function decimalString(value) {
  const normalized = text(value);
  if (!normalized) return '0';
  const fixed = normalized.includes('.') ? normalized.replace(/0+$/, '').replace(/\.$/, '') : normalized;
  return fixed === '-0' ? '0' : fixed;
}

function dateOnly(value) {
  const day = text(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith('0000')) return null;
  const date = new Date(`${day}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day ? null : date;
}

export function planOrganizationImport(source) {
  const issues = [];
  const issue = (entity, code, reason) => issues.push({ entity, code: code || null, reason });

  function uniqueCodes(rows, entity) {
    const counts = new Map();
    for (const row of rows) {
      const rowKey = key(row.code);
      counts.set(rowKey, (counts.get(rowKey) || 0) + 1);
    }
    return rows.filter((row) => {
      const rowKey = key(row.code);
      if (!rowKey) issue(entity, row.sourceId || row.machineCode, 'missing_code');
      else if (counts.get(rowKey) > 1) issue(entity, text(row.code), 'duplicate_code');
      else if (!text(row.name)) issue(entity, text(row.code), 'missing_name');
      else return true;
      return false;
    });
  }

  const companies = uniqueCodes(source.companies, 'company').map((row) => ({ code: text(row.code), name: text(row.name) }));
  const companiesByCode = new Map(companies.map((company) => [key(company.code), company]));
  const departmentCandidates = uniqueCodes(source.departments, 'department').map((row) => {
    const companyCode = companiesByCode.get(key(row.companyCode))?.code || null;
    if (!companyCode) issue('department', text(row.code), row.companyCode ? 'unknown_company' : 'missing_company');
    return { code: text(row.code), name: text(row.name), companyCode };
  });
  const departmentNames = new Map();
  const departmentNameKey = (department) => JSON.stringify([key(department.companyCode), key(department.name)]);
  for (const department of departmentCandidates) {
    const nameKey = departmentNameKey(department);
    departmentNames.set(nameKey, (departmentNames.get(nameKey) || 0) + 1);
  }
  const departments = departmentCandidates.filter((department) => {
    if (!department.companyCode || departmentNames.get(departmentNameKey(department)) === 1) return true;
    issue('department', department.code, 'duplicate_name_in_company');
    return false;
  });
  const departmentsByCode = new Map(departments.map((department) => [key(department.code), department]));

  const employees = uniqueCodes(source.employees, 'employee').map((row) => {
    const code = text(row.code);
    const explicitCompany = companiesByCode.get(key(row.companyCode));
    const department = departmentsByCode.get(key(row.departmentCode));
    let companyCode = explicitCompany?.code || null;
    let departmentCode = null;

    if (text(row.companyCode) && !explicitCompany) issue('employee', code, 'unknown_company');
    if (text(row.departmentCode) && !department) issue('employee', code, 'unknown_department');
    if (department && !department.companyCode) issue('employee', code, 'department_without_company');

    if (department?.companyCode) {
      if (text(row.companyCode) && key(row.companyCode) !== key(department.companyCode)) {
        issue('employee', code, 'company_department_mismatch');
      } else {
        companyCode = department.companyCode;
        departmentCode = department.code;
      }
    }
    if (!companyCode && !departmentCode) issue('employee', code, 'unallocated');

    return {
      code,
      fullName: text(row.name),
      title: text(row.title) || null,
      email: text(row.email) || null,
      phone: text(row.phone) || null,
      birthDate: dateOnly(row.birthDate),
      hireDate: dateOnly(row.hireDate),
      status: dateOnly(row.deletedAt) || Number(row.inactive) === 1 || ['false', '0'].includes(key(row.enabled)) ? 'INACTIVE' : 'ACTIVE',
      companyCode,
      departmentCode,
      requestAccountId: text(row.sourceId) || null,
      legacyProfile: {
        machineUserId: row.machineCode == null ? null : Number(row.machineCode),
        machineName: nullableText(row.machineName),
        gender: row.gender != null && Number(row.gender) === 0 ? 'Nữ' : 'Nam',
        probation: Number(row.probation) === 1,
        note: nullableText(row.note),
        idCard: nullableText(row.idCard),
        luongCB: decimalString(row.luongCB),
        luongBH: decimalString(row.luongBH),
        pcChiuThue: decimalString(row.pcChiuThue),
        pcKhongThue: decimalString(row.pcKhongThue),
        soNPT: Number(row.soNPT || 0),
        mst: nullableText(row.mst),
        nganHang: nullableText(row.nganHang),
        stk: nullableText(row.stk),
      },
    };
  });

  return { companies, departments, employees, issues };
}

async function readLegacy(sourceUrl) {
  const connection = await mysql.createConnection({ uri: sourceUrl, dateStrings: true });
  try {
    await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    await connection.beginTransaction();
    const [[database]] = await connection.query('SELECT DATABASE() AS name, @@server_uuid AS serverId');
    const [columns] = await connection.query(
      `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) IN ('congty', 'phongban', 'nhanvien', 'att_payroll_salaries')`,
    );
    function table(name, optional = false) {
      const matches = [...new Set(columns.filter((column) => column.tableName.toLowerCase() === name).map((column) => column.tableName))];
      if (!matches.length && optional) return null;
      if (matches.length !== 1 || !/^[a-z_]+$/i.test(matches[0])) throw new Error(`Expected one MITA table for ${name}.`);
      return `\`${matches[0]}\``;
    }
    const columnSet = (tableName) => new Set(columns.filter((column) => column.tableName.toLowerCase() === tableName).map((column) => column.columnName.toLowerCase()));
    const employeeColumns = columnSet('nhanvien');
    const payrollColumns = columnSet('att_payroll_salaries');
    const payrollTable = table('att_payroll_salaries', true);
    const payroll = payrollTable && payrollColumns.has('employeecode');
    const salary = (field) => payroll && payrollColumns.has(field.toLowerCase()) ? `s.\`${field}\`` : 'NULL';
    const legacy = (field) => employeeColumns.has(field.toLowerCase()) ? `nv.\`${field}\`` : 'NULL';
    const accountId = employeeColumns.has('department') ? legacy('id') : 'NULL';
    const [companies] = await connection.query(`SELECT MaCongTy AS code, TenCongTy AS name FROM ${table('congty')}`);
    const [departments] = await connection.query(`SELECT MaPhongBan AS code, TenPhongBan AS name, MaCongTy AS companyCode FROM ${table('phongban')}`);
    const [employees] = await connection.query(
      `SELECT nv.MaNhanVien AS code, nv.TenNhanVien AS name, nv.MaChamCong AS machineCode, nv.MaCongTy AS companyCode,
       nv.MaPhongBan AS departmentCode, nv.ChucVu AS title, nv.Email AS email, nv.DienThoaiLienHe AS phone,
       nv.NgaySinh AS birthDate, nv.NgayVaoLamViec AS hireDate, nv.NghiViecTamThoi AS inactive, nv.UserEnable AS enabled,
       ${accountId} AS sourceId, ${legacy('deleted_at')} AS deletedAt,
       ${legacy('TenChamCong')} AS machineName, ${legacy('GioiTinh')} AS gender, ${legacy('NhanVienMoi')} AS probation,
       ${legacy('GhiChu')} AS note, COALESCE(NULLIF(${salary('cccd')}, ''), ${legacy('CMND')}) AS idCard,
       COALESCE(${salary('luongCB')}, ${legacy('LuongHopDong')}, ${legacy('TienLuong')}, 0) AS luongCB,
       COALESCE(${salary('luongBH')}, ${salary('luongP2')}, ${salary('luongCB')}, 0) AS luongBH,
       COALESCE(${salary('pcChiuThue')}, 0) AS pcChiuThue, COALESCE(${salary('pcKhongThue')}, 0) AS pcKhongThue,
       COALESCE(${salary('soNPT')}, 0) AS soNPT, ${salary('mst')} AS mst, ${salary('nganHang')} AS nganHang, ${salary('stk')} AS stk
       FROM ${table('nhanvien')} nv ${payroll ? `LEFT JOIN ${payrollTable} s ON nv.MaNhanVien = s.employeeCode` : ''}`,
    );
    await connection.commit();
    return { database, companies, departments, employees };
  } finally {
    await connection.end();
  }
}

async function createOrganizationClient(stagingUrl, options = {}) {
  const { PrismaMariaDb } = await import('@prisma/adapter-mariadb');
  const { PrismaClient } = await import('../data/generated/organization-v2/index.js');
  return new PrismaClient({ ...options, adapter: new PrismaMariaDb(stagingUrl) });
}

async function importIntoStaging(stagingUrl, sourceDatabase, plan) {
  const prisma = await createOrganizationClient(stagingUrl);
  try {
    await prisma.$transaction(async (tx) => {
      const [target] = await tx.$queryRaw`SELECT DATABASE() AS name, @@server_uuid AS serverId`;
      if (target.serverId === sourceDatabase.serverId && key(target.name) === key(sourceDatabase.name)) {
        throw new Error('The staging database must differ from the legacy source.');
      }
      const companyIds = new Map();
      for (const company of plan.companies) {
        const { id } = await tx.company.upsert({ where: { code: company.code }, create: company, update: { name: company.name }, select: { id: true } });
        companyIds.set(company.code, id);
      }
      const departmentIds = new Map();
      for (const { code, name, companyCode } of plan.departments) {
        const data = { name, companyId: companyCode ? companyIds.get(companyCode) : null };
        const { id } = await tx.department.upsert({ where: { code }, create: { code, ...data }, update: data, select: { id: true } });
        departmentIds.set(code, id);
      }
      for (const { code, companyCode, departmentCode, requestAccountId, legacyProfile, ...fields } of plan.employees) {
        const data = { ...fields, companyId: companyCode ? companyIds.get(companyCode) : null, departmentId: departmentCode ? departmentIds.get(departmentCode) : null };
        const { id } = await tx.employee.upsert({ where: { code }, create: { code, ...data }, update: data, select: { id: true } });
        await tx.legacyEmployeeProfile.upsert({
          where: { employeeId: id }, create: { employeeId: id, ...legacyProfile }, update: legacyProfile,
        });
        if (requestAccountId) {
          const identity = { source: 'DK_REQUEST', externalId: requestAccountId };
          const linked = await tx.employeeIdentity.upsert({ where: { source_externalId: identity }, create: { ...identity, employeeId: id }, update: {} });
          if (linked.employeeId !== id) throw new Error('A DK Request account is already linked to a different employee in staging.');
        }
      }
    }, { timeout: 120_000 });
  } finally {
    await prisma.$disconnect();
  }
}

async function compareStaging(stagingUrl, plan) {
  const prisma = await createOrganizationClient(stagingUrl, { log: [{ emit: 'event', level: 'query' }] });
  let queries = 0;
  prisma.$on('query', () => { queries++; });
  try {
    const [companies, departments, employees] = await Promise.all([
      prisma.company.findMany({ select: { code: true, name: true } }),
      prisma.department.findMany({ select: { code: true, name: true, company: { select: { code: true } } } }),
      prisma.employee.findMany({ select: {
        code: true, fullName: true, status: true, title: true, email: true, phone: true, birthDate: true, hireDate: true,
        company: { select: { code: true } }, department: { select: { code: true } },
        identities: { where: { source: 'DK_REQUEST' }, select: { externalId: true } },
        legacyProfile: { omit: { employeeId: true } },
      } }),
    ]);

    const discrepancies = [];
    function comparable(value) {
      if (value instanceof Date) return value.toISOString().slice(0, 10);
      if (value && typeof value === 'object' && typeof value.toFixed === 'function') return decimalString(value.toFixed());
      return value;
    }
    function differingFields(expected, actual, prefix = '') {
      return Object.entries(expected).flatMap(([field, value]) => {
        const name = prefix + field;
        const candidate = actual[field];
        if (value && value.constructor === Object && candidate) return differingFields(value, candidate, `${name}.`);
        return comparable(value) === comparable(candidate) ? [] : [name];
      });
    }
    function compareRows(entity, expected, actual, normalize) {
      const remaining = new Map(actual.map((row) => [key(row.code), row]));
      for (const row of expected) {
        const candidate = remaining.get(key(row.code));
        if (!candidate) {
          discrepancies.push({ entity, code: row.code, reason: 'missing_in_staging' });
          continue;
        }
        remaining.delete(key(row.code));
        const fields = differingFields(row, normalize(candidate));
        if (fields.length) discrepancies.push({ entity, code: row.code, reason: 'different_fields', fields });
      }
      for (const row of remaining.values()) discrepancies.push({ entity, code: row.code, reason: 'only_in_staging' });
    }

    compareRows('company', plan.companies, companies, (row) => row);
    compareRows('department', plan.departments, departments, ({ company, ...row }) => ({ ...row, companyCode: company?.code ?? null }));
    compareRows('employee', plan.employees, employees, ({ company, department, identities, ...row }) => ({
      ...row,
      companyCode: company?.code ?? null,
      departmentCode: department?.code ?? null,
      requestAccountId: identities[0]?.externalId ?? null,
    }));

    return {
      staging: { companies: companies.length, departments: departments.length, employees: employees.length },
      stagingProfiles: employees.filter((employee) => employee.legacyProfile).length,
      stagingRequestAccounts: employees.filter((employee) => employee.identities.length > 0).length,
      queries,
      discrepancies,
    };
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && !['--apply', '--compare'].includes(args[0]))) {
    throw new Error('Usage: node scripts/organization-v2-import.mjs [--apply | --compare]');
  }
  const mode = args[0]?.slice(2) || 'preview';
  const sourceUrl = process.env.ORG_V2_LEGACY_DATABASE_URL;
  const stagingUrl = process.env.ORG_V2_STAGING_DATABASE_URL;
  if (!sourceUrl) throw new Error('Set ORG_V2_LEGACY_DATABASE_URL to a legacy snapshot or read-only connection.');
  if (mode !== 'preview' && !stagingUrl) throw new Error(`Set ORG_V2_STAGING_DATABASE_URL for --${mode}.`);

  const source = await readLegacy(sourceUrl);
  const plan = planOrganizationImport(source);
  const comparison = mode === 'compare' ? await compareStaging(stagingUrl, plan) : {};
  console.log(JSON.stringify({
    mode,
    source: { companies: source.companies.length, departments: source.departments.length, employees: source.employees.length },
    ready: { companies: plan.companies.length, departments: plan.departments.length, employees: plan.employees.length },
    readyRequestAccounts: plan.employees.filter((employee) => employee.requestAccountId).length,
    issues: plan.issues,
    ...comparison,
  }, null, 2));
  if (mode === 'compare' && comparison.discrepancies.length) process.exitCode = 1;
  if (mode === 'apply') {
    await importIntoStaging(stagingUrl, source.database, plan);
    console.log('Staging import committed.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
