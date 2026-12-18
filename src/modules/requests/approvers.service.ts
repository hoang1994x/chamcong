import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  InternalServerErrorException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { EquipmentIntegrationService } from '../equipment-integration/equipment-integration.service';
import {
  UpdateApprovalStatusDto,
  ForwardApprovalDto,
} from './dto/update-approval.dto';
import { REQUEST_TYPE_CODES } from '../../constants/requestTypes.constants';
import {
  DEPARTMENT_NAMES,
  WORKFLOW_ROLE_IDENTIFIERS,
} from '../../constants/organization.constants';
import {
  resolveSingleUserByRole,
  resolveUsersByRole,
  getCeo,
  getLeaderOfDepartment,
  getTeamLeader,
  isDepartmentTeamLeader,
  getManagerLevel2,
  resolveApproversFromDbWorkflow,
  resolveApproversPipeline,
} from '../../service/approvalWorkflow.service';
import { createNotification } from '../notifications/notifications.service';
import { sendEmail } from '../../service/sendmailService';
import { RequestIntegrationService } from '../../request/services/request-integration.service';

const moduleLogger = new Logger('ApproversServiceLog');

const hasValue = (value: any): boolean =>
  value !== undefined && value !== null && String(value).trim() !== '';

@Injectable()
export class ApproversService {
  private readonly logger = new Logger(ApproversService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly requestIntegrationService: RequestIntegrationService,
    @Optional() private readonly equipmentIntegration?: EquipmentIntegrationService,
  ) {}

  // --- Các luồng giải quyết danh sách người phê duyệt chuẩn hóa theo nghiệp vụ ---

  private getAccountingWorkflowApprovers(userId: string | number) {
    return resolveApproversPipeline(
      getTeamLeader(userId),
      getLeaderOfDepartment(DEPARTMENT_NAMES.KE_TOAN),
      getCeo(),
    );
  }

  private async getHumanResourceWorkflowApprovers(userId: string | number) {
    const isTeamLeader = await isDepartmentTeamLeader(userId);
    const resolvers: any[] = [];
    if (!isTeamLeader) {
      resolvers.push(getTeamLeader(userId), getManagerLevel2(userId));
    }
    resolvers.push(getLeaderOfDepartment(DEPARTMENT_NAMES.TO_CHUC), getCeo());
    return resolveApproversPipeline(...resolvers);
  }

  private getInnovationWorkflowApprovers(userId: string | number) {
    return resolveApproversPipeline(
      getTeamLeader(userId),
      getLeaderOfDepartment(DEPARTMENT_NAMES.KY_THUAT),
      getCeo(),
    );
  }

  private getManagerAndLeaderOfToChucApprovers(userId: string | number) {
    return resolveApproversPipeline(
      getTeamLeader(userId),
      getLeaderOfDepartment(DEPARTMENT_NAMES.TO_CHUC),
    );
  }

  private getLeaderOfToChucApprovers() {
    return resolveApproversPipeline(
      getLeaderOfDepartment(DEPARTMENT_NAMES.TO_CHUC),
    );
  }

  private getDirectManagerApprovers(userId: string | number) {
    return resolveApproversPipeline(getTeamLeader(userId));
  }

  private getAdminSpecialistApprovers() {
    return resolveApproversPipeline(
      resolveSingleUserByRole(WORKFLOW_ROLE_IDENTIFIERS.ADMIN_SPECIALIST),
    );
  }

  private getManagerAndAdminSpecialistApprovers(userId: string | number) {
    return resolveApproversPipeline(
      getTeamLeader(userId),
      resolveSingleUserByRole(WORKFLOW_ROLE_IDENTIFIERS.ADMIN_SPECIALIST),
    );
  }

  private getDocumentEditWorkflowApprovers(userId: string | number) {
    return resolveApproversPipeline(
      getTeamLeader(userId),
      resolveSingleUserByRole(WORKFLOW_ROLE_IDENTIFIERS.DOCUMENT_SPECIALIST),
    );
  }

  private getTrainingWorkflowApprovers(userId: string | number) {
    return resolveApproversPipeline(
      getTeamLeader(userId),
      resolveSingleUserByRole(WORKFLOW_ROLE_IDENTIFIERS.TRAINING_SPECIALIST),
      getCeo(),
    );
  }

  private getVehicleWorkflowApprovers() {
    return resolveApproversPipeline(
      resolveUsersByRole(WORKFLOW_ROLE_IDENTIFIERS.VEHICLE_APPROVERS),
    );
  }

  private getBusinessWorkflowApprovers(userId: string | number) {
    return resolveApproversPipeline(
      getTeamLeader(userId),
      resolveSingleUserByRole(WORKFLOW_ROLE_IDENTIFIERS.BUSINESS_APPROVER_1),
      resolveSingleUserByRole(WORKFLOW_ROLE_IDENTIFIERS.BUSINESS_APPROVER_2),
    );
  }

  private getInvoiceWorkflowApprovers() {
    return resolveApproversPipeline(
      getLeaderOfDepartment(DEPARTMENT_NAMES.KE_TOAN),
    );
  }

  private getUnionWorkflowApprovers() {
    return resolveApproversPipeline(
      getLeaderOfDepartment(DEPARTMENT_NAMES.CONG_DOAN),
    );
  }

  private getDefaultDynamicWorkflowApprovers(userId: string | number) {
    return resolveApproversPipeline(getTeamLeader(userId), getCeo());
  }

  /**
   * Lấy danh sách người duyệt theo loại đề nghị và user
   */
  async getRequestApprovers(requestTypeId: number, userId: string | number) {
    const requestId = Number(requestTypeId);
    if (!requestId || !userId) {
      throw new BadRequestException('Invalid request ID or user ID');
    }

    // 1. Ưu tiên giải quyết từ luồng duyệt động trong DB
    const dbApprovers = await resolveApproversFromDbWorkflow(requestId, userId);
    if (dbApprovers && dbApprovers.length > 0) {
      return { result: dbApprovers };
    }

    // 2. Fallback sang logic chuẩn nếu chưa có cấu hình động
    let approvers: any[] = [];
    switch (requestId) {
      case REQUEST_TYPE_CODES.PAYMENT:
      case REQUEST_TYPE_CODES.ADVANCE_MONEY:
      case REQUEST_TYPE_CODES.ADVANCE_CLEARANCE:
        approvers = await this.getAccountingWorkflowApprovers(userId);
        break;

      case REQUEST_TYPE_CODES.LEAVE:
        approvers = await this.getDirectManagerApprovers(userId);
        break;

      case REQUEST_TYPE_CODES.STATIONERY:
      case REQUEST_TYPE_CODES.MEETING_ROOM:
      case REQUEST_TYPE_CODES.EXPRESS_DELIVERY:
      case REQUEST_TYPE_CODES.OFFICE_DOCUMENT:
      case REQUEST_TYPE_CODES.NOTARIZATION:
        approvers = await this.getAdminSpecialistApprovers();
        break;

      case 6:
        approvers = await this.getManagerAndAdminSpecialistApprovers(userId);
        break;

      case 5:
      case 10:
      case REQUEST_TYPE_CODES.OVERTIME:
      case REQUEST_TYPE_CODES.TASK_CONFIRM:
      case REQUEST_TYPE_CODES.OFFICE_EQUIPMENT:
      case REQUEST_TYPE_CODES.LUNCH_STOP:
        approvers = await this.getManagerAndLeaderOfToChucApprovers(userId);
        break;

      case REQUEST_TYPE_CODES.RECRUITMENT:
      case REQUEST_TYPE_CODES.PROMOTION:
      case REQUEST_TYPE_CODES.TRANSFER:
      case REQUEST_TYPE_CODES.RESIGNATION:
        approvers = await this.getHumanResourceWorkflowApprovers(userId);
        break;

      case REQUEST_TYPE_CODES.INNOVATION:
        approvers = await this.getInnovationWorkflowApprovers(userId);
        break;

      case REQUEST_TYPE_CODES.EQUIPMENT_REPAIR:
      case REQUEST_TYPE_CODES.ADMINISTRATIVE:
        approvers = await this.getLeaderOfToChucApprovers();
        break;

      case REQUEST_TYPE_CODES.DOCUMENT_EDIT:
        approvers = await this.getDocumentEditWorkflowApprovers(userId);
        break;

      case REQUEST_TYPE_CODES.INVOICE:
        approvers = await this.getInvoiceWorkflowApprovers();
        break;

      case REQUEST_TYPE_CODES.UNION_PAYMENT:
        approvers = await this.getUnionWorkflowApprovers();
        break;

      case REQUEST_TYPE_CODES.TRAINING:
        approvers = await this.getTrainingWorkflowApprovers(userId);
        break;

      case REQUEST_TYPE_CODES.VEHICLE:
        approvers = await this.getVehicleWorkflowApprovers();
        break;

      case REQUEST_TYPE_CODES.BUSINESS_PAYMENT:
      case REQUEST_TYPE_CODES.BUSINESS_ADVANCE_MONEY:
      case REQUEST_TYPE_CODES.BUSINESS_ADVANCE_CLEARANCE:
        approvers = await this.getBusinessWorkflowApprovers(userId);
        break;

      default:
        approvers = await this.getDefaultDynamicWorkflowApprovers(userId);
        break;
    }

    if (!approvers) {
      throw new NotFoundException('No approvers found');
    }
    return { result: approvers };
  }

  /**
   * Lấy danh sách người theo dõi theo loại đề nghị và user
   */
  async getRequestFollowers(requestTypeId: number, userId: string | number) {
    const requestId = Number(requestTypeId);
    if (!requestId || !userId) {
      throw new BadRequestException('Invalid request ID or user ID');
    }

    let followers: any[] = [];
    switch (requestId) {
      case REQUEST_TYPE_CODES.STATIONERY:
      case REQUEST_TYPE_CODES.EXPRESS_DELIVERY:
      case REQUEST_TYPE_CODES.OFFICE_DOCUMENT:
      case REQUEST_TYPE_CODES.NOTARIZATION:
        followers = await resolveApproversPipeline(
          getLeaderOfDepartment(DEPARTMENT_NAMES.TO_CHUC),
        );
        break;

      case REQUEST_TYPE_CODES.MEETING_ROOM:
        followers = await resolveApproversPipeline(
          resolveSingleUserByRole(
            WORKFLOW_ROLE_IDENTIFIERS.MEETING_ROOM_SPECIALIST,
          ),
          getLeaderOfDepartment(DEPARTMENT_NAMES.TO_CHUC),
        );
        break;

      case REQUEST_TYPE_CODES.EQUIPMENT_REPAIR:
      case REQUEST_TYPE_CODES.OFFICE_EQUIPMENT:
        followers = await resolveApproversPipeline(
          resolveSingleUserByRole(WORKFLOW_ROLE_IDENTIFIERS.ADMIN_SPECIALIST),
        );
        break;

      case REQUEST_TYPE_CODES.UNION_PAYMENT:
        followers = await resolveApproversPipeline(
          resolveUsersByRole(WORKFLOW_ROLE_IDENTIFIERS.UNION_FOLLOWERS),
        );
        break;

      case REQUEST_TYPE_CODES.VEHICLE:
        followers = await resolveApproversPipeline(
          resolveUsersByRole(WORKFLOW_ROLE_IDENTIFIERS.VEHICLE_FOLLOWERS),
        );
        break;

      case REQUEST_TYPE_CODES.ADMINISTRATIVE:
        followers = await resolveApproversPipeline(
          resolveSingleUserByRole(WORKFLOW_ROLE_IDENTIFIERS.ADMIN_SUPERVISOR),
          resolveSingleUserByRole(WORKFLOW_ROLE_IDENTIFIERS.ADMIN_SPECIALIST),
        );
        break;

      default:
        followers = [];
        break;
    }

    return { result: followers || [] };
  }

  private async findActionableApprover(
    tx: any,
    { request_id, user_id, approver_id, step }: any,
  ) {
    const baseWhere = {
      request_id: Number(request_id),
      user_id: Number(user_id),
      status: 'pending' as const,
    };

    if (hasValue(approver_id)) {
      return await tx.request_approvers.findFirst({
        where: {
          ...baseWhere,
          id: Number(approver_id),
        },
      });
    }

    if (hasValue(step)) {
      return await tx.request_approvers.findFirst({
        where: {
          ...baseWhere,
          step: Number(step),
        },
      });
    }

    return await tx.request_approvers.findFirst({
      where: baseWhere,
      orderBy: [{ step: 'asc' }, { id: 'asc' }],
    });
  }

  /**
   * Cập nhật trạng thái phê duyệt (Duyệt / Từ chối)
   */
  async updateStatus(dto: UpdateApprovalStatusDto, callerUser?: any) {
    const { request_id, user_id, status, note, approver_id, step } =
      dto || ({} as any);
    if (!request_id || !user_id || !status) {
      throw new BadRequestException(
        'Request ID, User ID, and Status are required',
      );
    }

    const callerId = callerUser?.id ? Number(callerUser.id) : null;
    const targetUserId = Number(user_id);
    const numRequestId = Number(request_id);
    const isAdmin = callerUser?.roles?.includes('ADMIN');
    if (callerId && callerId !== targetUserId && !isAdmin) {
      throw new ForbiddenException(
        'Bạn không có quyền thao tác phê duyệt thay người khác',
      );
    }

    try {
      const txResult = await this.prisma.$transaction(async (tx) => {
        const approver = await this.findActionableApprover(tx, {
          request_id: numRequestId,
          user_id: targetUserId,
          approver_id,
          step,
        });

        if (!approver) {
          throw new NotFoundException('Pending approver not found');
        }

        const request = await tx.requests.findUnique({
          where: { id: numRequestId },
          include: {
            users_requests_requestor_idTousers: true,
            requesttypes: true,
          },
        });

        if (!request) {
          throw new NotFoundException('Request not found');
        }

        const requestStatus = await tx.request_statuses.findUnique({
          where: { request_id: numRequestId },
        });
        if (requestStatus?.isCanceled) {
          throw new BadRequestException(
            'Đề xuất này đã bị hủy, không thể phê duyệt',
          );
        }
        if (requestStatus?.isBlocked) {
          throw new BadRequestException(
            'Đề xuất này đang bị tạm khóa, không thể phê duyệt',
          );
        }

        const dbWorkflow = await tx.approval_workflows.findFirst({
          where: { request_type_id: request.requestType_id, is_active: true },
        });
        const approvalType = dbWorkflow?.approval_type || 'sequential';

        if (
          approvalType === 'sequential' &&
          (approver.step || 1) > 1 &&
          status === 'approved'
        ) {
          const priorUnapproved = await tx.request_approvers.findFirst({
            where: {
              request_id: numRequestId,
              step: { lt: approver.step || 1 },
              status: { not: 'approved' },
            },
          });

          if (priorUnapproved) {
            throw new BadRequestException(
              `Chưa thể phê duyệt: Cấp duyệt trước đó (Cấp ${priorUnapproved.step}) chưa hoàn thành phê duyệt.`,
            );
          }
        }

        const updatedApprover = await tx.request_approvers.update({
          where: { id: approver.id },
          data: {
            status: status as any,
            ...(note ? { note } : {}),
            approved_at: new Date(),
          },
        });

        return {
          updatedApprover,
          request,
          approvalType,
        };
      });

      const { updatedApprover, request, approvalType } = txResult;
      const requestor = request.users_requests_requestor_idTousers;
      const requestType = request.requesttypes;

      // Phase 2 Zero-HTTP Direct Internal Sync: đồng bộ trực tiếp sang Chấm công & Báo cơm
      try {
        if (status === 'approved') {
          const approverInfo = await this.prisma.users.findUnique({
            where: { id: targetUserId },
            select: { name: true },
          });
          await this.requestIntegrationService.syncApprovedRequestById(
            numRequestId,
            approverInfo?.name || undefined,
          );
        } else if (status === 'rejected') {
          await this.requestIntegrationService.removeSyncedRequestById(
            numRequestId,
          );
        }
      } catch (syncErr: any) {
        this.logger.error(
          `[Phase 2 Sync] Failed syncing Request #${numRequestId} (status=${status}): ${syncErr?.message || syncErr}`,
        );
      }

      // Background Task: Gửi Email và Thông báo trong nền
      setImmediate(async () => {
        try {
          const approverUser = await this.prisma.users.findUnique({
            where: { id: targetUserId },
          });
          const approverName = approverUser?.name || 'Người phê duyệt';

          const appUrl = (
            process.env.APP_URL || 'http://localhost:3002'
          ).replace(/\/+$/, '');
          const normalizedPath = (requestType?.path || '').startsWith('/')
            ? requestType.path
            : `/${requestType?.path || ''}`;
          const detailEndpoint = `${normalizedPath}?view=detail&requestid=${request.id}`;

          await createNotification({
            user_id: request.requestor_id,
            from_user_id: targetUserId,
            message: `Yêu cầu "${request.requestName}" của bạn đã ${status === 'approved'
                ? 'được phê duyệt'
                : status === 'rejected'
                  ? 'bị từ chối'
                  : status
              } bởi ${approverName}.`,
            endpoint: detailEndpoint,
            is_read: false,
          });

          if (status === 'approved') {
            let nextApprover: any = null;
            if (approvalType === 'sequential') {
              nextApprover = await this.prisma.request_approvers.findFirst({
                where: {
                  request_id: numRequestId,
                  step: (updatedApprover.step || 1) + 1,
                  status: 'pending',
                },
              });
            } else {
              nextApprover = await this.prisma.request_approvers.findFirst({
                where: {
                  request_id: numRequestId,
                  status: 'pending',
                },
              });
            }

            if (nextApprover) {
              await createNotification({
                user_id: nextApprover.user_id,
                from_user_id: targetUserId,
                message: `Có 1 yêu cầu đến lượt phê duyệt của bạn: "${request.requestName}"`,
                endpoint: detailEndpoint,
                is_read: false,
              });
            } else {
              const followers = await this.prisma.request_followers.findMany({
                where: { request_id: numRequestId },
              });

              await Promise.all(
                followers.map((f: any) =>
                  createNotification({
                    user_id: f.user_id,
                    from_user_id: targetUserId,
                    message: `Yêu cầu "${request.requestName}" bạn đang theo dõi đã hoàn tất phê duyệt bởi ${approverName}.`,
                    endpoint: detailEndpoint,
                    is_read: false,
                  }),
                ),
              );

              if (process.env.isSendEmail !== 'false' && requestor?.email) {
                sendEmail({
                  to: requestor.email,
                  subject: `Yêu cầu "${request.requestName}" đã được phê duyệt hoàn tất`,
                  body: `Yêu cầu của bạn đã được phê duyệt bởi ${approverName}. Bạn có thể xem chi tiết tại đây: ${appUrl}${detailEndpoint}`,
                });
              }

              // Bắn webhook đồng bộ sang CMMS App Thiết bị (PJ01) nếu là PR mua thiết bị hoặc phiếu Tạm ứng/Thanh toán liên kết
              if (this.equipmentIntegration) {
                void this.equipmentIntegration
                  .onRequestFullyApproved(numRequestId)
                  .catch(() => {});
              }
            }
          }

          if (status === 'rejected') {
            if (process.env.isSendEmail !== 'false' && requestor?.email) {
              sendEmail({
                to: requestor.email,
                subject: `Yêu cầu "${request.requestName}" đã bị từ chối`,
                body: `Yêu cầu của bạn đã bị từ chối bởi ${approverName}.${note ? ` Lý do: ${note}` : ''
                  }. Bạn có thể xem chi tiết tại đây: ${appUrl}${detailEndpoint}`,
              });
            }
            if (this.equipmentIntegration) {
              void this.equipmentIntegration
                .onRequestRejectedOrCanceled(numRequestId, 'REJECTED', note, approverName)
                .catch(() => {});
            }
          }
        } catch (bgError) {
          this.logger.error(
            'Error executing post-approval background tasks:',
            bgError,
          );
        }
      });

      return { result: updatedApprover };
    } catch (error: any) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        error.message || 'Error updating approver status',
      );
    }
  }

  /**
   * Chuyển tiếp người phê duyệt
   */
  async forward(dto: ForwardApprovalDto, callerUser?: any) {
    const { request_id, user_id, new_user_id, approver_id, step } =
      dto || ({} as any);
    if (!request_id || !user_id || !new_user_id) {
      throw new BadRequestException(
        'Request ID, User ID, and New User ID are required',
      );
    }

    const callerId = callerUser?.id ? Number(callerUser.id) : null;
    const targetUserId = Number(user_id);
    const numRequestId = Number(request_id);
    const numNewUserId = Number(new_user_id);
    const isAdmin = callerUser?.roles?.includes('ADMIN');
    if (callerId && callerId !== targetUserId && !isAdmin) {
      throw new ForbiddenException(
        'Bạn không có quyền chuyển tiếp phê duyệt thay người khác',
      );
    }

    try {
      const txResult = await this.prisma.$transaction(async (tx) => {
        const approver = await this.findActionableApprover(tx, {
          request_id: numRequestId,
          user_id: targetUserId,
          approver_id,
          step,
        });

        if (!approver) {
          throw new NotFoundException('Pending approver not found');
        }

        const request = await tx.requests.findUnique({
          where: { id: numRequestId },
          include: {
            users_requests_requestor_idTousers: true,
            requesttypes: true,
          },
        });

        if (!request) {
          throw new NotFoundException('Request not found');
        }

        const oldApprover = await tx.users.findUnique({
          where: { id: targetUserId },
        });
        const newApprover = await tx.users.findUnique({
          where: { id: numNewUserId },
        });

        if (!newApprover) {
          throw new NotFoundException('New approver user not found');
        }

        const updatedApprover = await tx.request_approvers.update({
          where: { id: approver.id },
          data: {
            user_id: numNewUserId,
          },
        });

        return {
          updatedApprover,
          request,
          oldApprover,
          newApprover,
        };
      });

      const { updatedApprover, request, oldApprover, newApprover } = txResult;
      const requestor = request.users_requests_requestor_idTousers;
      const requestType = request.requesttypes;

      setImmediate(async () => {
        try {
          const normalizedPath = (requestType?.path || '').startsWith('/')
            ? requestType.path
            : `/${requestType?.path || ''}`;
          const detailEndpoint = `${normalizedPath}?view=detail&requestid=${request.id}`;

          const oldName = oldApprover?.name || 'Người phê duyệt cũ';
          const newName = newApprover?.name || 'Người phê duyệt mới';

          await Promise.all([
            createNotification({
              user_id: targetUserId,
              from_user_id: targetUserId,
              message: `Yêu cầu "${request.requestName}" đã được chuyển sang người phê duyệt khác.`,
              endpoint: detailEndpoint,
              is_read: false,
            }),
            createNotification({
              user_id: numNewUserId,
              from_user_id: targetUserId,
              message: `Bạn được chỉ định phê duyệt yêu cầu "${request.requestName}" của ${requestor?.name || 'nhân viên'}.`,
              endpoint: detailEndpoint,
              is_read: false,
            }),
            createNotification({
              user_id: request.requestor_id,
              from_user_id: targetUserId,
              message: `Yêu cầu "${request.requestName}" của bạn đã được chuyển từ ${oldName} sang ${newName} để phê duyệt.`,
              endpoint: detailEndpoint,
              is_read: false,
            }),
          ]);
        } catch (notifyErr) {
          this.logger.error(
            'Error sending change-approver notifications:',
            notifyErr,
          );
        }
      });

      return { result: updatedApprover };
    } catch (error: any) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        error.message || 'Error changing approver user',
      );
    }
  }

  /**
   * Hủy đề xuất (Cancel Request)
   */
  async cancelRequest(body: any, callerUser?: any) {
    const { request_id, user_id } = body || {};
    if (!request_id) {
      throw new BadRequestException('Request ID is required');
    }

    const numRequestId = Number(request_id);
    const callerId = callerUser?.id
      ? Number(callerUser.id)
      : user_id
        ? Number(user_id)
        : null;
    const isAdminOrBgd =
      callerUser?.roles?.includes('ADMIN') ||
      callerUser?.roles?.includes('BGD');

    try {
      const request = await this.prisma.$transaction(async (tx) => {
        const req = await tx.requests.findUnique({
          where: { id: numRequestId },
          include: {
            request_approvers: true,
            requesttypes: true,
            users_requests_requestor_idTousers: {
              select: { id: true, name: true },
            },
          },
        });

        if (!req) {
          throw new NotFoundException('Request not found');
        }

        const isOwner = callerId && req.requestor_id === callerId;
        const isAnyApproved =
          Array.isArray(req.request_approvers) &&
          req.request_approvers.some((a: any) => a.approved_at);

        if (!isAdminOrBgd && (!isOwner || isAnyApproved)) {
          throw new ForbiddenException(
            isAnyApproved
              ? 'Đề xuất đã có cấp phê duyệt, không thể tự hủy'
              : 'Bạn không có quyền hủy đề xuất này',
          );
        }

        const cancelUserId = callerId || (user_id ? Number(user_id) : null);
        await tx.request_statuses.upsert({
          where: { request_id: numRequestId },
          update: {
            isCanceled: true,
            canceled_by: cancelUserId,
            canceled_at: new Date(),
            updated_at: new Date(),
          },
          create: {
            request_id: numRequestId,
            isCanceled: true,
            canceled_by: cancelUserId,
            canceled_at: new Date(),
            updated_at: new Date(),
          },
        });

        await tx.request_approvers.updateMany({
          where: { request_id: numRequestId, status: 'pending' },
          data: { note: 'Đề xuất đã bị hủy' },
        });

        return req;
      });

      // Phase 2 Zero-HTTP Sync: gỡ dữ liệu chấm công/cắt cơm nếu đơn bị hủy
      try {
        await this.requestIntegrationService.removeSyncedRequestById(
          numRequestId,
        );
      } catch (syncErr: any) {
        this.logger.error(
          `[Phase 2 Sync] Failed removing synced data on cancel Request #${numRequestId}: ${syncErr?.message || syncErr}`,
        );
      }

      if (this.equipmentIntegration) {
        void this.equipmentIntegration
          .onRequestRejectedOrCanceled(numRequestId, 'CANCELED', 'Đề xuất đã bị hủy')
          .catch(() => {});
      }

      setImmediate(async () => {
        try {
          const pendingApproverIds = (request.request_approvers || [])
            .filter(
              (a: any) => a.status === 'pending' && a.user_id !== callerId,
            )
            .map((a: any) => a.user_id);

          const normalizedPath = (
            request.requesttypes?.path || ''
          ).startsWith('/')
            ? request.requesttypes.path
            : `/${request.requesttypes?.path || ''}`;

          for (const approverId of pendingApproverIds) {
            createNotification({
              user_id: approverId,
              from_user_id: callerId,
              message: `Đề xuất "${request.requestName}" đã được người tạo hủy bỏ.`,
              endpoint: `${normalizedPath}?view=detail&requestid=${request.id}`,
              is_read: false,
            }).catch((err: any) =>
              moduleLogger.warn('[Cancel Notification Error]:', err.message),
            );
          }
        } catch (notifyErr) {
          this.logger.error(
            '[Cancel Notification Background Error]:',
            notifyErr,
          );
        }
      });

      return { result: 'Request canceled successfully' };
    } catch (error: any) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        error.message || 'Error canceling request',
      );
    }
  }

  /**
   * Tạm khóa đề xuất (Block Request)
   */
  async blockRequest(body: any, callerUser?: any) {
    const { request_id, user_id } = body || {};
    if (!request_id) {
      throw new BadRequestException('Request ID is required');
    }

    const numRequestId = Number(request_id);
    const callerId = callerUser?.id
      ? Number(callerUser.id)
      : user_id
        ? Number(user_id)
        : null;
    const canBlock =
      callerUser?.roles?.includes('ADMIN') ||
      callerUser?.roles?.includes('BGD') ||
      callerUser?.roles?.includes('LEADER');

    if (!canBlock && !callerUser?.permissions?.includes('request:block')) {
      throw new ForbiddenException('Bạn không có quyền khóa đề xuất');
    }

    try {
      const blockUserId = callerId || (user_id ? Number(user_id) : null);
      await this.prisma.request_statuses.upsert({
        where: { request_id: numRequestId },
        update: {
          isBlocked: true,
          blocked_by: blockUserId,
          blocked_at: new Date(),
          updated_at: new Date(),
        },
        create: {
          request_id: numRequestId,
          isBlocked: true,
          blocked_by: blockUserId,
          blocked_at: new Date(),
          updated_at: new Date(),
        },
      });

      // Phase 2 Zero-HTTP Sync: gỡ dữ liệu chấm công/cắt cơm nếu đơn bị khóa
      try {
        await this.requestIntegrationService.removeSyncedRequestById(
          numRequestId,
        );
      } catch (syncErr: any) {
        this.logger.error(
          `[Phase 2 Sync] Failed removing synced data on block Request #${numRequestId}: ${syncErr?.message || syncErr}`,
        );
      }

      return { result: 'Request blocked successfully' };
    } catch (error: any) {
      throw new InternalServerErrorException(
        error.message || 'Error blocking request',
      );
    }
  }
}
