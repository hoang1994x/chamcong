import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import ExcelJS from 'exceljs';
import { createPool, Pool, PoolOptions, RowDataPacket } from 'mysql2/promise';

type EmployeeRow = RowDataPacket & {
  MaNhanVien: string | null;
  TenNhanVien: string | null;
  MaChamCong: number;
  TenChamCong: string | null;
  MaPhongBan: string | null;
  TenPhongBan: string | null;
};

type CheckInOutRow = RowDataPacket & {
  MaChamCong: number | null;
  GioCham: string;
};

type DailyAttendanceExportRow = {
  employeeCode: string;
  machineUserId: number;
  employeeName: string;
  machineName: string;
  departmentName: string;
  checkIn: string;
  checkOut: string;
  punchCount: number;
  punchTimes: string;
  note: string;
};

@Injectable()
export class AttendanceDailyExportService {
  private readonly pool: Pool;

  constructor(configService: ConfigService) {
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
      connectionLimit: 10,
      dateStrings: true,
      waitForConnections: true,
    };

    this.pool = createPool(options);
  }

  async exportDaily(
    date: string,
    filters?: { department?: string; search?: string },
  ) {
    const allRows = await this.loadDailyRows(date);
    const deptFilter = filters?.department?.trim().toLowerCase();
    const searchFilter = filters?.search?.trim().toLowerCase();

    const rows = allRows.filter((row) => {
      if (deptFilter && (row.departmentName || '').trim().toLowerCase() !== deptFilter) {
        return false;
      }
      if (searchFilter) {
        const nameMatch = (row.employeeName || '').toLowerCase().includes(searchFilter);
        const codeMatch = (row.employeeCode || '').toLowerCase().includes(searchFilter);
        const idMatch = String(row.machineUserId || '').includes(searchFilter);
        if (!nameMatch && !codeMatch && !idMatch) return false;
      }
      return true;
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Attendance Direct Sync Service';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('Cham cong ngay', {
      properties: {
        defaultRowHeight: 20,
      },
      pageSetup: {
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      },
    });

    const deptLabel = filters?.department?.trim() ? ` - ${filters.department.trim()}` : '';
    worksheet.mergeCells('A1:L1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = `BAO CAO CHAM CONG NGAY ${date}${deptLabel}`;
    titleCell.font = { bold: true, size: 16 };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };

    worksheet.mergeCells('A2:L2');
    const summaryCell = worksheet.getCell('A2');
    summaryCell.value = `Tong nhan vien: ${rows.length} | Da cham: ${rows.filter((row) => row.punchCount > 0).length} | Chua cham: ${rows.filter((row) => row.punchCount === 0).length}`;
    summaryCell.alignment = { horizontal: 'center' };

    worksheet.addRow([]);
    worksheet.addRow([
      'STT',
      'Ma nhan vien',
      'Ma cham cong',
      'Ho ten',
      'Ten tren may',
      'Phong ban',
      'Ngay',
      'Gio vao',
      'Gio ra',
      'So lan cham',
      'Tat ca gio cham',
      'Ghi chu',
    ]);

    const headerRow = worksheet.getRow(4);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1F4E78' },
    };
    headerRow.alignment = {
      horizontal: 'center',
      vertical: 'middle',
      wrapText: true,
    };

    rows.forEach((row, index) => {
      worksheet.addRow([
        index + 1,
        row.employeeCode,
        row.machineUserId,
        row.employeeName,
        row.machineName,
        row.departmentName,
        date,
        row.checkIn,
        row.checkOut,
        row.punchCount,
        row.punchTimes,
        row.note,
      ]);
    });

    worksheet.columns = [
      { width: 8 },
      { width: 14 },
      { width: 14 },
      { width: 28 },
      { width: 24 },
      { width: 18 },
      { width: 14 },
      { width: 12 },
      { width: 12 },
      { width: 12 },
      { width: 45 },
      { width: 16 },
    ];
    worksheet.views = [{ state: 'frozen', ySplit: 4 }];
    worksheet.autoFilter = 'A4:L4';

    for (let rowIndex = 4; rowIndex <= worksheet.rowCount; rowIndex += 1) {
      const row = worksheet.getRow(rowIndex);
      row.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' },
        };
        cell.alignment = { vertical: 'middle', wrapText: true };
      });
    }

    const output = await workbook.xlsx.writeBuffer();
    const buffer = Buffer.isBuffer(output) ? output : Buffer.from(output);

    return {
      filename: `attendance-${date}.xlsx`,
      buffer,
    };
  }

  private async loadDailyRows(date: string): Promise<DailyAttendanceExportRow[]> {
    const [employees] = await this.pool.execute<EmployeeRow[]>(
      `
        SELECT
          nv.MaNhanVien,
          nv.MaChamCong,
          nv.TenNhanVien,
          nv.TenChamCong,
          nv.MaPhongBan,
          pb.TenPhongBan
        FROM NHANVIEN nv
        LEFT JOIN PHONGBAN pb ON pb.MaPhongBan = nv.MaPhongBan
        WHERE COALESCE(nv.NghiViecTamThoi, 0) = 0 AND COALESCE(nv.UserEnable, 'True') <> 'False'
        ORDER BY pb.TenPhongBan, nv.MaNhanVien, nv.MaChamCong
      `,
    );

    const [logs] = await this.pool.execute<CheckInOutRow[]>(
      `
        SELECT MaChamCong, GioCham
        FROM CheckInOut
        WHERE GioCham >= ? AND GioCham < ?
        ORDER BY MaChamCong, GioCham
      `,
      [`${date} 00:00:00.000`, `${this.addDays(date, 1)} 00:00:00.000`],
    );

    const logsByEmployee = new Map<number, string[]>();

    for (const log of logs) {
      if (log.MaChamCong === null || log.MaChamCong === undefined) {
        continue;
      }

      const currentLogs = logsByEmployee.get(log.MaChamCong) ?? [];
      currentLogs.push(this.formatTime(log.GioCham));
      logsByEmployee.set(log.MaChamCong, currentLogs);
    }

    return employees.map((employee) => {
      const punchTimes = logsByEmployee.get(employee.MaChamCong) ?? [];
      const checkIn = punchTimes[0] ?? '';
      const checkOut = punchTimes.length > 1 ? punchTimes[punchTimes.length - 1] : '';

      return {
        employeeCode: employee.MaNhanVien?.trim() || String(employee.MaChamCong),
        machineUserId: employee.MaChamCong,
        employeeName: employee.TenNhanVien?.trim() || '',
        machineName: employee.TenChamCong?.trim() || '',
        departmentName: employee.TenPhongBan?.trim() || employee.MaPhongBan?.trim() || '',
        checkIn,
        checkOut,
        punchCount: punchTimes.length,
        punchTimes: punchTimes.join(', '),
        note: punchTimes.length > 0 ? 'Da cham' : 'Chua cham',
      };
    });
  }

  private addDays(date: string, days: number) {
    const [year, month, day] = date.split('-').map((part) =>
      Number.parseInt(part, 10),
    );
    const parsedDate = new Date(year, month - 1, day + days);

    return [
      parsedDate.getFullYear(),
      String(parsedDate.getMonth() + 1).padStart(2, '0'),
      String(parsedDate.getDate()).padStart(2, '0'),
    ].join('-');
  }

  private formatTime(value: string) {
    return value.slice(11, 19);
  }
}
