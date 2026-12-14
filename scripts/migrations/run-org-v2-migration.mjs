import 'dotenv/config';
import mysql from 'mysql2/promise';

const DB_CONFIG = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '123456',
  database: process.env.MYSQL_DATABASE || 'dkpharma_db',
  multipleStatements: false,
};

function slugifyCode(prefix, raw, fallbackId) {
  const normalized = String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return `${prefix}_${normalized || fallbackId}`;
}

function detectFunctionalTag(name) {
  const s = String(name || '').toLowerCase();
  if (/bgđ|bgd|ban giám đốc|tổng giám đốc|ban lãnh đạo/.test(s)) return 'BGD';
  if (/tổ chức|nhân sự|hành chính/.test(s)) return 'TO_CHUC';
  if (/kế toán|tài chính/.test(s)) return 'KE_TOAN';
  if (/kỹ thuật|cntt|cơ điện/.test(s)) return 'KY_THUAT';
  if (/công đoàn/.test(s)) return 'CONG_DOAN';
  if (/sản xuất|nhà máy|phân xưởng|đóng gói|kho/.test(s)) return 'SAN_XUAT';
  if (/kinh doanh|bán hàng|marketing|thương mại/.test(s)) return 'KINH_DOANH';
  return null;
}

function inferJobLevelCode(title, isLeader) {
  const s = String(title || '').toLowerCase();
  if (/tổng giám đốc|\bceo\b/.test(s)) return 'CEO';
  if (/phó tổng giám đốc|phó tgđ/.test(s)) return 'VP';
  if (/giám đốc nhà máy/.test(s)) return 'FACTORY_DIR';
  if (/phó giám đốc nhà máy|phó gđ nhà máy/.test(s)) return 'FACTORY_VP';
  if (/giám đốc/.test(s)) return 'VP';
  if (/phó trưởng phòng|phó phòng|phó ban/.test(s)) return 'DEPUTY_HEAD';
  if (isLeader || /trưởng phòng|trưởng ban|quản đốc|trưởng bộ phận/.test(s)) return 'DEPT_HEAD';
  if (/tổ trưởng|nhóm trưởng|trưởng nhóm|trưởng ca/.test(s)) return 'TEAM_LEAD';
  if (/thực tập|học việc/.test(s)) return 'INTERN';
  return 'STAFF';
}

async function run() {
  const conn = await mysql.createConnection(DB_CONFIG);
  console.log(`[org-v2] Connected to ${DB_CONFIG.database}@${DB_CONFIG.host}:${DB_CONFIG.port}`);

  try {
    // 1. Create 5 Enterprise Org tables (idempotent, utf8mb4_unicode_ci)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS org_job_levels (
        id INT NOT NULL AUTO_INCREMENT,
        code VARCHAR(40) NOT NULL,
        name VARCHAR(100) NOT NULL,
        rank_order INT NOT NULL DEFAULT 10,
        description VARCHAR(255) NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_org_job_levels_code (code),
        KEY idx_org_job_levels_rank (rank_order)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS org_units (
        id INT NOT NULL AUTO_INCREMENT,
        code VARCHAR(60) NOT NULL,
        name VARCHAR(255) NOT NULL,
        short_name VARCHAR(100) NULL,
        unit_type ENUM('GROUP','COMPANY','BRANCH','FACTORY','DIVISION','DEPARTMENT','SECTION','TEAM') NOT NULL DEFAULT 'DEPARTMENT',
        parent_id INT NULL,
        tree_path VARCHAR(500) NOT NULL DEFAULT '/',
        tree_level INT NOT NULL DEFAULT 0,
        head_position_id INT NULL,
        deputy_position_id INT NULL,
        functional_tag VARCHAR(50) NULL,
        legacy_company_code VARCHAR(20) NULL,
        legacy_department_code VARCHAR(20) NULL,
        location_id INT NULL,
        cost_center_code VARCHAR(50) NULL,
        description TEXT NULL,
        sort_order INT NOT NULL DEFAULT 0,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_org_units_code (code),
        KEY idx_org_units_parent (parent_id),
        KEY idx_org_units_tree_path (tree_path(191)),
        KEY idx_org_units_type (unit_type),
        KEY idx_org_units_func_tag (functional_tag),
        KEY idx_org_units_legacy_dept (legacy_department_code),
        CONSTRAINT fk_org_units_parent FOREIGN KEY (parent_id) REFERENCES org_units(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS org_positions (
        id INT NOT NULL AUTO_INCREMENT,
        code VARCHAR(80) NOT NULL,
        title VARCHAR(255) NOT NULL,
        org_unit_id INT NOT NULL,
        job_level_id INT NOT NULL,
        reports_to_position_id INT NULL,
        dotted_reports_to_position_id INT NULL,
        headcount_limit INT NOT NULL DEFAULT 1,
        financial_approval_limit DECIMAL(18,2) NULL,
        role_tags JSON NULL,
        is_unit_head TINYINT(1) NOT NULL DEFAULT 0,
        is_unit_deputy TINYINT(1) NOT NULL DEFAULT 0,
        description TEXT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_org_positions_code (code),
        KEY idx_org_positions_unit (org_unit_id),
        KEY idx_org_positions_level (job_level_id),
        KEY idx_org_positions_reports_to (reports_to_position_id),
        CONSTRAINT fk_org_positions_unit FOREIGN KEY (org_unit_id) REFERENCES org_units(id) ON DELETE CASCADE,
        CONSTRAINT fk_org_positions_level FOREIGN KEY (job_level_id) REFERENCES org_job_levels(id) ON DELETE RESTRICT,
        CONSTRAINT fk_org_positions_reports_to FOREIGN KEY (reports_to_position_id) REFERENCES org_positions(id) ON DELETE SET NULL,
        CONSTRAINT fk_org_positions_dotted FOREIGN KEY (dotted_reports_to_position_id) REFERENCES org_positions(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS employee_assignments (
        id INT NOT NULL AUTO_INCREMENT,
        employee_code VARCHAR(32) NOT NULL,
        user_id INT NULL,
        position_id INT NOT NULL,
        org_unit_id INT NOT NULL,
        assignment_type ENUM('PRIMARY','CONCURRENT','ACTING','SECONDMENT') NOT NULL DEFAULT 'PRIMARY',
        decision_number VARCHAR(100) NULL,
        effective_from DATE NOT NULL,
        effective_to DATE NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        note TEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_emp_assign_code_active (employee_code, is_active),
        KEY idx_emp_assign_user_active (user_id, is_active),
        KEY idx_emp_assign_pos_active (position_id, is_active),
        KEY idx_emp_assign_unit_active (org_unit_id, is_active),
        CONSTRAINT fk_emp_assign_user FOREIGN KEY (user_id) REFERENCES nhanvien(id) ON DELETE SET NULL,
        CONSTRAINT fk_emp_assign_pos FOREIGN KEY (position_id) REFERENCES org_positions(id) ON DELETE CASCADE,
        CONSTRAINT fk_emp_assign_unit FOREIGN KEY (org_unit_id) REFERENCES org_units(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS org_delegations (
        id INT NOT NULL AUTO_INCREMENT,
        delegator_user_id INT NOT NULL,
        delegate_user_id INT NOT NULL,
        position_id INT NULL,
        request_type_ids JSON NULL,
        start_at DATETIME NOT NULL,
        end_at DATETIME NOT NULL,
        reason VARCHAR(500) NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_by INT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_org_deleg_delegator (delegator_user_id, is_active, start_at, end_at),
        KEY idx_org_deleg_delegate (delegate_user_id, is_active),
        CONSTRAINT fk_org_deleg_delegator FOREIGN KEY (delegator_user_id) REFERENCES nhanvien(id) ON DELETE CASCADE,
        CONSTRAINT fk_org_deleg_delegate FOREIGN KEY (delegate_user_id) REFERENCES nhanvien(id) ON DELETE CASCADE,
        CONSTRAINT fk_org_deleg_pos FOREIGN KEY (position_id) REFERENCES org_positions(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    console.log('[org-v2] 5 core tables ensured.');

    // 2. Seed standard job levels
    const jobLevels = [
      ['INTERN', 'Thực tập sinh / Học việc', 5, 'Nhân sự học việc, thực tập'],
      ['STAFF', 'Nhân viên / Chuyên viên', 10, 'Nhân viên, chuyên viên, kỹ thuật viên'],
      ['TEAM_LEAD', 'Tổ trưởng / Trưởng nhóm', 20, 'Quản lý trực tiếp tổ, nhóm, ca sản xuất'],
      ['DEPUTY_HEAD', 'Phó Trưởng phòng / Phó Ban', 30, 'Phó phòng, quản lý mảng chuyên môn'],
      ['DEPT_HEAD', 'Trưởng phòng / Trưởng Ban / Quản đốc', 40, 'Đứng đầu phòng ban hoặc phân xưởng'],
      ['FACTORY_VP', 'Phó Giám đốc Nhà máy / Phó GĐ Khối', 50, 'Phụ trách điều hành khối hoặc nhà máy'],
      ['FACTORY_DIR', 'Giám đốc Nhà máy / Giám đốc Khối', 60, 'Đứng đầu nhà máy, chi nhánh hoặc khối'],
      ['VP', 'Phó Tổng Giám đốc / Giám đốc Điều hành', 70, 'Ban Giám đốc công ty'],
      ['CEO', 'Tổng Giám đốc (CEO)', 80, 'Cấp phê duyệt cao nhất'],
    ];

    for (const [code, name, rankOrder, description] of jobLevels) {
      await conn.query(
        `INSERT INTO org_job_levels (code, name, rank_order, description)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name), rank_order = VALUES(rank_order), description = VALUES(description)`,
        [code, name, rankOrder, description],
      );
    }

    const [levelRows] = await conn.query('SELECT id, code FROM org_job_levels');
    const levelIdByCode = new Map(levelRows.map((r) => [r.code, r.id]));
    console.log(`[org-v2] Seeded ${levelRows.length} job levels.`);

    // 3. Backfill Companies from congty -> org_units
    const [companies] = await conn.query('SELECT MaCongTy, TenCongTy FROM congty');
    const companyUnitIdByCode = new Map();
    let rootCompanyId = null;

    for (const c of companies) {
      const code = String(c.MaCongTy || '').trim() || 'CT00001';
      const name = String(c.TenCongTy || '').trim() === 'Công Ty'
        ? 'Công ty Cổ phần Dược Khoa'
        : String(c.TenCongTy || 'Công ty Cổ phần Dược Khoa').trim();

      const [existing] = await conn.query('SELECT id FROM org_units WHERE code = ?', [code]);
      let unitId;
      if (existing.length > 0) {
        unitId = existing[0].id;
      } else {
        const [ins] = await conn.query(
          `INSERT INTO org_units (code, name, short_name, unit_type, parent_id, tree_path, tree_level, legacy_company_code, sort_order)
           VALUES (?, ?, ?, 'COMPANY', NULL, '/', 0, ?, 0)`,
          [code, name, 'Dược Khoa', code],
        );
        unitId = ins.insertId;
        await conn.query('UPDATE org_units SET tree_path = ? WHERE id = ?', [`/${unitId}/`, unitId]);
      }
      companyUnitIdByCode.set(code, unitId);
      if (!rootCompanyId) rootCompanyId = unitId;
    }

    // 4. Backfill Departments from phongban -> org_units + default Head & Staff positions
    const [depts] = await conn.query(
      'SELECT MaPhongBan, MaCongTy, TenPhongBan, description, team_leader FROM phongban ORDER BY TenPhongBan ASC',
    );
    const deptUnitByCode = new Map();
    const deptUnitByName = new Map();
    const deptHeadPosByUnitId = new Map();
    const deptStaffPosByUnitId = new Map();
    let ceoPositionId = null;

    // First pass: create org_units for departments
    let sortIdx = 1;
    for (const d of depts) {
      const maPB = String(d.MaPhongBan || '').trim();
      const tenPB = String(d.TenPhongBan || '').trim();
      if (!maPB || !tenPB) continue;

      const parentId = companyUnitIdByCode.get(String(d.MaCongTy || '').trim()) || rootCompanyId;
      const funcTag = detectFunctionalTag(tenPB);
      const unitCode = `PB_${maPB}`;

      const [existing] = await conn.query('SELECT id FROM org_units WHERE code = ?', [unitCode]);
      let unitId;
      if (existing.length > 0) {
        unitId = existing[0].id;
      } else {
        const [ins] = await conn.query(
          `INSERT INTO org_units
             (code, name, unit_type, parent_id, tree_path, tree_level, functional_tag, legacy_company_code, legacy_department_code, description, sort_order)
           VALUES (?, ?, 'DEPARTMENT', ?, ?, 1, ?, ?, ?, ?, ?)`,
          [
            unitCode,
            tenPB,
            parentId,
            parentId ? `/${parentId}/` : '/',
            funcTag,
            String(d.MaCongTy || '').trim() || null,
            maPB,
            d.description || null,
            sortIdx++,
          ],
        );
        unitId = ins.insertId;
        const treePath = parentId ? `/${parentId}/${unitId}/` : `/${unitId}/`;
        await conn.query('UPDATE org_units SET tree_path = ? WHERE id = ?', [treePath, unitId]);
      }

      deptUnitByCode.set(maPB, { id: unitId, name: tenPB, teamLeader: d.team_leader, funcTag });
      deptUnitByName.set(tenPB.toLowerCase(), { id: unitId, name: tenPB, teamLeader: d.team_leader, funcTag });
    }

    // Second pass: create Head position & Staff position per department
    for (const [maPB, info] of deptUnitByCode.entries()) {
      const isBgd = info.funcTag === 'BGD';
      const headCode = `POS_HEAD_${maPB}`;
      const headTitle = isBgd ? 'Tổng Giám đốc' : `Trưởng ${info.name}`;
      const headLevelId = levelIdByCode.get(isBgd ? 'CEO' : 'DEPT_HEAD');

      const [exHead] = await conn.query('SELECT id FROM org_positions WHERE code = ?', [headCode]);
      let headPosId;
      if (exHead.length > 0) {
        headPosId = exHead[0].id;
      } else {
        const [ins] = await conn.query(
          `INSERT INTO org_positions (code, title, org_unit_id, job_level_id, headcount_limit, is_unit_head)
           VALUES (?, ?, ?, ?, 1, 1)`,
          [headCode, headTitle, info.id, headLevelId],
        );
        headPosId = ins.insertId;
      }
      deptHeadPosByUnitId.set(info.id, headPosId);
      if (isBgd && !ceoPositionId) ceoPositionId = headPosId;

      await conn.query('UPDATE org_units SET head_position_id = ? WHERE id = ? AND head_position_id IS NULL', [
        headPosId,
        info.id,
      ]);

      const staffCode = `POS_STAFF_${maPB}`;
      const staffTitle = `Nhân viên ${info.name}`;
      const staffLevelId = levelIdByCode.get('STAFF');
      const [exStaff] = await conn.query('SELECT id FROM org_positions WHERE code = ?', [staffCode]);
      let staffPosId;
      if (exStaff.length > 0) {
        staffPosId = exStaff[0].id;
      } else {
        const [ins] = await conn.query(
          `INSERT INTO org_positions (code, title, org_unit_id, job_level_id, reports_to_position_id, headcount_limit, is_unit_head)
           VALUES (?, ?, ?, ?, ?, 50, 0)`,
          [staffCode, staffTitle, info.id, staffLevelId, headPosId],
        );
        staffPosId = ins.insertId;
      }
      deptStaffPosByUnitId.set(info.id, staffPosId);
    }

    // Link all department heads to report to CEO position (if CEO exists)
    if (ceoPositionId) {
      await conn.query(
        `UPDATE org_positions
         SET reports_to_position_id = ?
         WHERE is_unit_head = 1 AND id <> ? AND reports_to_position_id IS NULL`,
        [ceoPositionId, ceoPositionId],
      );
    }

    // 5. Backfill active employees from nhanvien -> employee_assignments (only if employee has no assignment yet)
    const [employees] = await conn.query(
      `SELECT id, MaNhanVien, TenNhanVien, ChucVu, MaPhongBan, department, NgayVaoLamViec, NghiViecTamThoi, deleted_at
       FROM nhanvien
       WHERE deleted_at IS NULL`,
    );

    const [existingAssignments] = await conn.query('SELECT DISTINCT employee_code FROM employee_assignments');
    const assignedCodes = new Set(existingAssignments.map((r) => String(r.employee_code).trim().toLowerCase()));

    let insertedAssignments = 0;
    for (const emp of employees) {
      const empCode = String(emp.MaNhanVien || '').trim();
      if (!empCode || assignedCodes.has(empCode.toLowerCase())) continue;

      const deptInfo =
        deptUnitByCode.get(String(emp.MaPhongBan || '').trim()) ||
        deptUnitByName.get(String(emp.department || '').trim().toLowerCase());
      if (!deptInfo) continue;

      const isLeader = deptInfo.teamLeader != null && Number(deptInfo.teamLeader) === Number(emp.id);
      const inferredLevel = inferJobLevelCode(emp.ChucVu, isLeader);
      let positionId = isLeader
        ? deptHeadPosByUnitId.get(deptInfo.id)
        : deptStaffPosByUnitId.get(deptInfo.id);

      // If employee is deputy/team lead by title, keep them in staff position for now unless custom position is created in UI
      if (!isLeader && inferredLevel === 'CEO' && ceoPositionId) {
        positionId = ceoPositionId;
      }
      if (!positionId) continue;

      const effectiveFrom = emp.NgayVaoLamViec
        ? new Date(emp.NgayVaoLamViec).toISOString().slice(0, 10)
        : '2025-01-01';
      const isActive = emp.NghiViecTamThoi ? 0 : 1;

      await conn.query(
        `INSERT INTO employee_assignments
           (employee_code, user_id, position_id, org_unit_id, assignment_type, effective_from, is_active, note)
         VALUES (?, ?, ?, ?, 'PRIMARY', ?, ?, 'Khởi tạo tự động từ dữ liệu nhân sự hiện tại')`,
        [empCode, emp.id, positionId, deptInfo.id, effectiveFrom, isActive],
      );
      assignedCodes.add(empCode.toLowerCase());
      insertedAssignments++;
    }

    // Summary counts
    const [[uCnt]] = await conn.query('SELECT COUNT(*) AS c FROM org_units');
    const [[pCnt]] = await conn.query('SELECT COUNT(*) AS c FROM org_positions');
    const [[aCnt]] = await conn.query('SELECT COUNT(*) AS c FROM employee_assignments');
    const [[lCnt]] = await conn.query('SELECT COUNT(*) AS c FROM org_job_levels');

    console.log(
      `[org-v2] Done! org_job_levels=${lCnt.c}, org_units=${uCnt.c}, org_positions=${pCnt.c}, employee_assignments=${aCnt.c} (newly inserted=${insertedAssignments})`,
    );
  } finally {
    await conn.end();
  }
}

run().catch((err) => {
  console.error('[org-v2] Migration failed:', err);
  process.exit(1);
});
