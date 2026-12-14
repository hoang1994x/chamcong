import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { diskStorage } from 'multer';
import { RequireAttendanceRoles } from '../auth/decorators/roles.decorator';
import { AttendanceAuthGuard } from '../auth/guards/attendance-auth.guard';
import {
  HrLifecycleService,
  type CandidateSource,
  type CandidateStage,
  type ContractType,
  type HrDocType,
  type ProbationResult,
} from './hr-lifecycle.service';

const HR_UPLOAD_DIR = join(process.cwd(), 'uploads', 'hr');
const ALLOWED_EXTS = new Set(['.pdf', '.doc', '.docx', '.png', '.jpg', '.jpeg', '.webp']);

@ApiTags('HR Lifecycle (ATS, CV, Probation & Employee 360)')
@ApiBearerAuth('JWT-auth')
@UseGuards(AttendanceAuthGuard)
@Controller('hr-lifecycle')
export class HrLifecycleController {
  constructor(private readonly hrService: HrLifecycleService) {}

  @Get('alerts')
  getDashboardAlerts() {
    return this.hrService.getDashboardAlerts();
  }

  @Get('p2-competencies')
  listP2Competencies(@Query('positionCode') positionCode?: string) {
    return this.hrService.listP2Competencies(positionCode);
  }

  // --- Recruitment Openings (from DK Request recruitment_requests) ---
  @Get('openings')
  listRecruitmentOpenings() {
    return this.hrService.listRecruitmentOpenings();
  }

  // --- CV & Document File Upload ---
  @Post('upload')
  @RequireAttendanceRoles('admin', 'hr', 'director', 'manager')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          mkdirSync(HR_UPLOAD_DIR, { recursive: true });
          cb(null, HR_UPLOAD_DIR);
        },
        filename: (_req, file, cb) => {
          const ext = extname(file.originalname || '').toLowerCase() || '.bin';
          const safeBase = String(file.originalname || 'file')
            .replace(ext, '')
            .replace(/[^a-zA-Z0-9_-]+/g, '_')
            .slice(0, 40);
          cb(null, `${Date.now()}_${safeBase}${ext}`);
        },
      }),
      fileFilter: (_req, file, cb) => {
        const ext = extname(file.originalname || '').toLowerCase();
        if (!ALLOWED_EXTS.has(ext)) {
          return cb(
            new BadRequestException(
              `Định dạng tệp "${ext}" không được hỗ trợ. Chỉ chấp nhận PDF, DOC, DOCX, PNG, JPG, WEBP.`,
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  uploadHrFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn tệp CV / giấy tờ để tải lên.');
    }
    return {
      fileUrl: `/uploads/hr/${file.filename}`,
      fileName: file.originalname,
      size: file.size,
    };
  }

  // --- Candidates & CV ---
  @Get('candidates')
  listCandidates(
    @Query('recruitmentRequestId') recruitmentRequestId?: string,
    @Query('stage') stage?: CandidateStage,
    @Query('orgUnitId') orgUnitId?: string,
    @Query('search') search?: string,
  ) {
    return this.hrService.listCandidates({
      recruitmentRequestId: recruitmentRequestId ? Number(recruitmentRequestId) : undefined,
      stage,
      orgUnitId: orgUnitId ? Number(orgUnitId) : undefined,
      search,
    });
  }

  @Post('candidates')
  @RequireAttendanceRoles('admin', 'hr', 'director', 'manager')
  createCandidate(
    @Req() req: any,
    @Body()
    body: {
      fullName: string;
      recruitmentRequestId?: number | null;
      orgUnitId?: number | null;
      positionId?: number | null;
      appliedPositionTitle?: string | null;
      phone?: string | null;
      email?: string | null;
      gender?: string | null;
      birthDate?: string | null;
      educationLevel?: string | null;
      major?: string | null;
      experienceYears?: number | null;
      source?: CandidateSource;
      cvFileUrl?: string | null;
      cvFileName?: string | null;
      expectedSalary?: number | null;
      interviewNotes?: string | null;
    },
  ) {
    return this.hrService.createCandidate({
      ...body,
      createdBy: req?.user?.hrmId ? Number(req.user.hrmId) : null,
    });
  }

  @Patch('candidates/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director', 'manager')
  updateCandidate(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.hrService.updateCandidate(id, body);
  }

  @Delete('candidates/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  deleteCandidate(@Param('id', ParseIntPipe) id: number) {
    return this.hrService.deleteCandidate(id);
  }

  @Patch('candidates/:id/pass-cv')
  @RequireAttendanceRoles('admin', 'hr', 'director', 'manager')
  passCvAndScheduleInterview(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      interviewDate: string;
      interviewLocation?: string | null;
      interviewerUserId?: number | null;
      jobDescription?: string | null;
      interviewNotes?: string | null;
    },
  ) {
    return this.hrService.passCvAndScheduleInterview(id, body);
  }

  @Patch('candidates/:id/interview-evaluation')
  @RequireAttendanceRoles('admin', 'hr', 'director', 'manager')
  saveLiveInterviewEvaluation(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      items: Array<{
        code: string;
        name: string;
        groupCode?: string;
        targetLevel?: number;
        assessedLevel: number;
        weight?: number;
        note?: string;
      }>;
      recommendedP2Level?: string | null;
      interviewNotes?: string | null;
      offeredSalary?: number | null;
      nextStage?: CandidateStage;
    },
  ) {
    return this.hrService.saveLiveInterviewEvaluation(id, {
      ...body,
      evaluatedBy: req?.user?.hrmId ? Number(req.user.hrmId) : null,
    });
  }

  @Post('candidates/:id/convert-to-employee')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  convertCandidateToEmployee(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      employeeCode?: string;
      orgUnitId?: number | null;
      positionId?: number | null;
      onboardDate?: string;
      probationDays?: number;
      probationSalary?: number | null;
      officialSalary?: number | null;
      decisionNumber?: string | null;
    },
  ) {
    return this.hrService.convertCandidateToEmployee(id, {
      ...body,
      createdBy: req?.user?.hrmId ? Number(req.user.hrmId) : null,
    });
  }

  // --- Probation Evaluations ---
  @Get('probations')
  listProbations(@Query('result') result?: ProbationResult) {
    return this.hrService.listProbations({ result });
  }

  @Patch('probations/:id/evaluate')
  @RequireAttendanceRoles('admin', 'hr', 'director', 'manager')
  evaluateProbation(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      scoreProfessional?: number | null;
      scoreAttitude?: number | null;
      scoreTeamwork?: number | null;
      scorePerformance?: number | null;
      managerComment?: string | null;
      hrComment?: string | null;
      result: ProbationResult;
      extendedToDate?: string | null;
      officialContractType?: ContractType;
      officialSalary?: number | null;
      officialContractMonths?: number;
    },
  ) {
    return this.hrService.evaluateProbation(id, {
      ...body,
      decidedBy: req?.user?.hrmId ? Number(req.user.hrmId) : null,
    });
  }

  // --- Employee 360, Contracts & Documents ---
  @Get('employees/:code/profile-360')
  getEmployee360(@Param('code') code: string) {
    return this.hrService.getEmployee360(code);
  }

  @Post('contracts')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  createContract(
    @Req() req: any,
    @Body()
    body: {
      employeeCode: string;
      contractNumber: string;
      contractType: ContractType;
      startDate: string;
      endDate?: string | null;
      baseSalary?: number | null;
      insuranceSalary?: number | null;
      allowanceSummary?: string | null;
      signedDate?: string | null;
      attachmentUrl?: string | null;
      note?: string | null;
    },
  ) {
    return this.hrService.createContract({
      ...body,
      createdBy: req?.user?.hrmId ? Number(req.user.hrmId) : null,
    });
  }

  @Post('documents')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  addDocument(
    @Req() req: any,
    @Body()
    body: {
      employeeCode: string;
      docType: HrDocType;
      title: string;
      fileUrl: string;
      fileName?: string | null;
      issuedDate?: string | null;
      expiryDate?: string | null;
      note?: string | null;
    },
  ) {
    return this.hrService.addDocument({
      ...body,
      createdBy: req?.user?.hrmId ? Number(req.user.hrmId) : null,
    });
  }

  @Delete('documents/:id')
  @RequireAttendanceRoles('admin', 'hr', 'director')
  deleteDocument(@Param('id', ParseIntPipe) id: number) {
    return this.hrService.deleteDocument(id);
  }
}
