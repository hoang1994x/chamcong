import 'dotenv/config';
import bcrypt from 'bcrypt';
import mysql from 'mysql2/promise';

const HOST = process.env.MYSQL_HOST || process.env.DB_HOST || '127.0.0.1';
const PORT = Number(process.env.MYSQL_PORT || process.env.DB_PORT || '3306');
const USER = process.env.MYSQL_USER || process.env.DB_USER || 'root';
const PASSWORD = process.env.MYSQL_PASSWORD ?? process.env.DB_PASSWORD ?? '';
const DB = process.env.MYSQL_DATABASE || process.env.DB_NAME || 'dkpharma_db';
const DEFAULT_PASS = process.env.DEFAULT_USER_PASSWORD || '123456@';
const DEFAULT_DOMAIN = process.env.DEFAULT_EMAIL_DOMAIN || 'dkpharma.io.vn';

async function main() {
  if (DB === 'mitacosql' || DB === 'dkdatabase') {
    throw new Error(`Refusing to modify backup source DB '${DB}'. Target must be unified DB (e.g. dkpharma_db).`);
  }

  const conn = await mysql.createConnection({
    host: HOST,
    port: PORT,
    user: USER,
    password: PASSWORD,
    database: DB,
    multipleStatements: true,
  });

  console.log(`=== UNIFYING PHONGBAN+TEAMS & NHANVIEN+USERS IN '${DB}' ===`);
  await conn.query('SET FOREIGN_KEY_CHECKS = 0');

  // =========================================================================
  // PART A: MERGE `teams` INTO `phongban` AND DROP `teams`
  // =========================================================================
  const [[hasTeams]] = await conn.query(
    `SELECT COUNT(*) c FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'teams'`,
    [DB],
  );

  if (Number(hasTeams.c) > 0) {
    console.log('[A1] Expanding phongban columns to absorb teams...');
    await conn.query(`ALTER TABLE phongban MODIFY COLUMN TenPhongBan VARCHAR(255) NOT NULL`);

    const [pbCols] = await conn.query(`SHOW COLUMNS FROM phongban`);
    const pbColSet = new Set(pbCols.map((c) => c.Field.toLowerCase()));
    if (!pbColSet.has('description')) {
      await conn.query(`ALTER TABLE phongban ADD COLUMN description TEXT NULL`);
    }
    if (!pbColSet.has('team_leader')) {
      await conn.query(`ALTER TABLE phongban ADD COLUMN team_leader INT NULL`);
    }
    if (!pbColSet.has('created_at')) {
      await conn.query(`ALTER TABLE phongban ADD COLUMN created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP`);
    }

    // Chuẩn hóa khoảng trắng tên phòng ban trước khi đặt UNIQUE
    await conn.query(`UPDATE phongban SET TenPhongBan = TRIM(TenPhongBan)`);

    // Sao chép description / team_leader / created_at từ teams vào các phòng đã khớp trong phongban
    const [teamRows] = await conn.query(`SELECT * FROM teams`);
    const [pbRows] = await conn.query(`SELECT MaPhongBan, TenPhongBan FROM phongban`);
    const pbByLower = new Map(pbRows.map((p) => [p.TenPhongBan.trim().toLowerCase(), p]));

    // Map đặc biệt: 'xưởng cơ điện' -> 'Cơ Điện'
    const specialAlias = new Map([['xưởng cơ điện', 'cơ điện']]);
    // Các bản ghi rác/lỗi font trong teams không đưa vào phongban
    const garbageTeams = new Set(['mai123456@']);

    let extraIdx = 1;
    for (const t of teamRows) {
      const cleanName = String(t.name || '').trim();
      const lower = cleanName.toLowerCase();
      if (!cleanName || garbageTeams.has(lower) || cleanName.includes('\uFFFD')) {
        console.log(`      Skipping garbage/corrupt team: "${cleanName}"`);
        continue;
      }

      const targetKey = specialAlias.get(lower) || lower;
      const existingPb = pbByLower.get(targetKey);
      if (existingPb) {
        await conn.query(
          `UPDATE phongban SET description = COALESCE(description, ?), team_leader = COALESCE(team_leader, ?), created_at = COALESCE(created_at, ?) WHERE MaPhongBan = ?`,
          [t.description || null, t.team_leader || null, t.created_at || null, existingPb.MaPhongBan],
        );
      } else {
        // Phòng chức năng duyệt đơn (VD: Công đoàn, Kế toán) -> thêm vào phongban với mã PBREQxx
        let newCode = `PBR${String(extraIdx).padStart(4, '0')}`;
        extraIdx += 1;
        await conn.query(
          `INSERT INTO phongban (MaPhongBan, TenPhongBan, description, team_leader, created_at) VALUES (?, ?, ?, ?, ?)`,
          [newCode, cleanName, t.description || null, t.team_leader || null, t.created_at || new Date()],
        );
        pbByLower.set(lower, { MaPhongBan: newCode, TenPhongBan: cleanName });
        console.log(`      Added functional department to phongban: ${newCode} -> "${cleanName}"`);
      }
    }

    // Đảm bảo UNIQUE KEY trên phongban(TenPhongBan)
    const [pbIdx] = await conn.query(`SHOW INDEX FROM phongban WHERE Column_name = 'TenPhongBan' AND Non_unique = 0`);
    if (pbIdx.length === 0) {
      await conn.query(`ALTER TABLE phongban ADD UNIQUE KEY uq_phongban_TenPhongBan (TenPhongBan)`);
    }

    // Chuẩn hóa giá trị department trên requesttypes & users trước khi trỏ FK sang phongban
    await conn.query(`UPDATE requesttypes SET despartmentName = TRIM(despartmentName) WHERE despartmentName IS NOT NULL`);
    await conn.query(`UPDATE requesttypes SET despartmentName = 'Cơ Điện' WHERE LOWER(TRIM(despartmentName)) = 'xưởng cơ điện'`);
    await conn.query(`UPDATE requesttypes SET despartmentName = 'Tổ chức' WHERE despartmentName IS NOT NULL AND despartmentName NOT IN (SELECT TenPhongBan FROM phongban)`);

    // Drop old FKs pointing to teams and repoint to phongban(TenPhongBan)
    const [fkTeams] = await conn.query(
      `SELECT TABLE_NAME, COLUMN_NAME, CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = ? AND REFERENCED_TABLE_NAME = 'teams'`,
      [DB],
    );
    for (const fk of fkTeams) {
      await conn.query(`ALTER TABLE \`${fk.TABLE_NAME}\` DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\``);
    }

    await conn.query(`DROP TABLE teams`);
    console.log('[A2] Dropped redundant table `teams`!');
  } else {
    console.log('[A] Table `teams` already merged & removed.');
  }

  // Đảm bảo FK requesttypes.despartmentName -> phongban(TenPhongBan)
  const [[hasRtFk]] = await conn.query(
    `SELECT COUNT(*) c FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'requesttypes' AND COLUMN_NAME = 'despartmentName' AND REFERENCED_TABLE_NAME = 'phongban'`,
    [DB],
  );
  if (Number(hasRtFk.c) === 0) {
    await conn.query(
      `ALTER TABLE requesttypes ADD CONSTRAINT fk_requesttypes_phongban FOREIGN KEY (despartmentName) REFERENCES phongban(TenPhongBan) ON DELETE RESTRICT ON UPDATE CASCADE`,
    );
  }

  // =========================================================================
  // PART B: MERGE `users` INTO `nhanvien` AND DROP `users`
  // =========================================================================
  const [[hasUsers]] = await conn.query(
    `SELECT COUNT(*) c FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users'`,
    [DB],
  );

  if (Number(hasUsers.c) > 0) {
    console.log('[B1] Restructuring nhanvien to become the single unified employee & account table...');

    // 1. Giữ FK checkinout.MaChamCong hoạt động khi đổi PK của nhanvien sang `id`
    const [fkNv] = await conn.query(
      `SELECT TABLE_NAME, COLUMN_NAME, CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = ? AND REFERENCED_TABLE_NAME = 'nhanvien'`,
      [DB],
    );
    for (const fk of fkNv) {
      await conn.query(`ALTER TABLE \`${fk.TABLE_NAME}\` DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\``);
    }

    // Kiểm tra cột `id`
    const [nvCols] = await conn.query(`SHOW COLUMNS FROM nhanvien`);
    const nvColSet = new Set(nvCols.map((c) => c.Field.toLowerCase()));

    // Chuyển PK từ MaChamCong -> UNIQUE(MaChamCong) và thêm id INT AUTO_INCREMENT PRIMARY KEY
    if (!nvColSet.has('id')) {
      // Đánh số tạm cho 194 nhân viên bắt đầu từ id = 100 để chừa id = 1, 2 cho users hiện có (ADMIN01, NV01)!
      await conn.query(`ALTER TABLE nhanvien DROP PRIMARY KEY, ADD UNIQUE KEY uq_nhanvien_MaChamCong (MaChamCong)`);
      await conn.query(`ALTER TABLE nhanvien ADD COLUMN id INT NULL FIRST`);
      await conn.query(`SET @rn := 100; UPDATE nhanvien SET id = (@rn := @rn + 1) ORDER BY MaChamCong ASC;`);
      await conn.query(`ALTER TABLE nhanvien MODIFY COLUMN id INT NOT NULL AUTO_INCREMENT, ADD PRIMARY KEY (id)`);
    }

    // Nới rộng các cột chia sẻ để tương thích 100% với DK Request
    await conn.query(`
      ALTER TABLE nhanvien
        MODIFY COLUMN TenNhanVien VARCHAR(255) NOT NULL DEFAULT '',
        MODIFY COLUMN ChucVu VARCHAR(100) NULL,
        MODIFY COLUMN DienThoaiLienHe VARCHAR(50) NULL,
        MODIFY COLUMN Email VARCHAR(255) NULL,
        MODIFY COLUMN PassWord VARCHAR(255) NULL
    `);

    const extraCols = [
      ['department', `ALTER TABLE nhanvien ADD COLUMN department VARCHAR(255) NOT NULL DEFAULT 'Tổ chức'`],
      ['avatar', `ALTER TABLE nhanvien ADD COLUMN avatar VARCHAR(255) NULL`],
      ['sex', `ALTER TABLE nhanvien ADD COLUMN sex VARCHAR(20) NULL`],
      ['createat', `ALTER TABLE nhanvien ADD COLUMN createAt TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP`],
      ['updateat', `ALTER TABLE nhanvien ADD COLUMN updateAt TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`],
      ['deleted_at', `ALTER TABLE nhanvien ADD COLUMN deleted_at DATETIME NULL`],
    ];
    for (const [colName, ddl] of extraCols) {
      if (!nvColSet.has(colName)) {
        await conn.query(ddl);
      }
    }

    // Đồng bộ cột department & sex từ phongban & GioiTinh cho 194 nhân viên thật
    await conn.query(`
      UPDATE nhanvien nv
      LEFT JOIN phongban pb ON pb.MaPhongBan = nv.MaPhongBan
      SET nv.department = COALESCE(NULLIF(TRIM(pb.TenPhongBan), ''), 'Tổ chức'),
          nv.sex = CASE WHEN nv.GioiTinh = 1 THEN 'Nam' WHEN nv.GioiTinh = 0 THEN 'Nữ' ELSE nv.sex END
    `);

    // Làm sạch Email trùng / trống trong nhanvien & đặt mật khẩu bcrypt mặc định cho nhân viên chưa có bcrypt
    const defaultHash = await bcrypt.hash(DEFAULT_PASS, 10);
    const [allNv] = await conn.query(
      `SELECT id, MaNhanVien, Email, PassWord, NghiViecTamThoi FROM nhanvien ORDER BY COALESCE(NghiViecTamThoi, 0) ASC, id ASC`,
    );
    const [existingUsers] = await conn.query(`SELECT * FROM users ORDER BY id ASC`);

    // Tập email đang giữ chỗ bởi bảng users hiện có
    const usedEmails = new Set(existingUsers.map((u) => String(u.email || '').trim().toLowerCase()).filter(Boolean));
    const usedEmpCodes = new Set(existingUsers.map((u) => String(u.employee_code || '').trim().toUpperCase()).filter(Boolean));

    for (const nv of allNv) {
      const empCode = String(nv.MaNhanVien || '').trim();
      let email = String(nv.Email || '').trim().toLowerCase();
      if (!email || usedEmails.has(email)) {
        email = `${empCode.toLowerCase()}@${DEFAULT_DOMAIN}`;
        let suffix = 1;
        while (usedEmails.has(email)) {
          email = `${empCode.toLowerCase()}_${suffix}@${DEFAULT_DOMAIN}`;
          suffix += 1;
        }
      }
      usedEmails.add(email);

      const pwd = String(nv.PassWord || '');
      const nextPwd = pwd.startsWith('$2') ? pwd : defaultHash;

      await conn.query(`UPDATE nhanvien SET Email = ?, PassWord = ? WHERE id = ?`, [email, nextPwd, nv.id]);
    }

    // Đưa các bản ghi từ bảng `users` vào `nhanvien` (GIỮ NGUYÊN id = 1, 2... để không hỏng 23 khóa ngoại!)
    const [pbList] = await conn.query(`SELECT MaPhongBan, TenPhongBan FROM phongban`);
    const pbMapByName = new Map(pbList.map((p) => [p.TenPhongBan.trim().toLowerCase(), p]));
    const fallbackPb = pbMapByName.get('tổ chức') || pbList[0];

    let negMachineId = -1;
    for (const u of existingUsers) {
      const empCode = String(u.employee_code || `USR${u.id}`).trim();
      const deptKey = String(u.department || '').trim().toLowerCase();
      const matchedPb = pbMapByName.get(deptKey) || fallbackPb;

      // Nếu employee_code đã tồn tại trong nhanvien thì cập nhật trực tiếp bản ghi đó?
      // Kiểm tra xem có bản ghi trùng employee_code không
      const [foundNv] = await conn.query(`SELECT id, MaChamCong FROM nhanvien WHERE TRIM(MaNhanVien) = ? LIMIT 1`, [empCode]);
      if (foundNv.length > 0) {
        // Cập nhật thông tin account vào bản ghi nhanvien và đổi id khớp u.id (nếu khác)
        const oldId = foundNv[0].id;
        await conn.query(
          `UPDATE nhanvien
           SET id = ?, TenNhanVien = ?, department = ?, MaPhongBan = ?, ChucVu = ?, Email = ?,
               avatar = ?, DienThoaiLienHe = ?, PassWord = ?, sex = ?, createAt = ?, updateAt = ?, deleted_at = ?
           WHERE id = ?`,
          [
            u.id,
            u.name,
            matchedPb.TenPhongBan,
            matchedPb.MaPhongBan,
            u.position || null,
            u.email,
            u.avatar || null,
            u.phoneNumber || null,
            u.password,
            u.sex || null,
            u.createAt || new Date(),
            u.updateAt || new Date(),
            u.deleted_at || null,
            oldId,
          ],
        );
      } else {
        // Tài khoản hệ thống chưa có trong nhanvien (VD: ADMIN01, NV01) -> chèn với MaChamCong âm & NghiViecTamThoi=1, UserEnable='False'
        // để KHÔNG bị lẫn vào bảng chấm công/bảng lương nhưng vẫn đăng nhập & duyệt Request bình thường!
        while (true) {
          const [[chk]] = await conn.query(`SELECT COUNT(*) c FROM nhanvien WHERE MaChamCong = ?`, [negMachineId]);
          if (Number(chk.c) === 0) break;
          negMachineId -= 1;
        }
        await conn.query(
          `INSERT INTO nhanvien
            (id, MaNhanVien, TenNhanVien, MaChamCong, TenChamCong, MaPhongBan, department, ChucVu,
             Email, avatar, DienThoaiLienHe, PassWord, sex, UserEnable, NghiViecTamThoi, createAt, updateAt, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'False', 1, ?, ?, ?)`,
          [
            u.id,
            empCode,
            u.name,
            negMachineId,
            u.name,
            matchedPb.MaPhongBan,
            matchedPb.TenPhongBan,
            u.position || null,
            u.email,
            u.avatar || null,
            u.phoneNumber || null,
            u.password,
            u.sex || null,
            u.createAt || new Date(),
            u.updateAt || new Date(),
            u.deleted_at || null,
          ],
        );
        negMachineId -= 1;
      }
    }

    // Đảm bảo UNIQUE KEY trên Email và MaNhanVien, và FK department -> phongban(TenPhongBan)
    const [emailIdx] = await conn.query(`SHOW INDEX FROM nhanvien WHERE Column_name = 'Email' AND Non_unique = 0`);
    if (emailIdx.length === 0) {
      await conn.query(`ALTER TABLE nhanvien ADD UNIQUE KEY uq_nhanvien_Email (Email)`);
    }
    const [empIdx] = await conn.query(`SHOW INDEX FROM nhanvien WHERE Column_name = 'MaNhanVien' AND Non_unique = 0`);
    if (empIdx.length === 0) {
      await conn.query(`ALTER TABLE nhanvien ADD UNIQUE KEY uq_nhanvien_MaNhanVien (MaNhanVien)`);
    }

    // Chuyển toàn bộ 23 Foreign Keys đang trỏ sang `users(id)` về `nhanvien(id)`!
    const [fkUsers] = await conn.query(
      `SELECT kcu.TABLE_NAME, kcu.COLUMN_NAME, kcu.CONSTRAINT_NAME, rc.UPDATE_RULE, rc.DELETE_RULE
       FROM information_schema.KEY_COLUMN_USAGE kcu
       INNER JOIN information_schema.REFERENTIAL_CONSTRAINTS rc
         ON rc.CONSTRAINT_SCHEMA = kcu.TABLE_SCHEMA AND rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
       WHERE kcu.TABLE_SCHEMA = ? AND kcu.REFERENCED_TABLE_NAME = 'users'`,
      [DB],
    );

    console.log(`[B2] Repointing ${fkUsers.length} foreign keys from users(id) -> nhanvien(id)...`);
    for (const fk of fkUsers) {
      const targetTable = fk.TABLE_NAME === 'teams' ? 'phongban' : fk.TABLE_NAME;
      // Kiểm tra xem constraint còn tồn tại không
      const [[exists]] = await conn.query(
        `SELECT COUNT(*) c FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
        [DB, targetTable, fk.CONSTRAINT_NAME],
      );
      if (Number(exists.c) > 0) {
        await conn.query(`ALTER TABLE \`${targetTable}\` DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\``);
      }
      const newConstraint = `fk_${targetTable}_${fk.COLUMN_NAME}_nv`.slice(0, 60);
      await conn.query(
        `ALTER TABLE \`${targetTable}\` ADD CONSTRAINT \`${newConstraint}\`
         FOREIGN KEY (\`${fk.COLUMN_NAME}\`) REFERENCES nhanvien(id)
         ON DELETE ${fk.DELETE_RULE} ON UPDATE ${fk.UPDATE_RULE}`,
      );
    }

    // Thêm FK cho phongban.team_leader -> nhanvien(id) nếu chưa có
    const [[hasLeaderFk]] = await conn.query(
      `SELECT COUNT(*) c FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'phongban' AND COLUMN_NAME = 'team_leader' AND REFERENCED_TABLE_NAME = 'nhanvien'`,
      [DB],
    );
    if (Number(hasLeaderFk.c) === 0) {
      await conn.query(
        `ALTER TABLE phongban ADD CONSTRAINT fk_phongban_team_leader FOREIGN KEY (team_leader) REFERENCES nhanvien(id) ON DELETE SET NULL ON UPDATE CASCADE`,
      );
    }

    // Thêm FK nhanvien.department -> phongban(TenPhongBan)
    await conn.query(
      `ALTER TABLE nhanvien ADD CONSTRAINT fk_nhanvien_department_pb FOREIGN KEY (department) REFERENCES phongban(TenPhongBan) ON DELETE RESTRICT ON UPDATE CASCADE`,
    );

    // Phục hồi FK checkinout.MaChamCong -> nhanvien(MaChamCong)
    await conn.query(
      `ALTER TABLE checkinout ADD CONSTRAINT fk_CheckInOut_NHANVIEN FOREIGN KEY (MaChamCong) REFERENCES nhanvien(MaChamCong) ON DELETE CASCADE ON UPDATE CASCADE`,
    );

    // Xóa bảng `users` thừa!
    await conn.query(`DROP TABLE users`);
    console.log('[B3] Dropped redundant table `users`!');
  } else {
    console.log('[B] Table `users` already merged & removed.');
  }

  // Đảm bảo DEFAULT cho các cột NOT NULL để Prisma INSERT không bị lỗi strict mode trước khi trigger chạy
  await conn.query(`ALTER TABLE phongban MODIFY COLUMN MaPhongBan CHAR(7) NOT NULL DEFAULT ''`);
  await conn.query(`ALTER TABLE nhanvien MODIFY COLUMN MaNhanVien VARCHAR(20) NOT NULL DEFAULT '', MODIFY COLUMN MaChamCong INT NOT NULL DEFAULT 0`);

  // =========================================================================
  // PART C: 2-WAY SYNC TRIGGERS (phongban <-> nhanvien)
  // =========================================================================
  console.log('[C] Installing 2-way sync triggers on phongban & nhanvien...');
  await conn.query(`DROP TRIGGER IF EXISTS trg_phongban_before_insert`);
  await conn.query(`
    CREATE TRIGGER trg_phongban_before_insert
    BEFORE INSERT ON phongban
    FOR EACH ROW
    BEGIN
      IF NEW.MaPhongBan IS NULL OR TRIM(NEW.MaPhongBan) = '' THEN
        SET NEW.MaPhongBan = CONCAT('PB', LPAD(FLOOR(10000 + RAND() * 89999), 5, '0'));
      END IF;
      SET NEW.TenPhongBan = TRIM(NEW.TenPhongBan);
    END
  `);

  await conn.query(`DROP TRIGGER IF EXISTS trg_nhanvien_before_insert`);
  await conn.query(`
    CREATE TRIGGER trg_nhanvien_before_insert
    BEFORE INSERT ON nhanvien
    FOR EACH ROW
    BEGIN
      DECLARE v_ma_pb CHAR(7);
      DECLARE v_ten_pb VARCHAR(255);

      IF (NEW.MaPhongBan IS NULL OR TRIM(NEW.MaPhongBan) = '') AND NEW.department IS NOT NULL AND TRIM(NEW.department) <> '' THEN
        SELECT MaPhongBan INTO v_ma_pb FROM phongban WHERE TenPhongBan = TRIM(NEW.department) LIMIT 1;
        IF v_ma_pb IS NOT NULL THEN
          SET NEW.MaPhongBan = v_ma_pb;
        END IF;
      ELSEIF (NEW.department IS NULL OR TRIM(NEW.department) = '' OR NEW.department = 'Tổ chức') AND NEW.MaPhongBan IS NOT NULL AND TRIM(NEW.MaPhongBan) <> '' THEN
        SELECT TenPhongBan INTO v_ten_pb FROM phongban WHERE MaPhongBan = NEW.MaPhongBan LIMIT 1;
        IF v_ten_pb IS NOT NULL THEN
          SET NEW.department = v_ten_pb;
        END IF;
      END IF;

      IF NEW.MaNhanVien IS NULL OR TRIM(NEW.MaNhanVien) = '' THEN
        SET NEW.MaNhanVien = CONCAT('NV', LPAD(FLOOR(100000 + RAND() * 899999), 6, '0'));
      END IF;

      IF NEW.Email IS NULL OR TRIM(NEW.Email) = '' THEN
        SET NEW.Email = CONCAT(LOWER(TRIM(NEW.MaNhanVien)), '@${DEFAULT_DOMAIN}');
      END IF;

      IF NEW.MaChamCong IS NULL OR NEW.MaChamCong = 0 THEN
        SET NEW.MaChamCong = -1 * (FLOOR(100000 + RAND() * 899999));
      END IF;

      IF NEW.sex IS NULL AND NEW.GioiTinh IS NOT NULL THEN
        SET NEW.sex = IF(NEW.GioiTinh = 1, 'Nam', 'Nữ');
      END IF;
    END
  `);

  await conn.query(`DROP TRIGGER IF EXISTS trg_nhanvien_before_update`);
  await conn.query(`
    CREATE TRIGGER trg_nhanvien_before_update
    BEFORE UPDATE ON nhanvien
    FOR EACH ROW
    BEGIN
      DECLARE v_ma_pb CHAR(7);
      DECLARE v_ten_pb VARCHAR(255);

      IF NEW.MaPhongBan <> OLD.MaPhongBan AND NEW.MaPhongBan IS NOT NULL THEN
        SELECT TenPhongBan INTO v_ten_pb FROM phongban WHERE MaPhongBan = NEW.MaPhongBan LIMIT 1;
        IF v_ten_pb IS NOT NULL THEN
          SET NEW.department = v_ten_pb;
        END IF;
      ELSEIF NEW.department <> OLD.department AND NEW.department IS NOT NULL THEN
        SELECT MaPhongBan INTO v_ma_pb FROM phongban WHERE TenPhongBan = TRIM(NEW.department) LIMIT 1;
        IF v_ma_pb IS NOT NULL THEN
          SET NEW.MaPhongBan = v_ma_pb;
        END IF;
      END IF;
    END
  `);

  await conn.query('SET FOREIGN_KEY_CHECKS = 1');

  // Verification
  const [[tblCnt]] = await conn.query(
    `SELECT COUNT(*) c FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'`,
    [DB],
  );
  const [[pbCnt]] = await conn.query(`SELECT COUNT(*) c FROM phongban`);
  const [[nvCnt]] = await conn.query(`SELECT COUNT(*) c FROM nhanvien`);
  const [[vw1]] = await conn.query(`SELECT COUNT(*) c FROM vw_nhanvien_hrm`);
  const [[vw2]] = await conn.query(`SELECT COUNT(*) c FROM vw_chamcong_hrm`);
  const [fkCheck] = await conn.query(
    `SELECT COUNT(*) c FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = ? AND REFERENCED_TABLE_NAME IN ('teams','users')`,
    [DB],
  );

  console.log('=== VERIFICATION SUMMARY ===');
  console.log(`Total tables in ${DB}: ${tblCnt.c} (dropped teams & users -> 103 tables)`);
  console.log(`Unified phongban rows : ${pbCnt.c}`);
  console.log(`Unified nhanvien rows : ${nvCnt.c} (194 real employees + 2 system accounts)`);
  console.log(`Views OK -> vw_nhanvien_hrm=${vw1.c}, vw_chamcong_hrm=${vw2.c}`);
  console.log(`Orphan FKs still pointing to teams/users: ${fkCheck[0].c}`);

  await conn.end();
}

main().catch((err) => {
  console.error('Table unification failed:', err.message);
  process.exit(1);
});
