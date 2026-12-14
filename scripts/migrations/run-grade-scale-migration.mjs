import 'dotenv/config';
import mysql from 'mysql2/promise';

async function ensureColumn(conn, table, column, definition) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column],
  );
  if (Number(rows[0].cnt) === 0) {
    await conn.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    console.log(`[+] Added ${table}.${column}`);
  } else {
    console.log(`[=] Column ${table}.${column} already exists`);
  }
}

async function ensureIndex(conn, table, indexName, columnList) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [table, indexName],
  );
  if (Number(rows[0].cnt) === 0) {
    await conn.query(`CREATE INDEX ${indexName} ON ${table} (${columnList})`);
    console.log(`[+] Created index ${indexName} on ${table}`);
  }
}

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'dkpharma_db',
  });

  try {
    console.log('=== Migrating att_salary_grades (Grades 1..N with Min/Max + Workday + Performance) ===');
    await ensureColumn(conn, 'att_salary_grades', 'grade_number', 'INT NULL AFTER id');
    await ensureColumn(conn, 'att_salary_grades', 'salary_min', 'DECIMAL(15,2) NULL AFTER salaryP1');
    await ensureColumn(conn, 'att_salary_grades', 'salary_max', 'DECIMAL(15,2) NULL AFTER salary_min');
    await ensureColumn(conn, 'att_salary_grades', 'workday_salary', 'DECIMAL(15,2) NULL AFTER salary_max');
    await ensureColumn(conn, 'att_salary_grades', 'performance_salary', 'DECIMAL(15,2) NULL AFTER workday_salary');
    await ensureColumn(conn, 'att_salary_grades', 'is_active', 'TINYINT(1) NOT NULL DEFAULT 1 AFTER competencyStandards');
    await conn.query(`ALTER TABLE att_salary_grades MODIFY COLUMN salaryP1 DECIMAL(15,2) NULL DEFAULT NULL`);
    await ensureIndex(conn, 'att_salary_grades', 'idx_salary_grades_number', 'grade_number');

    console.log('=== Migrating hr_job_profiles (Department + Salary Grade linkage) ===');
    await ensureColumn(conn, 'hr_job_profiles', 'org_unit_id', 'INT NULL AFTER job_family');
    await ensureColumn(conn, 'hr_job_profiles', 'salary_grade_id', 'INT NULL AFTER job_level_id');
    await ensureIndex(conn, 'hr_job_profiles', 'idx_job_profiles_unit', 'org_unit_id');
    await ensureIndex(conn, 'hr_job_profiles', 'idx_job_profiles_grade', 'salary_grade_id');

    console.log('=== Migrating org_positions (Salary Grade linkage) ===');
    await ensureColumn(conn, 'org_positions', 'salary_grade_id', 'INT NULL AFTER job_profile_id');
    await ensureIndex(conn, 'org_positions', 'idx_org_positions_grade', 'salary_grade_id');

    console.log('=== Grade Scale & Dept-Linked JD Migration DONE ===');
  } finally {
    await conn.end();
  }
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
