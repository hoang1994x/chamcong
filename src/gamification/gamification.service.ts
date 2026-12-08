import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createPool,
  Pool,
  PoolOptions,
  ResultSetHeader,
  RowDataPacket,
} from 'mysql2/promise';
import { AttendanceSummaryService } from '../attendance/services/attendance-summary.service';
import { AttendanceSettingsService } from '../settings/services/attendance-settings.service';
import {
  computePetLevelAndStage,
  EGG_PRICES,
  getDepartmentLeagueTier,
  MONTHLY_MILESTONES,
  PET_SPECIES_CATALOG,
  PetRarity,
  SPECIES_MAP,
  TREE_STAGES,
} from './gamification.catalog';

type ProfileRow = RowDataPacket & {
  id: number;
  machineUserId: number;
  employeeCode: string;
  activePetId: number | null;
  coins: number;
  totalExp: number;
  revivePotions: number;
  emergencyShields: number;
  silverEggs: number;
  goldEggs: number;
  unlockedBadges: string | null;
};

type PetRow = RowDataPacket & {
  id: number;
  machineUserId: number;
  species: string;
  rarity: PetRarity;
  colorVariant: string;
  customName: string;
  stage: number;
  level: number;
  exp: number;
  hunger: number;
  status: 'egg' | 'happy' | 'hungry' | 'hibernate';
  isHatched: number;
  hatchedAt: string | null;
  createdAt: string;
};

type DailyEventRow = RowDataPacket & {
  id: number;
  machineUserId: number;
  workDate: string;
  monthPeriod: string;
  source: string;
  resultType: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  minutesDiff: number;
  expDelta: number;
  hungerDelta: number;
  coinsDelta: number;
  earlyChestAvailable: number;
  earlyChestOpened: number;
  earlyChestCoins: number;
  luckyRank: number | null;
  luckyCoins: number;
  checkoutBonusAwarded: number;
  note: string | null;
};

type MonthlyProgressRow = RowDataPacket & {
  id: number;
  machineUserId: number;
  monthPeriod: string;
  onTimeDays: number;
  earlyDays: number;
  lateDays: number;
  absentDays: number;
  shieldedDays: number;
  workingDaysCount: number;
  monthlyCoinsEarned: number;
  claimedMilestones: string | null;
};

type DeptSeasonRow = RowDataPacket & {
  id: number;
  departmentName: string;
  monthPeriod: string;
  memberCount: number;
  treeLevel: number;
  treeName: string;
  onTimeRatePct: number;
  avgOnTimeDays: number;
  perfectDaysCount: number;
  score: number;
  leagueTier: string;
};

type PunchSourceRow = RowDataPacket & {
  MaChamCong: number;
  NgayCham: string;
  firstTime: string;
  hasAppPunch: number;
};

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function parseTimeToMinutes(hhmm?: string | null): number | null {
  if (!hhmm) return null;
  const m = String(hhmm).match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return Number.parseInt(m[1], 10) * 60 + Number.parseInt(m[2], 10);
}

@Injectable()
export class GamificationService {
  private readonly logger = new Logger(GamificationService.name);
  private readonly pool: Pool;
  private initPromise?: Promise<void>;
  private readonly lastSyncAt = new Map<string, number>();

  constructor(
    configService: ConfigService,
    private readonly summaryService: AttendanceSummaryService,
    private readonly settingsService: AttendanceSettingsService,
  ) {
    const mysqlPort = Number.parseInt(
      configService.get<string>('MYSQL_PORT', '3306'),
      10,
    );
    const options: PoolOptions = {
      host: configService.get<string>('MYSQL_HOST', '127.0.0.1'),
      port: Number.isNaN(mysqlPort) ? 3306 : mysqlPort,
      user: configService.get<string>('MYSQL_USER', 'root'),
      password: configService.get<string>('MYSQL_PASSWORD', ''),
      database: configService.get<string>('MYSQL_DATABASE', 'mitacosql'),
      charset: 'utf8mb4',
      connectionLimit: 5,
      dateStrings: true,
      waitForConnections: true,
    };
    this.pool = createPool(options);
  }

  private getCurrentVnDate(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  private getCurrentVnMonth(): string {
    return this.getCurrentVnDate().slice(0, 7);
  }

  private ensureInitialized() {
    if (!this.initPromise) {
      this.initPromise = this.initialize().catch((err) => {
        this.initPromise = undefined;
        throw err;
      });
    }
    return this.initPromise;
  }

  private async initialize() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_gam_profiles (
        id INT AUTO_INCREMENT PRIMARY KEY,
        machineUserId INT NOT NULL UNIQUE,
        employeeCode VARCHAR(64) NOT NULL DEFAULT '',
        activePetId INT NULL,
        coins INT NOT NULL DEFAULT 0,
        totalExp INT NOT NULL DEFAULT 0,
        revivePotions INT NOT NULL DEFAULT 1,
        emergencyShields INT NOT NULL DEFAULT 0,
        silverEggs INT NOT NULL DEFAULT 0,
        goldEggs INT NOT NULL DEFAULT 0,
        unlockedBadges TEXT NULL,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) DEFAULT CHARSET=utf8mb4
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_gam_pets (
        id INT AUTO_INCREMENT PRIMARY KEY,
        machineUserId INT NOT NULL,
        species VARCHAR(32) NOT NULL,
        rarity VARCHAR(16) NOT NULL DEFAULT 'common',
        colorVariant VARCHAR(32) NOT NULL,
        customName VARCHAR(64) NOT NULL,
        stage INT NOT NULL DEFAULT 0,
        level INT NOT NULL DEFAULT 0,
        exp INT NOT NULL DEFAULT 0,
        hunger INT NOT NULL DEFAULT 80,
        status VARCHAR(16) NOT NULL DEFAULT 'egg',
        isHatched TINYINT(1) NOT NULL DEFAULT 0,
        hatchedAt DATETIME NULL,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_gam_pet_user (machineUserId)
      ) DEFAULT CHARSET=utf8mb4
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_gam_daily_events (
        id INT AUTO_INCREMENT PRIMARY KEY,
        machineUserId INT NOT NULL,
        workDate DATE NOT NULL,
        monthPeriod VARCHAR(7) NOT NULL,
        source VARCHAR(32) NOT NULL DEFAULT 'RONALD_JACK',
        resultType VARCHAR(24) NOT NULL,
        checkInTime VARCHAR(16) NULL,
        checkOutTime VARCHAR(16) NULL,
        minutesDiff INT NOT NULL DEFAULT 0,
        expDelta INT NOT NULL DEFAULT 0,
        hungerDelta INT NOT NULL DEFAULT 0,
        coinsDelta INT NOT NULL DEFAULT 0,
        earlyChestAvailable TINYINT(1) NOT NULL DEFAULT 0,
        earlyChestOpened TINYINT(1) NOT NULL DEFAULT 0,
        earlyChestCoins INT NOT NULL DEFAULT 0,
        luckyRank INT NULL,
        luckyCoins INT NOT NULL DEFAULT 0,
        checkoutBonusAwarded TINYINT(1) NOT NULL DEFAULT 0,
        note VARCHAR(255) NULL,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_gam_daily_user_date (machineUserId, workDate),
        INDEX idx_gam_daily_month (monthPeriod)
      ) DEFAULT CHARSET=utf8mb4
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_gam_monthly_progress (
        id INT AUTO_INCREMENT PRIMARY KEY,
        machineUserId INT NOT NULL,
        monthPeriod VARCHAR(7) NOT NULL,
        onTimeDays INT NOT NULL DEFAULT 0,
        earlyDays INT NOT NULL DEFAULT 0,
        lateDays INT NOT NULL DEFAULT 0,
        absentDays INT NOT NULL DEFAULT 0,
        shieldedDays INT NOT NULL DEFAULT 0,
        workingDaysCount INT NOT NULL DEFAULT 22,
        monthlyCoinsEarned INT NOT NULL DEFAULT 0,
        claimedMilestones TEXT NULL,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_gam_monthly_user_period (machineUserId, monthPeriod)
      ) DEFAULT CHARSET=utf8mb4
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS att_gam_department_seasons (
        id INT AUTO_INCREMENT PRIMARY KEY,
        departmentName VARCHAR(128) NOT NULL,
        monthPeriod VARCHAR(7) NOT NULL,
        memberCount INT NOT NULL DEFAULT 0,
        treeLevel INT NOT NULL DEFAULT 1,
        treeName VARCHAR(64) NOT NULL DEFAULT 'Hạt Giống Dược Thảo',
        onTimeRatePct DECIMAL(5,2) NOT NULL DEFAULT 0,
        avgOnTimeDays DECIMAL(5,2) NOT NULL DEFAULT 0,
        perfectDaysCount INT NOT NULL DEFAULT 0,
        score DECIMAL(7,2) NOT NULL DEFAULT 0,
        leagueTier VARCHAR(16) NOT NULL DEFAULT 'bronze',
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_gam_dept_month (departmentName, monthPeriod)
      ) DEFAULT CHARSET=utf8mb4
    `);
  }

  private pickSpeciesForRarity(rarity: PetRarity, ownedSpecies: Set<string>) {
    const pool = PET_SPECIES_CATALOG.filter((s) => s.rarity === rarity);
    const unowned = pool.filter((s) => !ownedSpecies.has(s.code));
    const candidates = unowned.length > 0 ? unowned : pool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    const variant = chosen.variants[Math.floor(Math.random() * chosen.variants.length)];
    return { species: chosen, variant };
  }

  private async ensureProfileAndStarterPet(
    machineUserId: number,
    employeeCode = '',
  ): Promise<{ profile: ProfileRow; pets: PetRow[] }> {
    await this.ensureInitialized();

    const [existing] = await this.pool.execute<ProfileRow[]>(
      `SELECT * FROM att_gam_profiles WHERE machineUserId = ? LIMIT 1`,
      [machineUserId],
    );

    let profile = existing[0];
    if (!profile) {
      await this.pool.execute(
        `INSERT IGNORE INTO att_gam_profiles (machineUserId, employeeCode, coins, totalExp, revivePotions, unlockedBadges)
         VALUES (?, ?, 30, 0, 1, '[]')`,
        [machineUserId, employeeCode || ''],
      );
      const [reloaded] = await this.pool.execute<ProfileRow[]>(
        `SELECT * FROM att_gam_profiles WHERE machineUserId = ? LIMIT 1`,
        [machineUserId],
      );
      profile = reloaded[0];
    } else if (employeeCode && !profile.employeeCode) {
      await this.pool.execute(
        `UPDATE att_gam_profiles SET employeeCode = ? WHERE id = ?`,
        [employeeCode, profile.id],
      );
      profile.employeeCode = employeeCode;
    }

    let [pets] = await this.pool.execute<PetRow[]>(
      `SELECT * FROM att_gam_pets WHERE machineUserId = ? ORDER BY id ASC`,
      [machineUserId],
    );

    if (pets.length === 0) {
      const commonPool = PET_SPECIES_CATALOG.filter((s) => s.rarity === 'common');
      const idx = Math.abs(machineUserId) % commonPool.length;
      const chosen = commonPool[idx];
      const variant = chosen.variants[Math.abs(machineUserId * 7) % chosen.variants.length];

      const [res] = await this.pool.execute<ResultSetHeader>(
        `INSERT INTO att_gam_pets
          (machineUserId, species, rarity, colorVariant, customName, stage, level, exp, hunger, status, isHatched)
         VALUES (?, ?, ?, ?, ?, 0, 0, 0, 85, 'egg', 0)`,
        [machineUserId, chosen.code, chosen.rarity, variant.code, chosen.name],
      );
      await this.pool.execute(
        `UPDATE att_gam_profiles SET activePetId = ? WHERE id = ?`,
        [res.insertId, profile.id],
      );
      profile.activePetId = res.insertId;
      [pets] = await this.pool.execute<PetRow[]>(
        `SELECT * FROM att_gam_pets WHERE machineUserId = ? ORDER BY id ASC`,
        [machineUserId],
      );
    } else if (!profile.activePetId) {
      await this.pool.execute(
        `UPDATE att_gam_profiles SET activePetId = ? WHERE id = ?`,
        [pets[0].id, profile.id],
      );
      profile.activePetId = pets[0].id;
    }

    return { profile, pets };
  }

  /**
   * Đồng bộ dữ liệu chuyên cần tháng từ CheckInOut + ApprovedRequests + Ca làm việc
   * Có cache 60s cho mỗi tháng (trừ khi force=true) để cực nhanh và không gây tải DB.
   */
  async syncMonth(targetMonth?: string, force = false) {
    await this.ensureInitialized();
    const month = targetMonth || this.getCurrentVnMonth();
    const now = Date.now();
    const last = this.lastSyncAt.get(month) || 0;
    if (!force && now - last < 45_000) {
      return { month, cached: true };
    }
    this.lastSyncAt.set(month, now);

    const today = this.getCurrentVnDate();
    const summary = await this.summaryService.getMonthlySummary(month);
    const general = await this.settingsService.getGeneralSettings().catch(() => null);
    const shifts = await this.settingsService.listShifts().catch(() => []);

    const lateGraceMinutes = Number(general?.lateGraceMinutes ?? 10);
    const defaultShift =
      shifts.find((s) => s.id === general?.defaultShiftId) ||
      shifts.find((s) => s.code === 'HC') ||
      shifts[0] || { startTime: '08:00', endTime: '17:00' };
    const defaultStartMin = parseTimeToMinutes(defaultShift.startTime) ?? 480;

    // Xác định nguồn chấm (APP vs RONALD_JACK) và thứ tự chấm công trong ngày (Giờ Vàng May Mắn)
    const [yearStr, monthStr] = month.split('-');
    const year = Number.parseInt(yearStr, 10);
    const monthNum = Number.parseInt(monthStr, 10);
    const nextMonthYear = monthNum === 12 ? year + 1 : year;
    const nextMonthNum = monthNum === 12 ? 1 : monthNum + 1;
    const startDate = `${month}-01 00:00:00`;
    const endDate = `${nextMonthYear}-${String(nextMonthNum).padStart(2, '0')}-01 00:00:00`;

    const sourceMap = new Map<string, { hasApp: boolean; firstTime: string }>();
    const dailyRankMap = new Map<string, number>();

    try {
      const [punchRows] = await this.pool.execute<PunchSourceRow[]>(
        `SELECT
           MaChamCong,
           DATE_FORMAT(GioCham, '%Y-%m-%d') AS NgayCham,
           MIN(GioCham) AS firstTime,
           MAX(CASE WHEN NguonCham = 'APP' THEN 1 ELSE 0 END) AS hasAppPunch
         FROM CheckInOut
         WHERE GioCham >= ? AND GioCham < ?
         GROUP BY MaChamCong, DATE_FORMAT(GioCham, '%Y-%m-%d')
         ORDER BY NgayCham ASC, firstTime ASC`,
        [startDate, endDate],
      );

      const dayCounter = new Map<string, number>();
      for (const row of punchRows) {
        const key = `${row.MaChamCong}:${row.NgayCham}`;
        sourceMap.set(key, {
          hasApp: Boolean(row.hasAppPunch),
          firstTime: String(row.firstTime || ''),
        });
        const rank = (dayCounter.get(row.NgayCham) || 0) + 1;
        dayCounter.set(row.NgayCham, rank);
        dailyRankMap.set(key, rank);
      }
    } catch (err) {
      this.logger.warn(`Could not load CheckInOut source rank: ${(err as Error).message}`);
    }

    // Lấy toàn bộ daily events đã có của tháng để tránh tính lặp
    const [existingEvents] = await this.pool.execute<DailyEventRow[]>(
      `SELECT * FROM att_gam_daily_events WHERE monthPeriod = ?`,
      [month],
    );
    const eventMap = new Map<string, DailyEventRow>();
    for (const ev of existingEvents) {
      eventMap.set(`${ev.machineUserId}:${ev.workDate}`, ev);
    }

    const daysMeta = summary.daysMeta || [];
    const totalWorkingDaysInMonth = Math.max(
      1,
      daysMeta.filter((d: any) => !d.isWeekend && !d.isHoliday).length,
    );

    const deptAgg = new Map<
      string,
      {
        members: number;
        totalOnTimeDays: number;
        totalEvaluatedWorkDays: number;
        dayStats: Map<string, { presentOrShielded: number; lateOrAbsent: number }>;
      }
    >();

    for (const rec of summary.records || []) {
      const uid = Number(rec.machineUserId);
      if (!uid) continue;

      const deptName = rec.departmentName || 'Chưa phân phòng';
      if (!deptAgg.has(deptName)) {
        deptAgg.set(deptName, {
          members: 0,
          totalOnTimeDays: 0,
          totalEvaluatedWorkDays: 0,
          dayStats: new Map(),
        });
      }
      const dAgg = deptAgg.get(deptName)!;
      dAgg.members += 1;

      const { profile, pets } = await this.ensureProfileAndStarterPet(uid, rec.employeeCode);
      const activePet = pets.find((p) => p.id === profile.activePetId) || pets[0];

      let addedCoins = 0;
      let addedExp = 0;
      let hungerDeltaSum = 0;

      let onTimeDays = 0;
      let earlyDays = 0;
      let lateDays = 0;
      let absentDays = 0;
      let shieldedDays = 0;
      let monthlyCoinsEarned = 0;

      for (const dm of daysMeta) {
        if (dm.date > today) continue;
        const dayInfo = rec.days?.[dm.day];
        if (!dayInfo) continue;

        const key = `${uid}:${dm.date}`;
        const existingEv = eventMap.get(key);
        const srcInfo = sourceMap.get(key);
        const sourceLabel = srcInfo?.hasApp ? 'MOBILE_GPS' : 'RONALD_JACK';

        // Tìm giờ bắt đầu ca của ngày đó
        let shiftStartMin = defaultStartMin;
        const shiftLabel = dayInfo.plannedShiftLabel;
        if (shiftLabel) {
          const matchedShift = shifts.find(
            (s) =>
              shiftLabel.includes(s.code) ||
              shiftLabel.includes(s.name),
          );
          if (matchedShift) {
            shiftStartMin = parseTimeToMinutes(matchedShift.startTime) ?? defaultStartMin;
          }
        }

        const isHolidayOrWeekend = Boolean(dm.isWeekend || dm.isHoliday);
        const hasPunch = Number(dayInfo.punchCount || 0) > 0 && Boolean(dayInfo.checkIn);
        const dayStatus = String(dayInfo.status || '');
        const isShieldedStatus =
          dayStatus === 'leave' ||
          dayStatus === 'leave_half' ||
          dayStatus === 'holiday' ||
          dayStatus === 'weekend' ||
          dayStatus === 'confirmed' ||
          dayStatus === 'work_confirm';

        let resultType: 'early' | 'on_time' | 'late' | 'absent' | 'shielded' | null = null;
        let minutesDiff = 0;

        if (hasPunch) {
          const checkInMin = parseTimeToMinutes(dayInfo.checkIn);
          if (checkInMin !== null) {
            minutesDiff = checkInMin - shiftStartMin;
            if (minutesDiff <= -10) {
              resultType = 'early';
            } else if (minutesDiff <= lateGraceMinutes) {
              resultType = 'on_time';
            } else {
              resultType = 'late';
            }
          } else {
            resultType = 'on_time';
          }
        } else if (isShieldedStatus || isHolidayOrWeekend) {
          resultType = 'shielded';
        } else if (dm.date < today) {
          // Chỉ tính vắng cho các ngày ĐÃ QUA (không phạt ngày hôm nay khi chưa kết thúc ca)
          resultType = 'absent';
        }

        if (!resultType) continue;

        const hasCheckout = Number(dayInfo.punchCount || 0) >= 2 && Boolean(dayInfo.checkOut);
        const rank = dailyRankMap.get(key) || null;
        const isLuckyRank =
          hasPunch &&
          rank !== null &&
          (rank === 1 || rank === 10 || rank === 20 || rank === 50 || rank === 100);

        if (!existingEv) {
          let expDelta = 0;
          let hungerDelta = 0;
          let coinsDelta = 0;
          let earlyChestAvailable = 0;
          let luckyCoins = 0;
          let checkoutBonusAwarded = 0;
          let note = '';

          if (resultType === 'early') {
            expDelta = 25;
            hungerDelta = 30;
            coinsDelta = 20;
            earlyChestAvailable = 1;
            note = `Đến sớm ${Math.abs(minutesDiff)} phút`;
          } else if (resultType === 'on_time') {
            expDelta = 20;
            hungerDelta = 25;
            coinsDelta = 15;
            note = 'Vào ca đúng giờ';
          } else if (resultType === 'late') {
            expDelta = 5;
            hungerDelta = -15;
            coinsDelta = 0;
            note = `Đi muộn ${minutesDiff} phút`;
          } else if (resultType === 'absent') {
            expDelta = 0;
            hungerDelta = -35;
            coinsDelta = 0;
            note = 'Vắng không phép';
          } else if (resultType === 'shielded') {
            note = dm.isHoliday
              ? `Nghỉ lễ: ${dm.holidayName || 'Ngày lễ'}`
              : dayInfo.leaveType
                ? `Khiên nghỉ phép: ${dayInfo.leaveType}`
                : 'Ngày nghỉ định kỳ / Đơn duyệt';
          }

          if (hasCheckout && (resultType === 'early' || resultType === 'on_time' || resultType === 'late')) {
            expDelta += 10;
            hungerDelta += 10;
            coinsDelta += 5;
            checkoutBonusAwarded = 1;
          }

          if (isLuckyRank && (resultType === 'early' || resultType === 'on_time')) {
            luckyCoins = 20;
            coinsDelta += luckyCoins;
            note = `${note} • Giờ Vàng hạng #${rank} (+20 Xu)`;
          }

          await this.pool.execute(
            `INSERT INTO att_gam_daily_events
              (machineUserId, workDate, monthPeriod, source, resultType, checkInTime, checkOutTime,
               minutesDiff, expDelta, hungerDelta, coinsDelta, earlyChestAvailable, earlyChestOpened,
               earlyChestCoins, luckyRank, luckyCoins, checkoutBonusAwarded, note)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?)`,
            [
              uid,
              dm.date,
              month,
              resultType === 'shielded' ? 'LEAVE_SHIELD' : sourceLabel,
              resultType,
              dayInfo.checkIn || null,
              dayInfo.checkOut || null,
              minutesDiff,
              expDelta,
              hungerDelta,
              coinsDelta,
              earlyChestAvailable,
              isLuckyRank ? rank : null,
              luckyCoins,
              checkoutBonusAwarded,
              note,
            ],
          );

          addedCoins += coinsDelta;
          addedExp += expDelta;
          hungerDeltaSum += hungerDelta;
          monthlyCoinsEarned += coinsDelta;
        } else {
          // Nếu sáng đã chấm vào, chiều mới chấm ra → cộng bổ sung thưởng chấm RA
          if (
            hasCheckout &&
            !existingEv.checkoutBonusAwarded &&
            ['early', 'on_time', 'late'].includes(existingEv.resultType)
          ) {
            await this.pool.execute(
              `UPDATE att_gam_daily_events
               SET checkOutTime = ?, expDelta = expDelta + 10, hungerDelta = hungerDelta + 10,
                   coinsDelta = coinsDelta + 5, checkoutBonusAwarded = 1
               WHERE id = ?`,
              [dayInfo.checkOut || null, existingEv.id],
            );
            addedCoins += 5;
            addedExp += 10;
            hungerDeltaSum += 10;
            monthlyCoinsEarned += Number(existingEv.coinsDelta) + Number(existingEv.earlyChestCoins) + 5;
          } else {
            monthlyCoinsEarned += Number(existingEv.coinsDelta) + Number(existingEv.earlyChestCoins);
          }
        }

        // Thống kê tháng
        if (resultType === 'early') {
          earlyDays += 1;
          onTimeDays += 1;
        } else if (resultType === 'on_time') {
          onTimeDays += 1;
        } else if (resultType === 'late') {
          lateDays += 1;
        } else if (resultType === 'absent') {
          absentDays += 1;
        } else if (resultType === 'shielded' && !isHolidayOrWeekend) {
          shieldedDays += 1;
        }

        // Cộng dồn thống kê phòng ban (chỉ tính ngày làm việc bình thường)
        if (!isHolidayOrWeekend) {
          if (!dAgg.dayStats.has(dm.date)) {
            dAgg.dayStats.set(dm.date, { presentOrShielded: 0, lateOrAbsent: 0 });
          }
          const ds = dAgg.dayStats.get(dm.date)!;
          if (resultType === 'early' || resultType === 'on_time') {
            dAgg.totalOnTimeDays += 1;
            dAgg.totalEvaluatedWorkDays += 1;
            ds.presentOrShielded += 1;
          } else if (resultType === 'shielded') {
            ds.presentOrShielded += 1;
          } else if (resultType === 'late' || resultType === 'absent') {
            dAgg.totalEvaluatedWorkDays += 1;
            ds.lateOrAbsent += 1;
          }
        }
      }

      // Cập nhật Profile & Active Pet nếu có điểm mới phát sinh
      if (addedCoins !== 0 || addedExp !== 0 || hungerDeltaSum !== 0) {
        await this.pool.execute(
          `UPDATE att_gam_profiles SET coins = GREATEST(0, coins + ?), totalExp = totalExp + ? WHERE id = ?`,
          [addedCoins, addedExp, profile.id],
        );

        const nextExp = Math.max(0, Number(activePet.exp) + addedExp);
        const nextHunger = Math.max(0, Math.min(100, Number(activePet.hunger) + hungerDeltaSum));
        const shouldAutoHatch = !activePet.isHatched && (onTimeDays >= 3 || nextExp >= 60);
        const isHatched = Boolean(activePet.isHatched || shouldAutoHatch);
        const { level, stage } = computePetLevelAndStage(nextExp, isHatched);

        let nextStatus: 'egg' | 'happy' | 'hungry' | 'hibernate' = 'happy';
        if (!isHatched) {
          nextStatus = 'egg';
        } else if (nextHunger <= 0) {
          nextStatus = 'hibernate';
        } else if (nextHunger < 60) {
          nextStatus = 'hungry';
        }

        await this.pool.execute(
          `UPDATE att_gam_pets
           SET exp = ?, level = ?, stage = ?, hunger = ?, status = ?,
               isHatched = ?, hatchedAt = CASE WHEN ? = 1 AND hatchedAt IS NULL THEN NOW() ELSE hatchedAt END
           WHERE id = ?`,
          [nextExp, level, stage, nextHunger, nextStatus, isHatched ? 1 : 0, isHatched ? 1 : 0, activePet.id],
        );
      } else if (!activePet.isHatched && onTimeDays >= 3) {
        const { level, stage } = computePetLevelAndStage(Number(activePet.exp), true);
        await this.pool.execute(
          `UPDATE att_gam_pets
           SET isHatched = 1, stage = ?, level = ?, status = 'happy', hatchedAt = NOW()
           WHERE id = ?`,
          [stage, level, activePet.id],
        );
      }

      // Lưu tiến trình tháng của nhân viên
      await this.pool.execute(
        `INSERT INTO att_gam_monthly_progress
          (machineUserId, monthPeriod, onTimeDays, earlyDays, lateDays, absentDays,
           shieldedDays, workingDaysCount, monthlyCoinsEarned, claimedMilestones)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]')
         ON DUPLICATE KEY UPDATE
           onTimeDays = VALUES(onTimeDays),
           earlyDays = VALUES(earlyDays),
           lateDays = VALUES(lateDays),
           absentDays = VALUES(absentDays),
           shieldedDays = VALUES(shieldedDays),
           workingDaysCount = VALUES(workingDaysCount),
           monthlyCoinsEarned = VALUES(monthlyCoinsEarned)`,
        [
          uid,
          month,
          onTimeDays,
          earlyDays,
          lateDays,
          absentDays,
          shieldedDays,
          totalWorkingDaysInMonth,
          monthlyCoinsEarned,
        ],
      );
    }

    // Cập nhật Bảng Xếp Hạng & Cây Cổ Thụ cho từng Phòng ban / Xưởng trong tháng
    for (const [deptName, agg] of deptAgg.entries()) {
      const ratePct =
        agg.totalEvaluatedWorkDays > 0
          ? Math.round((agg.totalOnTimeDays / agg.totalEvaluatedWorkDays) * 10000) / 100
          : 0;
      const avgOnTimeDays =
        agg.members > 0 ? Math.round((agg.totalOnTimeDays / agg.members) * 100) / 100 : 0;

      let perfectDaysCount = 0;
      for (const ds of agg.dayStats.values()) {
        if (ds.presentOrShielded > 0 && ds.lateOrAbsent === 0) {
          perfectDaysCount += 1;
        }
      }

      const score = Math.round((ratePct * 0.7 + avgOnTimeDays * 1.2 + perfectDaysCount * 1.5) * 100) / 100;
      const tier = getDepartmentLeagueTier(ratePct);
      let treeStage = TREE_STAGES[0];
      for (const ts of TREE_STAGES) {
        if (ratePct >= ts.minRate) treeStage = ts;
      }

      await this.pool.execute(
        `INSERT INTO att_gam_department_seasons
          (departmentName, monthPeriod, memberCount, treeLevel, treeName, onTimeRatePct,
           avgOnTimeDays, perfectDaysCount, score, leagueTier)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           memberCount = VALUES(memberCount),
           treeLevel = VALUES(treeLevel),
           treeName = VALUES(treeName),
           onTimeRatePct = VALUES(onTimeRatePct),
           avgOnTimeDays = VALUES(avgOnTimeDays),
           perfectDaysCount = VALUES(perfectDaysCount),
           score = VALUES(score),
           leagueTier = VALUES(leagueTier)`,
        [
          deptName,
          month,
          agg.members,
          treeStage.level,
          treeStage.name,
          ratePct,
          avgOnTimeDays,
          perfectDaysCount,
          score,
          tier.code,
        ],
      );
    }

    return { month, synced: true, employeeCount: (summary.records || []).length };
  }

  private enrichPet(pet: PetRow) {
    const spec = SPECIES_MAP.get(pet.species) || PET_SPECIES_CATALOG[0];
    const variant = spec.variants.find((v) => v.code === pet.colorVariant) || spec.variants[0];
    const prog = computePetLevelAndStage(Number(pet.exp), Boolean(pet.isHatched));
    return {
      ...pet,
      isHatched: Boolean(pet.isHatched),
      level: prog.level,
      stage: prog.stage,
      currentLevelExp: prog.currentLevelExp,
      nextLevelExp: prog.nextLevelExp,
      speciesName: spec.name,
      element: spec.element,
      elementLabel: spec.elementLabel,
      tagline: spec.tagline,
      variant,
      availableVariants: spec.variants,
    };
  }

  async getMyGarden(machineUserId: number, targetMonth?: string, forceSync = false) {
    if (!machineUserId || Number.isNaN(machineUserId)) {
      throw new BadRequestException('Thiếu mã máy chấm công của nhân viên.');
    }
    const month = targetMonth || this.getCurrentVnMonth();
    await this.syncMonth(month, forceSync);

    const [empRows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT nv.MaNhanVien, nv.TenNhanVien, pb.TenPhongBan
       FROM NHANVIEN nv
       LEFT JOIN PHONGBAN pb ON pb.MaPhongBan = nv.MaPhongBan
       WHERE nv.MaChamCong = ? LIMIT 1`,
      [machineUserId],
    );
    const emp = empRows[0];
    const { profile, pets } = await this.ensureProfileAndStarterPet(
      machineUserId,
      emp?.MaNhanVien || '',
    );

    const enrichedPets = pets.map((p) => this.enrichPet(p));
    const activePet =
      enrichedPets.find((p) => p.id === profile.activePetId) || enrichedPets[0];

    const [progressRows] = await this.pool.execute<MonthlyProgressRow[]>(
      `SELECT * FROM att_gam_monthly_progress WHERE machineUserId = ? AND monthPeriod = ? LIMIT 1`,
      [machineUserId, month],
    );
    const progress = progressRows[0] || {
      onTimeDays: 0,
      earlyDays: 0,
      lateDays: 0,
      absentDays: 0,
      shieldedDays: 0,
      workingDaysCount: 22,
      monthlyCoinsEarned: 0,
      claimedMilestones: '[]',
    };

    const claimed = safeJsonParse<number[]>(progress.claimedMilestones, []);
    const fullMonthTarget = Math.max(18, Math.floor(Number(progress.workingDaysCount || 22) * 0.95));

    const milestones = MONTHLY_MILESTONES.map((m) => {
      const targetDays = m.useFullMonthPct ? fullMonthTarget : m.requiredOnTimeDays;
      const unlocked = m.useFullMonthPct
        ? Number(progress.onTimeDays) >= targetDays && Number(progress.absentDays) === 0
        : Number(progress.onTimeDays) >= targetDays;
      return {
        ...m,
        targetDays,
        unlocked,
        claimed: claimed.includes(m.index),
      };
    });

    const [dailyEvents] = await this.pool.execute<DailyEventRow[]>(
      `SELECT * FROM att_gam_daily_events
       WHERE machineUserId = ? AND monthPeriod = ?
       ORDER BY workDate DESC`,
      [machineUserId, month],
    );

    const unopenedChests = dailyEvents
      .filter((e) => Boolean(e.earlyChestAvailable) && !Boolean(e.earlyChestOpened))
      .map((e) => ({ workDate: e.workDate, checkInTime: e.checkInTime, note: e.note }));

    const departmentName = emp?.TenPhongBan || 'Chưa phân phòng';
    const [deptRows] = await this.pool.execute<DeptSeasonRow[]>(
      `SELECT * FROM att_gam_department_seasons WHERE departmentName = ? AND monthPeriod = ? LIMIT 1`,
      [departmentName, month],
    );

    const ownedSpeciesSet = new Set(enrichedPets.filter((p) => p.isHatched).map((p) => p.species));

    return {
      month,
      employee: {
        machineUserId,
        employeeCode: emp?.MaNhanVien || profile.employeeCode,
        employeeName: emp?.TenNhanVien || 'Nhân viên DKPharma',
        departmentName,
      },
      profile: {
        coins: Number(profile.coins),
        totalExp: Number(profile.totalExp),
        revivePotions: Number(profile.revivePotions),
        emergencyShields: Number(profile.emergencyShields),
        silverEggs: Number(profile.silverEggs),
        goldEggs: Number(profile.goldEggs),
        unlockedBadges: safeJsonParse<string[]>(profile.unlockedBadges, []),
      },
      activePet,
      pets: enrichedPets,
      petDex: {
        ownedCount: ownedSpeciesSet.size,
        totalCount: PET_SPECIES_CATALOG.length,
        catalog: PET_SPECIES_CATALOG.map((s) => ({
          ...s,
          owned: ownedSpeciesSet.has(s.code),
        })),
      },
      eggPrices: EGG_PRICES,
      monthlyProgress: {
        monthPeriod: month,
        onTimeDays: Number(progress.onTimeDays),
        earlyDays: Number(progress.earlyDays),
        lateDays: Number(progress.lateDays),
        absentDays: Number(progress.absentDays),
        shieldedDays: Number(progress.shieldedDays),
        workingDaysCount: Number(progress.workingDaysCount),
        monthlyCoinsEarned: Number(progress.monthlyCoinsEarned),
        milestones,
      },
      unopenedChests,
      todayEvent: dailyEvents.find((e) => e.workDate === this.getCurrentVnDate()) || null,
      recentEvents: dailyEvents.slice(0, 15),
      departmentSeason: deptRows[0] || null,
    };
  }

  async openEarlyChest(machineUserId: number, workDate: string) {
    await this.ensureInitialized();
    const [rows] = await this.pool.execute<DailyEventRow[]>(
      `SELECT * FROM att_gam_daily_events
       WHERE machineUserId = ? AND workDate = ? LIMIT 1`,
      [machineUserId, workDate],
    );
    const ev = rows[0];
    if (!ev || !ev.earlyChestAvailable) {
      throw new BadRequestException('Ngày này không có Rương Sáng Sớm để mở.');
    }
    if (ev.earlyChestOpened) {
      throw new BadRequestException('Bạn đã mở Rương Sáng Sớm của ngày này rồi!');
    }

    const rewardCoins = 5 + Math.floor(Math.random() * 26); // 5..30 Xu
    await this.pool.execute(
      `UPDATE att_gam_daily_events
       SET earlyChestOpened = 1, earlyChestCoins = ?
       WHERE id = ?`,
      [rewardCoins, ev.id],
    );
    await this.pool.execute(
      `UPDATE att_gam_profiles SET coins = coins + ? WHERE machineUserId = ?`,
      [rewardCoins, machineUserId],
    );
    await this.pool.execute(
      `UPDATE att_gam_monthly_progress
       SET monthlyCoinsEarned = monthlyCoinsEarned + ?
       WHERE machineUserId = ? AND monthPeriod = ?`,
      [rewardCoins, machineUserId, ev.monthPeriod],
    );

    return {
      success: true,
      workDate,
      rewardCoins,
      message: `Mở Rương Sáng Sớm thành công! Bạn nhận được +${rewardCoins} Xu!`,
    };
  }

  async claimMonthlyMilestone(machineUserId: number, monthPeriod: string, milestoneIndex: number) {
    await this.ensureInitialized();
    const milestone = MONTHLY_MILESTONES.find((m) => m.index === milestoneIndex);
    if (!milestone) {
      throw new BadRequestException('Mốc thưởng không hợp lệ.');
    }

    const [rows] = await this.pool.execute<MonthlyProgressRow[]>(
      `SELECT * FROM att_gam_monthly_progress WHERE machineUserId = ? AND monthPeriod = ? LIMIT 1`,
      [machineUserId, monthPeriod],
    );
    const progress = rows[0];
    if (!progress) {
      throw new BadRequestException('Chưa có dữ liệu tiến trình cho tháng này.');
    }

    const claimed = safeJsonParse<number[]>(progress.claimedMilestones, []);
    if (claimed.includes(milestoneIndex)) {
      throw new BadRequestException('Bạn đã nhận thưởng mốc này rồi!');
    }

    const fullMonthTarget = Math.max(18, Math.floor(Number(progress.workingDaysCount || 22) * 0.95));
    const unlocked = milestone.useFullMonthPct
      ? Number(progress.onTimeDays) >= fullMonthTarget && Number(progress.absentDays) === 0
      : Number(progress.onTimeDays) >= milestone.requiredOnTimeDays;

    if (!unlocked) {
      throw new BadRequestException('Bạn chưa đủ ngày đúng giờ để mở khóa mốc thưởng này.');
    }

    claimed.push(milestoneIndex);
    await this.pool.execute(
      `UPDATE att_gam_monthly_progress SET claimedMilestones = ?, monthlyCoinsEarned = monthlyCoinsEarned + ? WHERE id = ?`,
      [JSON.stringify(claimed), milestone.rewardCoins, progress.id],
    );

    const { profile } = await this.ensureProfileAndStarterPet(machineUserId);
    const badges = new Set(safeJsonParse<string[]>(profile.unlockedBadges, []));
    if (milestone.badgeCode) {
      badges.add(`${milestone.badgeCode}:${monthPeriod}`);
    }

    const addPotion = milestone.bonusItemCode === 'revive_potion' ? 1 : 0;
    const addShield = milestone.bonusItemCode === 'emergency_shield' ? 1 : 0;
    const addSilver = milestone.bonusItemCode === 'silver_egg' ? 1 : 0;
    const addGold = milestone.bonusItemCode === 'gold_egg' ? 1 : 0;

    await this.pool.execute(
      `UPDATE att_gam_profiles
       SET coins = coins + ?,
           revivePotions = revivePotions + ?,
           emergencyShields = emergencyShields + ?,
           silverEggs = silverEggs + ?,
           goldEggs = goldEggs + ?,
           unlockedBadges = ?
       WHERE id = ?`,
      [
        milestone.rewardCoins,
        addPotion,
        addShield,
        addSilver,
        addGold,
        JSON.stringify(Array.from(badges)),
        profile.id,
      ],
    );

    return {
      success: true,
      milestone,
      message: `Đã nhận thưởng ${milestone.title}: +${milestone.rewardCoins} Xu${milestone.bonusItemLabel ? ` & ${milestone.bonusItemLabel}` : ''}!`,
    };
  }

  async hatchEgg(
    machineUserId: number,
    eggType: 'common' | 'silver' | 'gold',
    useCoins = false,
  ) {
    const { profile, pets } = await this.ensureProfileAndStarterPet(machineUserId);

    let rarity: PetRarity = 'common';
    if (eggType === 'silver') rarity = 'rare';
    if (eggType === 'gold') rarity = 'epic';

    const price = EGG_PRICES[eggType];
    if (!useCoins) {
      if (eggType === 'silver' && Number(profile.silverEggs) > 0) {
        await this.pool.execute(
          `UPDATE att_gam_profiles SET silverEggs = silverEggs - 1 WHERE id = ?`,
          [profile.id],
        );
      } else if (eggType === 'gold' && Number(profile.goldEggs) > 0) {
        await this.pool.execute(
          `UPDATE att_gam_profiles SET goldEggs = goldEggs - 1 WHERE id = ?`,
          [profile.id],
        );
      } else {
        throw new BadRequestException('Bạn chưa có quả trứng loại này trong kho. Có thể mua bằng Xu hoặc mở khóa từ Mốc Tháng!');
      }
    } else {
      if (Number(profile.coins) < price) {
        throw new BadRequestException(`Bạn cần ${price} Xu để mua trứng này (hiện có ${profile.coins} Xu).`);
      }
      await this.pool.execute(
        `UPDATE att_gam_profiles SET coins = coins - ? WHERE id = ?`,
        [price, profile.id],
      );
    }

    const ownedSpecies = new Set(pets.map((p) => p.species));
    const { species, variant } = this.pickSpeciesForRarity(rarity, ownedSpecies);

    const [res] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO att_gam_pets
        (machineUserId, species, rarity, colorVariant, customName, stage, level, exp, hunger, status, isHatched, hatchedAt)
       VALUES (?, ?, ?, ?, ?, 1, 1, 0, 100, 'happy', 1, NOW())`,
      [machineUserId, species.code, species.rarity, variant.code, species.name],
    );

    await this.pool.execute(
      `UPDATE att_gam_profiles SET activePetId = ? WHERE id = ?`,
      [res.insertId, profile.id],
    );

    const [newRows] = await this.pool.execute<PetRow[]>(
      `SELECT * FROM att_gam_pets WHERE id = ? LIMIT 1`,
      [res.insertId],
    );

    return {
      success: true,
      pet: this.enrichPet(newRows[0]),
      message: `Chúc mừng! Trứng đã nở ra ${species.name} (${variant.label})!`,
    };
  }

  async setActivePet(machineUserId: number, petId: number) {
    await this.ensureInitialized();
    const [rows] = await this.pool.execute<PetRow[]>(
      `SELECT * FROM att_gam_pets WHERE id = ? AND machineUserId = ? LIMIT 1`,
      [petId, machineUserId],
    );
    if (!rows[0]) {
      throw new NotFoundException('Không tìm thấy linh thú này trong bộ sưu tập của bạn.');
    }
    await this.pool.execute(
      `UPDATE att_gam_profiles SET activePetId = ? WHERE machineUserId = ?`,
      [petId, machineUserId],
    );
    return { success: true, activePetId: petId };
  }

  async customizePet(
    machineUserId: number,
    petId: number,
    dto: { customName?: string; colorVariant?: string },
  ) {
    await this.ensureInitialized();
    const [rows] = await this.pool.execute<PetRow[]>(
      `SELECT * FROM att_gam_pets WHERE id = ? AND machineUserId = ? LIMIT 1`,
      [petId, machineUserId],
    );
    const pet = rows[0];
    if (!pet) {
      throw new NotFoundException('Không tìm thấy linh thú này.');
    }

    const spec = SPECIES_MAP.get(pet.species);
    const nextName = dto.customName?.trim().slice(0, 40) || pet.customName;
    let nextVariant = pet.colorVariant;
    if (dto.colorVariant && spec?.variants.some((v) => v.code === dto.colorVariant)) {
      nextVariant = dto.colorVariant;
    }

    await this.pool.execute(
      `UPDATE att_gam_pets SET customName = ?, colorVariant = ? WHERE id = ?`,
      [nextName, nextVariant, petId],
    );

    return { success: true, customName: nextName, colorVariant: nextVariant };
  }

  async feedOrRevivePet(machineUserId: number, petId: number) {
    const { profile } = await this.ensureProfileAndStarterPet(machineUserId);
    const [rows] = await this.pool.execute<PetRow[]>(
      `SELECT * FROM att_gam_pets WHERE id = ? AND machineUserId = ? LIMIT 1`,
      [petId, machineUserId],
    );
    const pet = rows[0];
    if (!pet) {
      throw new NotFoundException('Không tìm thấy linh thú này.');
    }
    if (!pet.isHatched) {
      throw new BadRequestException('Quả trứng đang chờ ấp nở sau 3 ngày đi làm đúng giờ!');
    }

    const isHibernate = pet.status === 'hibernate' || Number(pet.hunger) <= 0;
    if (isHibernate) {
      if (Number(profile.revivePotions) > 0) {
        await this.pool.execute(
          `UPDATE att_gam_profiles SET revivePotions = revivePotions - 1 WHERE id = ?`,
          [profile.id],
        );
      } else if (Number(profile.coins) >= 30) {
        await this.pool.execute(
          `UPDATE att_gam_profiles SET coins = coins - 30 WHERE id = ?`,
          [profile.id],
        );
      } else {
        throw new BadRequestException('Cần 1 Bình Hồi Sức hoặc 30 Xu để đánh thức linh thú đang ngủ đông.');
      }

      await this.pool.execute(
        `UPDATE att_gam_pets SET hunger = 70, status = 'happy' WHERE id = ?`,
        [petId],
      );
      return { success: true, message: `${pet.customName} đã tỉnh dậy tràn đầy năng lượng!` };
    }

    // Cho ăn vặt bằng 15 Xu (+25 Độ No, +10 EXP)
    if (Number(profile.coins) < 15) {
      throw new BadRequestException('Cần 15 Xu để mua Bữa Ăn Dược Thảo cho thú.');
    }
    const nextHunger = Math.min(100, Number(pet.hunger) + 25);
    const nextExp = Number(pet.exp) + 10;
    const { level, stage } = computePetLevelAndStage(nextExp, true);
    const nextStatus = nextHunger >= 60 ? 'happy' : 'hungry';

    await this.pool.execute(
      `UPDATE att_gam_profiles SET coins = coins - 15, totalExp = totalExp + 10 WHERE id = ?`,
      [profile.id],
    );
    await this.pool.execute(
      `UPDATE att_gam_pets SET hunger = ?, exp = ?, level = ?, stage = ?, status = ? WHERE id = ?`,
      [nextHunger, nextExp, level, stage, nextStatus, petId],
    );

    return {
      success: true,
      message: `Đã cho ${pet.customName} ăn ngon lành (+25 Độ No, +10 EXP)!`,
    };
  }

  async getLeaderboard(targetMonth?: string, departmentFilter?: string) {
    const month = targetMonth || this.getCurrentVnMonth();
    await this.syncMonth(month, false);

    const [departments] = await this.pool.execute<DeptSeasonRow[]>(
      `SELECT * FROM att_gam_department_seasons
       WHERE monthPeriod = ?
       ORDER BY score DESC, onTimeRatePct DESC, memberCount DESC`,
      [month],
    );

    const params: Array<string> = [month];
    let deptSql = '';
    if (departmentFilter && departmentFilter.trim()) {
      deptSql = ` AND pb.TenPhongBan = ?`;
      params.push(departmentFilter.trim());
    }

    const [individuals] = await this.pool.execute<RowDataPacket[]>(
      `SELECT
         mp.machineUserId,
         nv.MaNhanVien AS employeeCode,
         nv.TenNhanVien AS employeeName,
         COALESCE(pb.TenPhongBan, 'Chưa phân phòng') AS departmentName,
         mp.onTimeDays,
         mp.earlyDays,
         mp.lateDays,
         mp.monthlyCoinsEarned,
         pr.coins,
         pt.species,
         pt.rarity,
         pt.colorVariant,
         pt.customName AS petName,
         pt.level AS petLevel,
         pt.stage AS petStage,
         pt.status AS petStatus,
         pt.isHatched AS petIsHatched
       FROM att_gam_monthly_progress mp
       INNER JOIN NHANVIEN nv ON nv.MaChamCong = mp.machineUserId
       LEFT JOIN PHONGBAN pb ON pb.MaPhongBan = nv.MaPhongBan
       LEFT JOIN att_gam_profiles pr ON pr.machineUserId = mp.machineUserId
       LEFT JOIN att_gam_pets pt ON pt.id = pr.activePetId
       WHERE mp.monthPeriod = ? ${deptSql}
       ORDER BY mp.onTimeDays DESC, mp.earlyDays DESC, mp.monthlyCoinsEarned DESC
       LIMIT 30`,
      params,
    );

    return {
      month,
      departments: departments.map((d, idx) => ({
        rank: idx + 1,
        ...d,
        onTimeRatePct: Number(d.onTimeRatePct),
        avgOnTimeDays: Number(d.avgOnTimeDays),
        score: Number(d.score),
        leagueLabel: getDepartmentLeagueTier(Number(d.onTimeRatePct)).label,
      })),
      individuals: individuals.map((r, idx) => {
        const spec = SPECIES_MAP.get(r.species) || PET_SPECIES_CATALOG[0];
        const variant = spec.variants.find((v) => v.code === r.colorVariant) || spec.variants[0];
        return {
          rank: idx + 1,
          machineUserId: Number(r.machineUserId),
          employeeCode: r.employeeCode,
          employeeName: r.employeeName,
          departmentName: r.departmentName,
          onTimeDays: Number(r.onTimeDays),
          earlyDays: Number(r.earlyDays),
          lateDays: Number(r.lateDays),
          monthlyCoinsEarned: Number(r.monthlyCoinsEarned),
          coins: Number(r.coins || 0),
          pet: {
            species: r.species || 'owl',
            speciesName: spec.name,
            rarity: r.rarity || 'common',
            petName: r.petName || spec.name,
            level: Number(r.petLevel || 0),
            stage: Number(r.petStage || 0),
            status: r.petStatus || 'egg',
            isHatched: Boolean(r.petIsHatched),
            variant,
          },
        };
      }),
    };
  }
}
