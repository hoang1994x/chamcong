import { randomBytes } from 'node:crypto';
import * as fs from 'fs';
import * as path from 'path';
import csvParser from 'csv-parser';
import { prismaClient } from './prisma/prisma.service';

async function readCsv<T>(filePath: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const results: T[] = [];
    if (!fs.existsSync(filePath)) {
      console.warn(`[Seed] File not found: ${filePath}`);
      return resolve([]);
    }
    fs.createReadStream(filePath)
      .pipe(csvParser())
      .on('data', (data) => results.push(data))
      .on('end', () => resolve(results))
      .on('error', (error) => reject(error));
  });
}

async function runSeed() {
  console.log('--- STARTING DATABASE SEEDING (PRISMA 7) ---');
  await prismaClient.$connect();
  console.log('[Seed] Prisma 7 connected to database successfully.');

  const masterDataDir = path.join(__dirname, '../../masterData');
  const databaseDir = path.join(__dirname, '../../database');

  // 1. Nạp users.csv & lấy danh sách phòng ban động
  const usersFile = path.join(masterDataDir, 'users.csv');
  const rawUsers: any[] = await readCsv(usersFile);

  const uniqueDepartments = Array.from(
    new Set(rawUsers.map((u) => u.department?.trim()).filter(Boolean)),
  );
  for (const depName of uniqueDepartments) {
    try {
      await prismaClient.teams.upsert({
        where: { name: depName },
        update: {},
        create: {
          name: depName,
          description: `Bộ phận ${depName}`,
          created_at: new Date(),
        },
      });
    } catch {}
  }
  console.log(
    `[Seed] Seeded ${uniqueDepartments.length} unique departments dynamically from users data.`,
  );

  let usersInserted = 0;
  for (const u of rawUsers) {
    if (!u.id || !u.name || !u.email) continue;
    try {
      const numId = parseInt(u.id, 10);
      const existing = await prismaClient.users.findUnique({
        where: { id: numId },
      });
      if (!existing) {
        await prismaClient.users.create({
          data: {
            id: numId,
            name: u.name,
            department: u.department || 'Tổ chức ',
            position: u.position || 'NV',
            email: u.email,
            phoneNumber: u.phoneNumber || null,
            password:
              u.password || process.env.DEFAULT_USER_PASSWORD || randomBytes(24).toString('hex'),
            sex: u.sex || 'Nam',
            avatar: u.avatar || null,
            createAt: u.createAt ? new Date(u.createAt) : new Date(),
            updateAt: u.updateAt ? new Date(u.updateAt) : new Date(),
          },
        });
        usersInserted++;
      }
    } catch (err: any) {
      console.warn(`[Seed User Error] ID ${u.id}:`, err.message || err);
    }
  }
  console.log(`[Seed] Seeded ${usersInserted} new users from users.csv.`);

  // 2. Chạy SQL organization_request_types.sql nếu có
  const sqlFile = path.join(databaseDir, 'organization_request_types.sql');
  if (fs.existsSync(sqlFile)) {
    console.log('[Seed] Executing organization_request_types.sql...');
    const sqlContent = fs.readFileSync(sqlFile, 'utf8');
    const statements = sqlContent
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    for (const stmt of statements) {
      try {
        await prismaClient.$executeRawUnsafe(stmt);
      } catch {
        // bỏ qua nếu đã tồn tại
      }
    }
  }

  // 3. Nạp User manager.csv
  const managerFile = path.join(masterDataDir, 'User manager.csv');
  const rawManagers: any[] = await readCsv(managerFile);
  let managersInserted = 0;
  for (const m of rawManagers) {
    if (!m.user_id || !m.manager_id) continue;
    try {
      const userId = parseInt(m.user_id, 10);
      const managerId = parseInt(m.manager_id, 10);
      const level = parseInt(m.level || '1', 10);
      const existing = await prismaClient.user_managers.findFirst({
        where: { user_id: userId, level },
      });
      if (!existing) {
        await prismaClient.user_managers.create({
          data: {
            user_id: userId,
            manager_id: managerId,
            level,
          },
        });
        managersInserted++;
      }
    } catch {}
  }
  console.log(`[Seed] Seeded ${managersInserted} manager associations.`);

  // 4. Nạp masterData.csv (Văn phòng phẩm)
  const vppFile = path.join(masterDataDir, 'masterData.csv');
  if (fs.existsSync(vppFile)) {
    const rawContent = fs.readFileSync(vppFile, 'utf8');
    const lines = rawContent
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    let vppInserted = 0;
    for (const line of lines) {
      const parts = line.split(',');
      if (parts.length >= 3) {
        const product_code = parts[0].trim();
        const product_name = parts[1].trim();
        const unit = parts[2].trim();
        try {
          const existing = await prismaClient.items.findUnique({
            where: { product_code },
          });
          if (!existing) {
            await prismaClient.items.create({
              data: {
                product_code,
                product_name,
                unit,
                created_at: new Date(),
                updated_at: new Date(),
              },
            });
            vppInserted++;
          }
        } catch {}
      }
    }
    console.log(
      `[Seed] Seeded ${vppInserted} stationery items from masterData.csv.`,
    );
  }

  console.log('--- DATABASE SEEDING COMPLETED SUCCESSFULLY ---');
  await prismaClient.$disconnect();
}

runSeed().catch((err) => {
  console.error('[Seed Error]:', err);
  process.exit(1);
});
