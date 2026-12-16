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

const EQUIPMENT_PURCHASE_FORM_SCHEMA = {
  fields: [
    {
      name: 'purchaseCategory',
      label: 'Phân loại mua sắm',
      type: 'select',
      required: true,
      options: [
        { value: 'NEW_EQUIPMENT', label: 'Mua thiết bị / máy móc mới (cấp mã tài sản)' },
        { value: 'SPARE_PART', label: 'Mua phụ tùng / vật tư thay thế sửa chữa' },
        { value: 'TOOL_CONSUMABLE', label: 'Dụng cụ / vật tư tiêu hao kỹ thuật' },
      ],
    },
    {
      name: 'linkedEquipmentCode',
      label: 'Mã thiết bị liên quan (nếu sửa máy bên App Thiết bị)',
      type: 'text',
      required: false,
      placeholder: 'VD: EQ-2026-001 (để trống nếu mua máy mới)',
    },
    {
      name: 'linkedMaintenanceOrderId',
      label: 'Mã lệnh sửa chữa / bảo trì CMMS (nếu có)',
      type: 'text',
      required: false,
      placeholder: 'VD: MO-2026-012',
    },
    {
      name: 'suggestedVendor',
      label: 'Nhà cung cấp đề xuất',
      type: 'text',
      required: false,
      placeholder: 'Tên nhà cung cấp / đơn vị báo giá',
    },
    {
      name: 'estimatedTotal',
      label: 'Tổng dự toán (VNĐ)',
      type: 'number',
      required: true,
      placeholder: 'VD: 50000000',
    },
    {
      name: 'neededByDate',
      label: 'Ngày cần hàng dự kiến',
      type: 'date',
      required: false,
    },
    {
      name: 'itemsText',
      label: 'Danh sách thiết bị / vật tư, thông số kỹ thuật & số lượng',
      type: 'textarea',
      required: true,
      placeholder: '1. Máy dập viên ZP-17 (inox 316L, chuẩn GMP) - SL: 1 - Đơn giá: 250.000.000đ',
    },
    {
      name: 'reason',
      label: 'Lý do & Mục đích đầu tư / thay thế',
      type: 'textarea',
      required: true,
    },
  ],
};

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'dkpharma_db',
  });

  try {
    console.log('=== Migrating DK Request <-> CMMS Equipment Integration ===');

    await ensureColumn(conn, 'requests', 'parent_request_id', 'INT NULL AFTER requestType_id');
    await ensureColumn(conn, 'requests', 'external_ref_json', 'LONGTEXT NULL AFTER form_data');
    await ensureIndex(conn, 'requests', 'idx_requests_parent', 'parent_request_id');

    await conn.query(`
      CREATE TABLE IF NOT EXISTS equipment_purchase_links (
        id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        request_id INT NOT NULL,
        pr_code VARCHAR(50) NOT NULL,
        purchase_category VARCHAR(40) NOT NULL DEFAULT 'NEW_EQUIPMENT',
        linked_equipment_code VARCHAR(80) NULL,
        linked_maintenance_order_id VARCHAR(80) NULL,
        estimated_total DECIMAL(18,2) NULL,
        cmms_case_id INT NULL,
        cmms_case_code VARCHAR(80) NULL,
        cmms_status VARCHAR(40) NOT NULL DEFAULT 'WAITING_CMMS',
        handover_json LONGTEXT NULL,
        webhook_sent_at TIMESTAMP NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_eq_pr_request (request_id),
        KEY idx_eq_pr_status (cmms_status),
        KEY idx_eq_pr_cmms_case (cmms_case_code)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log('[+] Ensured table equipment_purchase_links');

    // Seed official Request Type: Đề nghị mua thiết bị & vật tư kỹ thuật
    const [existingType] = await conn.query(
      `SELECT id FROM requesttypes WHERE path = ? OR name = ? LIMIT 1`,
      ['/equipment-purchase', 'Đề nghị mua thiết bị & vật tư kỹ thuật'],
    );
    if (existingType.length === 0) {
      const [maxSort] = await conn.query('SELECT COALESCE(MAX(sort), 34) AS m FROM requesttypes');
      const nextSort = Number(maxSort[0].m || 34) + 1;
      const [deptRows] = await conn.query(
        `SELECT TenPhongBan FROM phongban
         WHERE TenPhongBan LIKE ? OR TenPhongBan LIKE ?
         ORDER BY CASE WHEN TenPhongBan LIKE ? THEN 0 ELSE 1 END
         LIMIT 1`,
        ['%Kỹ Thuật%', '%Cơ Điện%', '%Kỹ Thuật%'],
      );
      const deptName = deptRows[0]?.TenPhongBan || null;
      const [ins] = await conn.query(
        `INSERT INTO requesttypes
           (name, sort, path, description, despartmentName, created_at, approval_type, approval_deadline_hours, form_schema)
         VALUES (?, ?, ?, ?, ?, NOW(), 'sequential', 48, ?)`,
        [
          'Đề nghị mua thiết bị & vật tư kỹ thuật',
          nextSort,
          '/equipment-purchase',
          'Đề nghị mua thiết bị mới hoặc phụ tùng sửa chữa (liên thông tự động sang App Thiết bị CMMS sau khi duyệt)',
          deptName,
          JSON.stringify(EQUIPMENT_PURCHASE_FORM_SCHEMA),
        ],
      );
      console.log(`[+] Seeded requesttypes id=${ins.insertId}: Đề nghị mua thiết bị & vật tư kỹ thuật (dept=${deptName || 'NULL'})`);
    } else {
      console.log(`[=] Request type /equipment-purchase already exists (id=${existingType[0].id})`);
    }

    console.log('=== Equipment Procurement Migration DONE ===');
  } finally {
    await conn.end();
  }
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
