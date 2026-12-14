import { Body, Controller, Get, Headers, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthService } from '../../auth/auth.service';
import { AttendanceAuthGuard } from '../../auth/guards/attendance-auth.guard';
import { HrmIntegrationService } from '../services/hrm-integration.service';
import { OrganizationEmployeeQueryDto, OrganizationEmployeeViewDto } from '../dto/organization-employee-query.dto';
import { OrganizationEmployeeReader } from '../services/organization-employee-reader.service';

@UseGuards(AttendanceAuthGuard)
@Controller('organization')
export class OrganizationController {
  constructor(
    private readonly auth: AuthService,
    private readonly hrm: HrmIntegrationService,
    private readonly employees: OrganizationEmployeeReader,
  ) {}

  @Get('employees')
  async listEmployees(
    @Headers('authorization') authorization: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Query() query: OrganizationEmployeeQueryDto,
  ) {
    await this.auth.requireOrganizationManager(authorization, cookie);
    return this.employees.list(query);
  }

  @Get('employees/:code')
  async getEmployee(
    @Headers('authorization') authorization: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Param('code') code: string,
    @Query() query: OrganizationEmployeeViewDto,
  ) {
    await this.auth.requireOrganizationManager(authorization, cookie);
    return this.employees.getByCode(code, query.view === 'profile');
  }

  @Post('companies')
  async createCompany(
    @Headers('authorization') authorization: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Body() body: { companyCode?: string; companyName?: string },
  ) {
    await this.auth.requireOrganizationManager(authorization, cookie);
    return this.hrm.saveCompany(body?.companyCode, body?.companyName, true);
  }

  @Patch('companies/:code')
  async renameCompany(
    @Headers('authorization') authorization: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Param('code') code: string,
    @Body() body: { companyName?: string },
  ) {
    await this.auth.requireOrganizationManager(authorization, cookie);
    return this.hrm.saveCompany(code, body?.companyName, false);
  }

  @Post('departments')
  async createDepartment(
    @Headers('authorization') authorization: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Body() body: { departmentCode?: string; departmentName?: string; companyCode?: string },
  ) {
    await this.auth.requireOrganizationManager(authorization, cookie);
    return this.hrm.createOrganizationDepartment(body?.departmentCode, body?.departmentName, body?.companyCode);
  }

  @Patch('departments/:code/company')
  async assignDepartmentCompany(
    @Headers('authorization') authorization: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Param('code') code: string,
    @Body() body: { companyCode?: string },
  ) {
    await this.auth.requireOrganizationManager(authorization, cookie);
    return this.hrm.assignDepartmentCompany(code, body?.companyCode);
  }
}
