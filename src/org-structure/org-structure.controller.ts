import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequireAttendanceRoles } from '../auth/decorators/roles.decorator';
import { AttendanceAuthGuard } from '../auth/guards/attendance-auth.guard';
import { OrgStructureService } from './org-structure.service';
import type { ApprovalRuleStep, AssignmentType, OrgUnitType } from './org-structure.types';

@ApiTags('Organization V2 (HRMS VIP)')
@ApiBearerAuth('JWT-auth')
@UseGuards(AttendanceAuthGuard)
@Controller('org-structure')
export class OrgStructureController {
  constructor(private readonly orgService: OrgStructureService) {}

  @Get('job-levels')
  listJobLevels() {
    return this.orgService.listJobLevels();
  }

  @Post('job-levels')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  createJobLevel(@Body() body: any) {
    return this.orgService.createJobLevel(body);
  }

  @Patch('job-levels/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  updateJobLevel(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.orgService.updateJobLevel(id, body);
  }

  @Delete('job-levels/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  deleteJobLevel(@Param('id', ParseIntPipe) id: number) {
    return this.orgService.deleteJobLevel(id);
  }

  @Get('salary-grades')
  listSalaryGrades() {
    return this.orgService.listSalaryGrades();
  }

  @Post('salary-grades/init-range')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  initSalaryGradeRange(@Body() body: { from?: number; to?: number; prefix?: string }) {
    return this.orgService.initSalaryGradeRange(body?.from, body?.to, body?.prefix);
  }

  @Post('salary-grades')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  createSalaryGrade(@Body() body: any) {
    return this.orgService.saveSalaryGrade(null, body);
  }

  @Patch('salary-grades/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  updateSalaryGrade(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.orgService.saveSalaryGrade(id, body);
  }

  @Delete('salary-grades/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  deleteSalaryGrade(@Param('id', ParseIntPipe) id: number) {
    return this.orgService.deleteSalaryGrade(id);
  }

  @Get('job-profiles')
  listJobProfiles(
    @Query('orgUnitId') orgUnitId?: string,
    @Query('salaryGradeId') salaryGradeId?: string,
  ) {
    return this.orgService.listJobProfiles({
      orgUnitId: orgUnitId ? Number(orgUnitId) : undefined,
      salaryGradeId: salaryGradeId ? Number(salaryGradeId) : undefined,
    });
  }

  @Post('job-profiles')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  createJobProfile(@Body() body: any) {
    return this.orgService.saveJobProfile(null, body);
  }

  @Patch('job-profiles/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  updateJobProfile(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.orgService.saveJobProfile(id, body);
  }

  @Delete('job-profiles/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  deleteJobProfile(@Param('id', ParseIntPipe) id: number) {
    return this.orgService.deleteJobProfile(id);
  }

  @Get('tree')
  getOrgTree(@Query('includeInactive') includeInactive?: string) {
    return this.orgService.getOrgTree(includeInactive === 'true');
  }

  @Get('my-scope')
  getMyOrgScope(@Req() req: any) {
    const code = req?.user?.employeeCode || req?.user?.username || '';
    return this.orgService.getUserOrgAuthorizationScope(code);
  }

  @Post('sync-hrm-companies')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  syncCompaniesFromHrm(
    @Headers('authorization') authorization?: string,
    @Headers('cookie') cookie?: string,
  ) {
    return this.orgService.syncCompaniesFromHrm({ authorization, cookie });
  }

  @Post('units')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  createOrgUnit(
    @Body()
    body: {
      code: string;
      name: string;
      shortName?: string;
      unitType?: OrgUnitType;
      parentId?: number | null;
      functionalTag?: string | null;
      locationId?: number | null;
      costCenterCode?: string | null;
      description?: string | null;
      sortOrder?: number;
      autoCreateDefaultPositions?: boolean;
    },
  ) {
    return this.orgService.createOrgUnit(body);
  }

  @Patch('units/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  updateOrgUnit(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      name?: string;
      shortName?: string | null;
      unitType?: OrgUnitType;
      parentId?: number | null;
      headPositionId?: number | null;
      deputyPositionId?: number | null;
      functionalTag?: string | null;
      locationId?: number | null;
      costCenterCode?: string | null;
      description?: string | null;
      sortOrder?: number;
      isActive?: boolean;
    },
  ) {
    return this.orgService.updateOrgUnit(id, body);
  }

  @Delete('units/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  deleteOrgUnit(@Param('id', ParseIntPipe) id: number) {
    return this.orgService.deleteOrgUnit(id);
  }

  @Get('positions')
  listPositions(
    @Query('orgUnitId') orgUnitId?: string,
    @Query('includeSubtree') includeSubtree?: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.orgService.listPositions({
      orgUnitId: orgUnitId ? Number(orgUnitId) : undefined,
      includeSubtree: includeSubtree === 'true',
      includeInactive: includeInactive === 'true',
    });
  }

  @Post('positions')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  createPosition(
    @Body()
    body: {
      code: string;
      title: string;
      orgUnitId: number;
      jobLevelId: number;
      jobProfileId?: number | null;
      salaryGradeId?: number | null;
      reportsToPositionId?: number | null;
      dottedReportsToPositionId?: number | null;
      headcountLimit?: number;
      financialApprovalLimit?: number | null;
      roleTags?: string[];
      isUnitHead?: boolean;
      isUnitDeputy?: boolean;
      description?: string | null;
    },
  ) {
    return this.orgService.createPosition(body);
  }

  @Patch('positions/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  updatePosition(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      title?: string;
      orgUnitId?: number;
      jobLevelId?: number;
      jobProfileId?: number | null;
      salaryGradeId?: number | null;
      reportsToPositionId?: number | null;
      dottedReportsToPositionId?: number | null;
      headcountLimit?: number;
      financialApprovalLimit?: number | null;
      roleTags?: string[] | null;
      isUnitHead?: boolean;
      isUnitDeputy?: boolean;
      description?: string | null;
      isActive?: boolean;
    },
  ) {
    return this.orgService.updatePosition(id, body);
  }

  @Delete('positions/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  deletePosition(@Param('id', ParseIntPipe) id: number) {
    return this.orgService.deletePosition(id);
  }

  @Get('positions/:id/p2-framework')
  getPositionP2Framework(@Param('id', ParseIntPipe) id: number) {
    return this.orgService.getPositionP2Framework(id);
  }

  @Put('positions/:id/p2-framework')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  savePositionP2Framework(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { items: Array<{ competencyCode: string; weight: number; targetLevel: number }> },
  ) {
    return this.orgService.savePositionP2Framework(id, body?.items || []);
  }

  @Get('assignments')
  listAssignments(
    @Query('employeeCode') employeeCode?: string,
    @Query('userId') userId?: string,
    @Query('positionId') positionId?: string,
    @Query('orgUnitId') orgUnitId?: string,
    @Query('assignmentType') assignmentType?: AssignmentType,
    @Query('activeOnly') activeOnly?: string,
  ) {
    return this.orgService.listAssignments({
      employeeCode,
      userId: userId ? Number(userId) : undefined,
      positionId: positionId ? Number(positionId) : undefined,
      orgUnitId: orgUnitId ? Number(orgUnitId) : undefined,
      assignmentType,
      activeOnly: activeOnly !== 'false',
    });
  }

  @Post('assignments')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  assignEmployee(
    @Body()
    body: {
      employeeCode?: string;
      userId?: number;
      positionId: number;
      assignmentType?: AssignmentType;
      decisionNumber?: string | null;
      effectiveFrom?: string;
      effectiveTo?: string | null;
      note?: string | null;
      replaceExistingPrimary?: boolean;
    },
  ) {
    return this.orgService.assignEmployee(body);
  }

  @Patch('assignments/:id/end')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  endAssignment(
    @Param('id', ParseIntPipe) id: number,
    @Body() body?: { effectiveTo?: string },
  ) {
    return this.orgService.endAssignment(id, body?.effectiveTo);
  }

  @Get('delegations')
  listDelegations(@Query('activeOnly') activeOnly?: string) {
    return this.orgService.listDelegations(activeOnly === 'true');
  }

  @Post('delegations')
  createDelegation(
    @Req() req: any,
    @Body()
    body: {
      delegatorUserId: number;
      delegateUserId: number;
      positionId?: number | null;
      requestTypeIds?: number[] | null;
      startAt: string;
      endAt: string;
      reason?: string | null;
    },
  ) {
    return this.orgService.createDelegation({
      ...body,
      createdBy: req?.user?.hrmId ? Number(req.user.hrmId) : null,
    });
  }

  @Delete('delegations/:id')
  revokeDelegation(@Param('id', ParseIntPipe) id: number) {
    return this.orgService.revokeDelegation(id);
  }

  @Post('simulate-approval')
  simulateApprovalFlow(
    @Body()
    body: {
      userIdOrCode: number | string;
      steps: ApprovalRuleStep[];
      amount?: number;
      leaveDays?: number;
      requestTypeId?: number;
      preferredPositionId?: number | null;
    },
  ) {
    return this.orgService.simulateApprovalFlow(body);
  }
}
