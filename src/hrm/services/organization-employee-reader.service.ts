import { Injectable, NotFoundException, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { join } from 'node:path';
import type { OrganizationEmployeeQueryDto } from '../dto/organization-employee-query.dto';

const summaryFields = {
  code: true,
  fullName: true,
  title: true,
  status: true,
  company: { select: { code: true, name: true } },
  department: { select: { code: true, name: true } },
} as const;

const detailFields = { ...summaryFields, email: true, phone: true, birthDate: true, hireDate: true } as const;
const profileFields = { ...detailFields, legacyProfile: { omit: { employeeId: true } } } as const;

type DecimalValue = { toFixed(): string };
type LegacyProfile = {
  machineUserId: number | null;
  machineName: string | null;
  gender: string;
  probation: boolean;
  note: string | null;
  idCard: string | null;
  luongCB: DecimalValue;
  luongBH: DecimalValue;
  pcChiuThue: DecimalValue;
  pcKhongThue: DecimalValue;
  soNPT: number;
  mst: string | null;
  nganHang: string | null;
  stk: string | null;
};

type EmployeeStatus = 'ACTIVE' | 'INACTIVE';
type OrganizationUnit = { code: string; name: string };
type EmployeeSummary = {
  code: string;
  fullName: string;
  title: string | null;
  status: EmployeeStatus;
  company: OrganizationUnit | null;
  department: OrganizationUnit | null;
};
type EmployeeDetail = EmployeeSummary & {
  email: string | null;
  phone: string | null;
  birthDate: Date | null;
  hireDate: Date | null;
  legacyProfile?: LegacyProfile | null;
};
type EmployeeFilters = {
  code?: { gt: string };
  company?: { code: string };
  department?: { code: string };
  status?: EmployeeStatus;
  OR?: Array<{ code: { contains: string } } | { fullName: { contains: string } } | { legacyProfile: { machineUserId: number } }>;
};
type OrganizationReadClient = {
  employee: {
    findMany(input: { where: EmployeeFilters; select: typeof summaryFields | typeof profileFields; orderBy: { code: 'asc' }; take: number }): Promise<EmployeeDetail[]>;
    findUnique(input: { where: { code: string }; select: typeof detailFields | typeof profileFields }): Promise<EmployeeDetail | null>;
  };
  $disconnect(): Promise<void>;
};

@Injectable()
export class OrganizationEmployeeReader implements OnModuleDestroy {
  private client?: OrganizationReadClient;

  constructor(private readonly config: ConfigService) {}

  private getClient(): OrganizationReadClient {
    if (this.client) return this.client;
    const url = this.config.get<string>('ORG_V2_STAGING_DATABASE_URL')?.trim();
    if (!url) throw new ServiceUnavailableException('Chưa cấu hình cơ sở dữ liệu tổ chức staging.');

    const generatedClient = join(__dirname, '../../../data/generated/organization-v2/index.js');
    try {
      const { PrismaClient } = require(generatedClient) as {
        PrismaClient: new (options: { adapter: PrismaMariaDb }) => OrganizationReadClient;
      };
      this.client = new PrismaClient({ adapter: new PrismaMariaDb(url) });
      return this.client;
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND') throw error;
      throw new ServiceUnavailableException('Chưa tạo Prisma Client cho schema staging (npm run org:v2:generate).');
    }
  }

  async list(query: OrganizationEmployeeQueryDto) {
    const take = query.limit === undefined ? 50 : Number(query.limit);
    const isProfile = query.view === 'profile';

    const where: EmployeeFilters = {};
    const search = query.search?.trim();
    if (search) {
      where.OR = [{ code: { contains: search } }, { fullName: { contains: search } }];
      const machineUserId = Number(search);
      if (isProfile && /^-?\d+$/.test(search) && machineUserId >= -2147483648 && machineUserId <= 2147483647) {
        where.OR.push({ legacyProfile: { machineUserId } });
      }
    }
    if (query.companyCode?.trim()) where.company = { code: query.companyCode.trim() };
    if (query.departmentCode?.trim()) where.department = { code: query.departmentCode.trim() };
    if (query.status === 'active') where.status = 'ACTIVE';
    if (query.status === 'inactive') where.status = 'INACTIVE';
    if (query.afterCode?.trim()) where.code = { gt: query.afterCode.trim() };

    const rows = await this.getClient().employee.findMany({ where, select: isProfile ? profileFields : summaryFields, orderBy: { code: 'asc' }, take: take + 1 });
    const page = rows.slice(0, take);
    return {
      items: page.map((row) => isProfile ? this.mapDetail(row, true) : this.mapSummary(row)),
      nextAfterCode: rows.length > take ? page[page.length - 1].code : null,
    };
  }

  async getByCode(code: string, includeProfile = false) {
    const employee = await this.getClient().employee.findUnique({ where: { code: code.trim() }, select: includeProfile ? profileFields : detailFields });
    if (!employee) throw new NotFoundException('Không tìm thấy nhân viên trong schema tổ chức staging.');
    return this.mapDetail(employee, includeProfile);
  }

  private mapDetail(employee: EmployeeDetail, includeProfile: boolean) {
    return {
      ...this.mapSummary(employee),
      email: employee.email,
      phone: employee.phone,
      birthDate: employee.birthDate?.toISOString().slice(0, 10) ?? null,
      hireDate: employee.hireDate?.toISOString().slice(0, 10) ?? null,
      ...(includeProfile && { legacyProfile: this.mapLegacyProfile(employee) }),
    };
  }

  private mapLegacyProfile(employee: EmployeeDetail) {
    if (!employee.legacyProfile) return null;
    const { probation, luongCB, luongBH, pcChiuThue, pcKhongThue, ...fields } = employee.legacyProfile;
    return {
      ...fields,
      workState: employee.status === 'INACTIVE' ? 'Nghỉ việc' : probation ? 'Thử việc' : 'Đang làm',
      luongCB: luongCB.toFixed(),
      luongBH: luongBH.toFixed(),
      pcChiuThue: pcChiuThue.toFixed(),
      pcKhongThue: pcKhongThue.toFixed(),
    };
  }

  private mapSummary(employee: EmployeeSummary) {
    return {
      employeeCode: employee.code,
      employeeName: employee.fullName,
      title: employee.title,
      status: employee.status === 'ACTIVE' ? 'active' : 'inactive',
      companyCode: employee.company?.code ?? null,
      companyName: employee.company?.name ?? null,
      departmentCode: employee.department?.code ?? null,
      departmentName: employee.department?.name ?? null,
    };
  }

  async onModuleDestroy() {
    await this.client?.$disconnect();
  }
}
