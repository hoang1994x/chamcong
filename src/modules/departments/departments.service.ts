import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { clearWorkflowCache } from '../../service/approvalWorkflow.service';

@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAllIncludeRequestType() {
    const departments = await this.prisma.teams.findMany({
      include: {
        requestTypes: {
          orderBy: [{ sort: 'asc' }, { id: 'asc' }],
        },
        teamLeader: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            position: true,
          },
        },
        _count: {
          select: {
            users: true,
            requestTypes: true,
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    });
    return { result: departments, data: departments };
  }

  async getAll() {
    const departments = await this.prisma.teams.findMany({
      include: {
        teamLeader: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            position: true,
          },
        },
        requestTypes: {
          select: {
            id: true,
            name: true,
            path: true,
            despartmentName: true,
            sort: true,
          },
          orderBy: [{ sort: 'asc' }, { id: 'asc' }],
        },
        _count: {
          select: {
            users: true,
            requestTypes: true,
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    });
    return { result: departments, data: departments };
  }

  async getById(id: string) {
    const department = await this.prisma.teams.findUnique({
      where: { name: id },
      include: {
        teamLeader: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            position: true,
          },
        },
        users: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            position: true,
          },
        },
        requestTypes: {
          orderBy: [{ sort: 'asc' }, { id: 'asc' }],
        },
      },
    });
    if (!department) {
      throw new NotFoundException('Department not found');
    }
    return { result: department };
  }

  async createOne(body: any) {
    const deptName = (body?.name || '').trim();
    if (!deptName) {
      throw new BadRequestException('Tên phòng ban là bắt buộc');
    }
    const existing = await this.prisma.teams.findUnique({
      where: { name: deptName },
    });
    if (existing) {
      throw new BadRequestException(`Phòng ban "${deptName}" đã tồn tại`);
    }

    const department = await this.prisma.teams.create({
      data: {
        name: deptName,
        description: body.description ?? `Phòng ban ${deptName}`,
        team_leader: body.team_leader ? Number(body.team_leader) : null,
        created_at: new Date(),
      },
      include: {
        teamLeader: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            position: true,
          },
        },
      },
    });
    return {
      result: department,
      message: `Tạo phòng ban "${deptName}" thành công`,
    };
  }

  async updateOne(name: string, body: any) {
    const targetName = (name || '').trim();
    const existing = await this.prisma.teams.findUnique({
      where: { name: targetName },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phòng ban "${targetName}"`);
    }

    const updateData: any = {};
    if (body.description !== undefined)
      updateData.description = body.description;
    if (body.team_leader !== undefined) {
      updateData.team_leader = body.team_leader
        ? Number(body.team_leader)
        : null;
    }

    const newName = body.newName ? String(body.newName).trim() : '';
    if (newName && newName !== targetName) {
      updateData.name = newName;
    }

    const updated = await this.prisma.teams.update({
      where: { name: targetName },
      data: updateData,
      include: {
        teamLeader: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            position: true,
          },
        },
      },
    });

    if (newName && newName !== targetName) {
      await this.prisma.approval_workflows.updateMany({
        where: { department_name: targetName },
        data: { department_name: newName, updated_at: new Date() },
      });
      clearWorkflowCache();
    }

    return {
      result: updated,
      message: `Cập nhật phòng ban "${updated.name}" thành công`,
    };
  }

  /**
   * Chuyển 1 hoặc nhiều loại đề nghị (nghiệp vụ) sang phòng ban khác
   */
  async transferRequestTypes(body: any) {
    const rawIds = Array.isArray(body?.requestTypeIds)
      ? body.requestTypeIds
      : body?.requestTypeId
        ? [body.requestTypeId]
        : [];
    const requestTypeIds = rawIds
      .map((id: any) => Number(id))
      .filter((id: number) => !Number.isNaN(id) && id > 0);

    const targetDepartment = String(body?.targetDepartment || '').trim();
    const syncWorkflowDepartment = body?.syncWorkflowDepartment !== false;

    if (requestTypeIds.length === 0) {
      throw new BadRequestException(
        'Vui lòng chọn ít nhất 1 loại đề nghị cần chuyển',
      );
    }
    if (!targetDepartment) {
      throw new BadRequestException(
        'Vui lòng chọn hoặc nhập phòng ban đích tiếp nhận',
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Đảm bảo phòng ban đích tồn tại trong bảng teams
      const dept = await tx.teams.upsert({
        where: { name: targetDepartment },
        update: {},
        create: {
          name: targetDepartment,
          description: `Phòng ban ${targetDepartment}`,
          created_at: new Date(),
        },
      });

      // 2. Cập nhật phòng ban tiếp nhận cho các loại đề nghị đã chọn
      await tx.requesttypes.updateMany({
        where: { id: { in: requestTypeIds } },
        data: { despartmentName: dept.name },
      });

      // 3. Đồng bộ bảng approval_workflows và bước duyệt DEPARTMENT_LEADER (nếu bật)
      const workflows = await tx.approval_workflows.findMany({
        where: { request_type_id: { in: requestTypeIds } },
      });

      for (const wf of workflows) {
        const wfUpdateData: any = {
          department_name: dept.name,
          updated_at: new Date(),
        };

        if (syncWorkflowDepartment && Array.isArray(wf.steps)) {
          wfUpdateData.steps = (wf.steps as any[]).map((step: any) => {
            if (
              step &&
              (step.approver_type === 'DEPARTMENT_LEADER' ||
                step.approver_type === 'FUNCTIONAL_LEADER')
            ) {
              return {
                ...step,
                department: dept.name,
                title:
                  step.approver_type === 'DEPARTMENT_LEADER'
                    ? `Trưởng phòng ${dept.name}`
                    : step.title,
              };
            }
            return step;
          });
        }

        await tx.approval_workflows.update({
          where: { id: wf.id },
          data: wfUpdateData,
        });
      }

      const updatedTypes = await tx.requesttypes.findMany({
        where: { id: { in: requestTypeIds } },
      });

      return updatedTypes;
    });

    for (const id of requestTypeIds) {
      clearWorkflowCache(id);
    }

    return {
      result,
      message: `Đã chuyển ${requestTypeIds.length} nghiệp vụ đề nghị sang phòng ban "${targetDepartment}" thành công`,
    };
  }

  async deleteOne(name: string, fallbackDepartment?: string) {
    const targetName = (name || '').trim();
    const existing = await this.prisma.teams.findUnique({
      where: { name: targetName },
      include: {
        requestTypes: { select: { id: true, name: true } },
        users: { select: { id: true } },
      },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phòng ban "${targetName}"`);
    }

    const rtIds = existing.requestTypes.map((rt) => rt.id);
    const userCount = existing.users.length;

    if ((rtIds.length > 0 || userCount > 0) && !fallbackDepartment) {
      throw new BadRequestException(
        `Phòng ban "${targetName}" đang có ${rtIds.length} nghiệp vụ đề nghị và ${userCount} nhân sự. Vui lòng chọn phòng ban tiếp nhận thay thế trước khi xóa!`,
      );
    }

    if (fallbackDepartment && fallbackDepartment.trim() === targetName) {
      throw new BadRequestException(
        'Phòng ban tiếp nhận thay thế phải khác phòng ban đang xóa',
      );
    }

    if (fallbackDepartment && (rtIds.length > 0 || userCount > 0)) {
      const targetFallback = fallbackDepartment.trim();
      await this.prisma.teams.upsert({
        where: { name: targetFallback },
        update: {},
        create: {
          name: targetFallback,
          description: `Phòng ban ${targetFallback}`,
          created_at: new Date(),
        },
      });

      if (rtIds.length > 0) {
        await this.transferRequestTypes({
          requestTypeIds: rtIds,
          targetDepartment: targetFallback,
          syncWorkflowDepartment: true,
        });
      }

      if (userCount > 0) {
        await this.prisma.users.updateMany({
          where: { department: targetName },
          data: { department: targetFallback },
        });
      }
    }

    await this.prisma.teams.delete({
      where: { name: targetName },
    });
    return {
      result: 'Department deleted successfully',
      message: `Đã xóa phòng ban "${targetName}" thành công`,
    };
  }
}
