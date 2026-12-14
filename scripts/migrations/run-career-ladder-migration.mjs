import 'dotenv/config';
import mysql from 'mysql2/promise';

const DB_CONFIG = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '123456',
  database: process.env.MYSQL_DATABASE || 'dkpharma_db',
};

async function ensureColumn(conn, table, column, definition) {
  const [rows] = await conn.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column],
  );
  if (rows.length === 0) {
    await conn.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    console.log(`[career-ladder] Added ${table}.${column}`);
  }
}

async function run() {
  const conn = await mysql.createConnection(DB_CONFIG);
  console.log(`[career-ladder] Connected to ${DB_CONFIG.database}@${DB_CONFIG.host}:${DB_CONFIG.port}`);

  try {
    // 1. Upgrade org_job_levels with Career Track, Grade Code, optional P1 Salary range (HR-managed), Next Level
    await ensureColumn(conn, 'org_job_levels', 'career_track', "ENUM('IC','MANAGEMENT') NOT NULL DEFAULT 'IC' AFTER code");
    await ensureColumn(conn, 'org_job_levels', 'grade_code', 'VARCHAR(20) NULL AFTER career_track');
    await ensureColumn(conn, 'org_job_levels', 'salary_p1_min', 'DECIMAL(15,2) NULL AFTER rank_order');
    await ensureColumn(conn, 'org_job_levels', 'salary_p1_max', 'DECIMAL(15,2) NULL AFTER salary_p1_min');
    await ensureColumn(conn, 'org_job_levels', 'next_level_id', 'INT NULL AFTER salary_p1_max');
    await ensureColumn(conn, 'org_job_levels', 'promotion_criteria', 'TEXT NULL AFTER description');

    // Seed additional IC career levels (all salary_p1_min/max stay NULL for HR to set!)
    const extraLevels = [
      ['SPECIALIST', 'IC', 'G3', 'Chuyên viên', 15, 'Chuyên viên độc lập xử lý nghiệp vụ, phân tích & đề xuất cải tiến'],
      ['SENIOR_SPECIALIST', 'IC', 'G4', 'Chuyên viên chính', 22, 'Chuyên viên cao cấp, dẫn dắt chuyên môn & đào tạo nhân viên mới'],
      ['EXPERT', 'IC', 'G5', 'Chuyên gia / Kỹ sư trưởng', 32, 'Chuyên gia đầu ngành, cố vấn kỹ thuật / chiến lược chuyên sâu'],
    ];

    for (const [code, track, gradeCode, name, rankOrder, description] of extraLevels) {
      await conn.query(
        `INSERT INTO org_job_levels (code, career_track, grade_code, name, rank_order, description, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE career_track = VALUES(career_track), grade_code = VALUES(grade_code), name = VALUES(name), rank_order = VALUES(rank_order)`,
        [code, track, gradeCode, name, rankOrder, description],
      );
    }

    // Tag existing levels with track & grade_code
    const trackMap = [
      ['INTERN', 'IC', 'G1'],
      ['STAFF', 'IC', 'G2'],
      ['SPECIALIST', 'IC', 'G3'],
      ['SENIOR_SPECIALIST', 'IC', 'G4'],
      ['EXPERT', 'IC', 'G5'],
      ['TEAM_LEAD', 'MANAGEMENT', 'M1'],
      ['DEPUTY_HEAD', 'MANAGEMENT', 'M2'],
      ['DEPT_HEAD', 'MANAGEMENT', 'M3'],
      ['FACTORY_VP', 'MANAGEMENT', 'M4'],
      ['FACTORY_DIR', 'MANAGEMENT', 'M5'],
      ['VP', 'MANAGEMENT', 'M6'],
      ['CEO', 'MANAGEMENT', 'M7'],
    ];
    for (const [code, track, gradeCode] of trackMap) {
      await conn.query(
        'UPDATE org_job_levels SET career_track = ?, grade_code = ? WHERE code = ?',
        [track, gradeCode, code],
      );
    }

    // Link next_level_id along IC track and MANAGEMENT track
    const [allLevels] = await conn.query('SELECT id, code FROM org_job_levels');
    const idByCode = new Map(allLevels.map((r) => [String(r.code), Number(r.id)]));
    const progression = [
      ['INTERN', 'STAFF'],
      ['STAFF', 'SPECIALIST'],
      ['SPECIALIST', 'SENIOR_SPECIALIST'],
      ['SENIOR_SPECIALIST', 'EXPERT'],
      ['TEAM_LEAD', 'DEPUTY_HEAD'],
      ['DEPUTY_HEAD', 'DEPT_HEAD'],
      ['DEPT_HEAD', 'FACTORY_VP'],
      ['FACTORY_VP', 'FACTORY_DIR'],
      ['FACTORY_DIR', 'VP'],
      ['VP', 'CEO'],
    ];
    for (const [fromCode, toCode] of progression) {
      const fromId = idByCode.get(fromCode);
      const toId = idByCode.get(toCode);
      if (fromId && toId) {
        await conn.query(
          'UPDATE org_job_levels SET next_level_id = ? WHERE id = ? AND next_level_id IS NULL',
          [toId, fromId],
        );
      }
    }

    // 2. Create hr_job_profiles (Thư viện Chức danh & Bản Mô tả Công việc chuẩn)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS hr_job_profiles (
        id INT NOT NULL AUTO_INCREMENT,
        code VARCHAR(60) NOT NULL,
        title VARCHAR(255) NOT NULL,
        job_family VARCHAR(120) NOT NULL DEFAULT 'Chung',
        job_level_id INT NOT NULL,
        next_profile_id INT NULL,
        salary_p1_default DECIMAL(15,2) NULL,
        summary TEXT NULL,
        responsibilities TEXT NULL,
        requirements TEXT NULL,
        kpis TEXT NULL,
        promotion_requirements TEXT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_hr_job_profiles_code (code),
        KEY idx_hr_job_profiles_level (job_level_id),
        KEY idx_hr_job_profiles_family (job_family),
        CONSTRAINT fk_hr_jp_level FOREIGN KEY (job_level_id) REFERENCES org_job_levels(id) ON DELETE RESTRICT,
        CONSTRAINT fk_hr_jp_next FOREIGN KEY (next_profile_id) REFERENCES hr_job_profiles(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 3. Create hr_job_profile_competencies (Khung Năng lực P2 yêu cầu theo từng Bản Mô tả Công việc)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS hr_job_profile_competencies (
        id INT NOT NULL AUTO_INCREMENT,
        job_profile_id INT NOT NULL,
        competency_code VARCHAR(30) NOT NULL,
        weight INT NOT NULL DEFAULT 20,
        target_level INT NOT NULL DEFAULT 3,
        sort_order INT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_hr_jpc_profile_comp (job_profile_id, competency_code),
        KEY idx_hr_jpc_profile (job_profile_id),
        CONSTRAINT fk_hr_jpc_profile FOREIGN KEY (job_profile_id) REFERENCES hr_job_profiles(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 4. Add job_profile_id to org_positions
    await ensureColumn(conn, 'org_positions', 'job_profile_id', 'INT NULL AFTER job_level_id');

    const [[lvlCnt]] = await conn.query('SELECT COUNT(*) AS c FROM org_job_levels WHERE is_active = 1');
    console.log(`[career-ladder] Migration complete! Active job levels: ${lvlCnt.c}`);
  } finally {
    await conn.end();
  }
}

run().catch((err) => {
  console.error('[career-ladder] Migration failed:', err);
  process.exit(1);
});
