import {
  Injectable,
  OnModuleInit,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { OrgStructureService } from '../../org-structure/org-structure.service';
import type { ApprovalRuleStep } from '../../org-structure/org-structure.types';
import {
  DEFAULT_WORKFLOWS,
  DefaultWorkflowDefinition,
} from './workflows.constants';
import { REQUEST_TYPE_METADATA } from '../../constants/requestTypes.constants';
import {
  resolveApproversFromDbWorkflow as resolveApproversFromDbWorkflowService,
  clearWorkflowCache as clearWorkflowCacheService,
} from '../../service/approvalWorkflow.service';

@Injectable()
export class WorkflowsService implements OnModuleInit {
  private readonly logger = new Logger(WorkflowsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly orgStructure: OrgStructureService,
  ) {}

  async onModuleInit() {
    try {
      await this.initDefaultWorkflows();
    } catch (err: any) {
      this.logger.error(
        `Error initializing approval workflows: ${err.message || err}`,
      );
    }
  }

  /**
   * Helper tìm workflow mặc định theo requestTypeId
   */
  private getDefaultWorkflow(
    requestTypeId: number,
  ): DefaultWorkflowDefinition | undefined {
    return DEFAULT_WORKFLOWS.find(
      (w) => w.request_type_id === Number(requestTypeId),
    );
  }

  /**
   * Tự động khởi tạo và đồng bộ các luồng duyệt chuẩn vào Database
   * Tối ưu hóa: 1 truy vấn lấy toàn bộ ID hiện có và bulkCreate các luồng còn thiếu (thay vì N queries tuần tự)
   */
  async initDefaultWorkflows() {
    this.logger.log('Checking and synchronizing default request types & approval workflows...');

    // 1. Đồng bộ toàn bộ 28 loại đề nghị chuẩn vào bảng teams & requesttypes nếu còn thiếu
    const metadataList = Object.values(REQUEST_TYPE_METADATA);
    const existingTypes = await this.prisma.requesttypes.findMany({
      select: { id: true, path: true },
    });
    const existingTypeIds = new Set(existingTypes.map((t) => Number(t.id)));

    for (const meta of metadataList) {
      if (!existingTypeIds.has(meta.id)) {
        try {
          const deptName = (meta.departmentName || 'Tổ chức').trim();
          await this.prisma.teams.upsert({
            where: { name: deptName },
            update: {},
            create: {
              name: deptName,
              description: `Bộ phận ${deptName}`,
              created_at: new Date(),
            },
          });

          const wfDef = this.getDefaultWorkflow(meta.id);
          await this.prisma.requesttypes.create({
            data: {
              id: meta.id,
              name: meta.name,
              path: meta.path,
              despartmentName: deptName,
              sort: meta.id,
              approval_type: (wfDef?.approval_type || 'sequential') as any,
              approval_deadline_hours: wfDef?.deadline_hours || 24,
              description: wfDef?.description || meta.name,
              created_at: new Date(),
            },
          });
        } catch (err: any) {
          this.logger.warn(
            `Could not sync default requestType #${meta.id}: ${err.message}`,
          );
        }
      }
    }

    // 2. Đồng bộ các luồng phê duyệt mặc định vào bảng approval_workflows
    const existingWorkflows = await this.prisma.approval_workflows.findMany({
      select: { request_type_id: true },
    });
    const existingIds = new Set(
      existingWorkflows.map((item) => Number(item.request_type_id)),
    );

    const toCreate = DEFAULT_WORKFLOWS.filter(
      (def) => !existingIds.has(def.request_type_id),
    ).map((def) => ({
      request_type_id: def.request_type_id,
      request_type_code: def.request_type_code,
      request_type_name: def.request_type_name,
      department_name: def.department_name,
      approval_type: def.approval_type as any,
      deadline_hours: def.deadline_hours,
      steps: def.steps as any,
      is_active: true,
      description: def.description,
      created_at: new Date(),
      updated_at: new Date(),
    }));

    if (toCreate.length > 0) {
      await this.prisma.approval_workflows.createMany({
        data: toCreate,
        skipDuplicates: true,
      });
      this.logger.log(
        `Synchronized ${toCreate.length} default approval workflows.`,
      );
    } else {
      this.logger.log(
        'Approval workflows synchronized successfully (no new workflows).',
      );
    }
  }

  /**
   * Lấy toàn bộ danh sách quy trình duyệt
   */
  async getAllWorkflows() {
    const list = await this.prisma.approval_workflows.findMany({
      orderBy: { request_type_id: 'asc' },
    });
    return { result: list, data: list };
  }

  /**
   * Lấy chi tiết quy trình duyệt theo request_type_id
   */
  async getWorkflowByRequestTypeId(requestTypeId: number) {
    const workflow = await this.prisma.approval_workflows.findUnique({
      where: { request_type_id: Number(requestTypeId) },
    });
    if (!workflow) {
      const defaultDef = this.getDefaultWorkflow(requestTypeId);
      if (defaultDef) {
        return { result: defaultDef, data: defaultDef };
      }
      throw new NotFoundException(
        `Workflow for request type ID ${requestTypeId} not found`,
      );
    }
    return { result: workflow, data: workflow };
  }

  /**
   * Cập nhật quy trình duyệt cho loại đề nghị
   */
  async updateWorkflow(
    requestTypeId: number,
    data: Partial<DefaultWorkflowDefinition & { is_active?: boolean }>,
  ) {
    const id = Number(requestTypeId);
    const defaultDef = this.getDefaultWorkflow(id);
    const existing = await this.prisma.approval_workflows.findUnique({
      where: { request_type_id: id },
    });

    let workflow;
    if (!existing) {
      workflow = await this.prisma.approval_workflows.create({
        data: {
          request_type_id: id,
          request_type_code:
            data.request_type_code ||
            defaultDef?.request_type_code ||
            `TYPE_${id}`,
          request_type_name:
            data.request_type_name ||
            defaultDef?.request_type_name ||
            `Đề nghị ${id}`,
          department_name:
            data.department_name || defaultDef?.department_name || 'Khác',
          approval_type: (data.approval_type ||
            defaultDef?.approval_type ||
            'sequential') as any,
          deadline_hours:
            data.deadline_hours ?? defaultDef?.deadline_hours ?? 24,
          steps: (data.steps || defaultDef?.steps || []) as any,
          is_active:
            data.is_active !== undefined
              ? data.is_active
              : data.steps
                ? data.steps.length > 0
                : true,
          description: data.description ?? defaultDef?.description ?? '',
          created_at: new Date(),
          updated_at: new Date(),
        },
      });
    } else {
      const updateData: any = { updated_at: new Date() };
      if (data.request_type_code !== undefined)
        updateData.request_type_code = data.request_type_code;
      if (data.request_type_name !== undefined)
        updateData.request_type_name = data.request_type_name;
      if (data.department_name !== undefined)
        updateData.department_name = data.department_name;
      if (data.approval_type !== undefined)
        updateData.approval_type = data.approval_type;
      if (data.deadline_hours !== undefined)
        updateData.deadline_hours = data.deadline_hours;
      if (data.steps !== undefined) updateData.steps = data.steps;
      if (data.is_active !== undefined) updateData.is_active = data.is_active;
      if (data.description !== undefined)
        updateData.description = data.description;

      workflow = await this.prisma.approval_workflows.update({
        where: { request_type_id: id },
        data: updateData,
      });
    }

    clearWorkflowCacheService(id);
    return { result: workflow, message: 'Cập nhật luồng phê duyệt thành công' };
  }

  /**
   * Khôi phục về luồng duyệt mặc định chuẩn
   */
  async resetToDefault(requestTypeId: number) {
    const id = Number(requestTypeId);
    const defaultDef = this.getDefaultWorkflow(id);
    if (!defaultDef) {
      throw new NotFoundException(
        `No default definition for request type ID ${id}`,
      );
    }

    const workflow = await this.prisma.approval_workflows.upsert({
      where: { request_type_id: id },
      update: {
        request_type_code: defaultDef.request_type_code,
        request_type_name: defaultDef.request_type_name,
        department_name: defaultDef.department_name,
        steps: defaultDef.steps as any,
        approval_type: defaultDef.approval_type as any,
        deadline_hours: defaultDef.deadline_hours,
        description: defaultDef.description || '',
        is_active: true,
        updated_at: new Date(),
      },
      create: {
        request_type_id: id,
        request_type_code: defaultDef.request_type_code,
        request_type_name: defaultDef.request_type_name,
        department_name: defaultDef.department_name,
        steps: defaultDef.steps as any,
        approval_type: defaultDef.approval_type as any,
        deadline_hours: defaultDef.deadline_hours,
        description: defaultDef.description || '',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    });

    clearWorkflowCacheService(id);
    return {
      result: workflow,
      message: 'Khôi phục về quy trình mặc định thành công',
    };
  }

  /**
   * Giải quyết danh sách người duyệt cụ thể từ cấu hình động trong DB
   * Tái sử dụng trực tiếp hàm dùng chung từ approvalWorkflow.service
   */
  async resolveApproversFromDbWorkflow(
    requestTypeId: number,
    userId: string | number,
  ): Promise<any[] | null> {
    try {
      return await resolveApproversFromDbWorkflowService(requestTypeId, userId);
    } catch (error: any) {
      this.logger.error(
        `Error resolving approvers from DB workflow: ${error.message || error}`,
      );
      return null;
    }
  }

  /**
   * Trả về danh mục cấp bậc & vị trí định biên từ HRMS VIP để UI Request chọn cấu hình bước duyệt
   */
  async getOrgMetadata() {
    const [jobLevels, positions] = await Promise.all([
      this.orgStructure.listJobLevels(),
      this.orgStructure.listPositions(),
    ]);
    return {
      result: { jobLevels, positions },
      jobLevels,
      positions,
    };
  }

  /**
   * Chạy thử luồng phê duyệt ngay từ màn hình Cấu hình Workflow trên DK Request
   */
  async simulateWorkflowSteps(body: {
    userIdOrCode: number | string;
    steps: ApprovalRuleStep[];
    amount?: number;
    leaveDays?: number;
    requestTypeId?: number;
  }) {
    const res = await this.orgStructure.simulateApprovalFlow(body);
    return { result: res, data: res };
  }
}
