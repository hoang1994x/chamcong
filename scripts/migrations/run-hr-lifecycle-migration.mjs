import 'dotenv/config';
import mysql from 'mysql2/promise';

const DB_CONFIG = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '123456',
  database: process.env.MYSQL_DATABASE || 'dkpharma_db',
};

async function run() {
  const conn = await mysql.createConnection(DB_CONFIG);
  console.log(`[hr-lifecycle] Connected to ${DB_CONFIG.database}@${DB_CONFIG.host}:${DB_CONFIG.port}`);

  try {
    // 1. hr_candidates — Quản lý CV & Pipeline tuyển dụng gắn trực tiếp với recruitment_requests
    await conn.query(`
      CREATE TABLE IF NOT EXISTS hr_candidates (
        id INT NOT NULL AUTO_INCREMENT,
        candidate_code VARCHAR(40) NOT NULL,
        recruitment_request_id INT NULL,
        org_unit_id INT NULL,
        position_id INT NULL,
        applied_position_title VARCHAR(255) NULL,
        full_name VARCHAR(255) NOT NULL,
        phone VARCHAR(50) NULL,
        email VARCHAR(255) NULL,
        gender VARCHAR(20) NULL,
        birth_date DATE NULL,
        education_level VARCHAR(150) NULL,
        major VARCHAR(200) NULL,
        experience_years DECIMAL(4,1) NULL,
        source ENUM('WEBSITE','TOPCV','REFERRAL','FACEBOOK','HEADHUNT','OTHER') NOT NULL DEFAULT 'OTHER',
        cv_file_url VARCHAR(500) NULL,
        cv_file_name VARCHAR(255) NULL,
        stage ENUM('NEW','SCREENING','INTERVIEW','OFFER','HIRED','REJECTED','TALENT_POOL') NOT NULL DEFAULT 'NEW',
        interview_date DATETIME NULL,
        interview_score INT NULL,
        interview_notes TEXT NULL,
        expected_salary DECIMAL(15,2) NULL,
        offered_salary DECIMAL(15,2) NULL,
        onboard_date DATE NULL,
        converted_employee_code VARCHAR(32) NULL,
        converted_user_id INT NULL,
        created_by INT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_hr_candidates_code (candidate_code),
        KEY idx_hr_candidates_req (recruitment_request_id),
        KEY idx_hr_candidates_unit (org_unit_id),
        KEY idx_hr_candidates_pos (position_id),
        KEY idx_hr_candidates_stage (stage),
        CONSTRAINT fk_hr_cand_req FOREIGN KEY (recruitment_request_id) REFERENCES recruitment_requests(id) ON DELETE SET NULL,
        CONSTRAINT fk_hr_cand_unit FOREIGN KEY (org_unit_id) REFERENCES org_units(id) ON DELETE SET NULL,
        CONSTRAINT fk_hr_cand_pos FOREIGN KEY (position_id) REFERENCES org_positions(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 2. hr_probation_evaluations — Quản lý Kết quả Thử việc
    await conn.query(`
      CREATE TABLE IF NOT EXISTS hr_probation_evaluations (
        id INT NOT NULL AUTO_INCREMENT,
        employee_code VARCHAR(32) NOT NULL,
        user_id INT NULL,
        candidate_id INT NULL,
        position_id INT NULL,
        org_unit_id INT NULL,
        evaluator_user_id INT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        probation_salary DECIMAL(15,2) NULL,
        proposed_official_salary DECIMAL(15,2) NULL,
        score_professional INT NULL,
        score_attitude INT NULL,
        score_teamwork INT NULL,
        score_performance INT NULL,
        total_score INT NULL,
        manager_comment TEXT NULL,
        hr_comment TEXT NULL,
        result ENUM('IN_PROGRESS','PASS','EXTEND','FAIL') NOT NULL DEFAULT 'IN_PROGRESS',
        extended_to_date DATE NULL,
        decided_at DATETIME NULL,
        decided_by INT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_hr_prob_emp (employee_code),
        KEY idx_hr_prob_result_end (result, end_date),
        KEY idx_hr_prob_eval (evaluator_user_id),
        CONSTRAINT fk_hr_prob_user FOREIGN KEY (user_id) REFERENCES nhanvien(id) ON DELETE SET NULL,
        CONSTRAINT fk_hr_prob_cand FOREIGN KEY (candidate_id) REFERENCES hr_candidates(id) ON DELETE SET NULL,
        CONSTRAINT fk_hr_prob_pos FOREIGN KEY (position_id) REFERENCES org_positions(id) ON DELETE SET NULL,
        CONSTRAINT fk_hr_prob_unit FOREIGN KEY (org_unit_id) REFERENCES org_units(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 3. hr_contracts — Quản lý Hợp đồng lao động
    await conn.query(`
      CREATE TABLE IF NOT EXISTS hr_contracts (
        id INT NOT NULL AUTO_INCREMENT,
        employee_code VARCHAR(32) NOT NULL,
        user_id INT NULL,
        contract_number VARCHAR(100) NOT NULL,
        contract_type ENUM('PROBATION','FIXED_12M','FIXED_36M','INDEFINITE','SEASONAL') NOT NULL DEFAULT 'FIXED_12M',
        start_date DATE NOT NULL,
        end_date DATE NULL,
        base_salary DECIMAL(15,2) NULL,
        insurance_salary DECIMAL(15,2) NULL,
        allowance_summary VARCHAR(500) NULL,
        status ENUM('ACTIVE','EXPIRED','TERMINATED','RENEWED') NOT NULL DEFAULT 'ACTIVE',
        attachment_url VARCHAR(500) NULL,
        signed_date DATE NULL,
        note TEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_hr_contracts_emp (employee_code, status),
        KEY idx_hr_contracts_end (status, end_date),
        CONSTRAINT fk_hr_contracts_user FOREIGN KEY (user_id) REFERENCES nhanvien(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 4. hr_employee_events — Timeline Biến động nhân sự toàn vòng đời
    await conn.query(`
      CREATE TABLE IF NOT EXISTS hr_employee_events (
        id INT NOT NULL AUTO_INCREMENT,
        employee_code VARCHAR(32) NOT NULL,
        user_id INT NULL,
        event_type ENUM(
          'HIRED_FROM_CV','PROBATION_START','PROBATION_PASS','PROBATION_EXTEND','PROBATION_FAIL',
          'CONTRACT_SIGNED','APPOINTMENT','CONCURRENT_ADDED','TRANSFER','SALARY_ADJUST',
          'AWARD','DISCIPLINE','RESIGNED','OTHER'
        ) NOT NULL DEFAULT 'OTHER',
        event_date DATE NOT NULL,
        title VARCHAR(255) NOT NULL,
        description TEXT NULL,
        decision_number VARCHAR(100) NULL,
        metadata_json JSON NULL,
        created_by INT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_hr_events_emp_date (employee_code, event_date DESC),
        CONSTRAINT fk_hr_events_user FOREIGN KEY (user_id) REFERENCES nhanvien(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 5. hr_documents — Kho giấy tờ số hóa (bao gồm file CV gốc sau khi Pass PV)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS hr_documents (
        id INT NOT NULL AUTO_INCREMENT,
        employee_code VARCHAR(32) NOT NULL,
        user_id INT NULL,
        doc_type ENUM('CV','ID_CARD','DEGREE','CERTIFICATE','HEALTH_CHECK','CONTRACT','DECISION','OTHER') NOT NULL DEFAULT 'OTHER',
        title VARCHAR(255) NOT NULL,
        file_url VARCHAR(500) NOT NULL,
        file_name VARCHAR(255) NULL,
        issued_date DATE NULL,
        expiry_date DATE NULL,
        note TEXT NULL,
        created_by INT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_hr_docs_emp (employee_code, doc_type),
        KEY idx_hr_docs_expiry (expiry_date),
        CONSTRAINT fk_hr_docs_user FOREIGN KEY (user_id) REFERENCES nhanvien(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    console.log('[hr-lifecycle] All 5 HR Lifecycle tables created/verified successfully!');

    // 6. Idempotent column upgrades on hr_candidates for Pass-CV Interview Scheduling & P2 Scorecard
    const candidateCols = [
      ['interview_location', 'VARCHAR(255) NULL AFTER interview_date'],
      ['interviewer_user_id', 'INT NULL AFTER interview_location'],
      ['job_description', 'TEXT NULL AFTER applied_position_title'],
      ['p2_preliminary_scores', 'JSON NULL AFTER interview_notes'],
    ];
    for (const [colName, colDef] of candidateCols) {
      const [exists] = await conn.query(
        `SELECT COLUMN_NAME FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hr_candidates' AND COLUMN_NAME = ?`,
        [colName],
      );
      if (exists.length === 0) {
        await conn.query(`ALTER TABLE hr_candidates ADD COLUMN ${colName} ${colDef}`);
        console.log(`[hr-lifecycle] Added column hr_candidates.${colName}`);
      }
    }
  } finally {
    await conn.end();
  }
}

run().catch((err) => {
  console.error('[hr-lifecycle] Migration failed:', err);
  process.exit(1);
});
