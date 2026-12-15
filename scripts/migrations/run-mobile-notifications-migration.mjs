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
    console.log('=== Migrating user_device_tokens & notifications ===');

    await conn.query(`
      CREATE TABLE IF NOT EXISTS user_device_tokens (
        id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        employee_code VARCHAR(64) NOT NULL,
        user_id INT NULL,
        platform ENUM('android', 'ios', 'web') NOT NULL DEFAULT 'android',
        token VARCHAR(512) NOT NULL,
        device_name VARCHAR(150) NULL,
        app_version VARCHAR(32) NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        last_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_device_token (token(255)),
        KEY idx_device_emp (employee_code, is_active),
        KEY idx_device_user (user_id, is_active)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log('[+] Ensured table user_device_tokens');

    // Enhance existing notifications table for unified Attendance + Request notifications
    await ensureColumn(conn, 'notifications', 'employee_code', 'VARCHAR(64) NULL AFTER user_id');
    await ensureColumn(conn, 'notifications', 'title', 'VARCHAR(200) NULL AFTER employee_code');
    await ensureColumn(conn, 'notifications', 'category', 'VARCHAR(50) NULL AFTER title');
    await ensureIndex(conn, 'notifications', 'idx_notifications_emp_created', 'employee_code, created_at');

    // Allow user_id to be NULL when notification targets an Attendance-only employee without a DK Request users row
    try {
      await conn.query('ALTER TABLE notifications MODIFY COLUMN user_id INT NULL');
      console.log('[+] Allowed NULL on notifications.user_id');
    } catch (e) {
      console.log('[!] Note on notifications.user_id:', e.message);
    }

    console.log('=== Mobile Notifications Migration DONE ===');
  } finally {
    await conn.end();
  }
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
