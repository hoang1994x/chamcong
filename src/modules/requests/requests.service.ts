import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import {
  PrismaService,
  prismaClient,
} from '../../database/prisma/prisma.service';
import { createNotification } from '../notifications/notifications.service';
import { REQUEST_TYPE_CODES } from '../../constants/requestTypes.constants';
import {
  executeRequestDetailStrategy,
  attachRequestSpecificRegistration,
} from './strategies';
import { isDepartmentTeamLeader } from '../../service/approvalWorkflow.service';
import { WORKFLOW_ROLE_IDENTIFIERS } from '../../constants/organization.constants';
import { RequestIntegrationService } from '../../request/services/request-integration.service';

const isBgdDepartment = (deptName?: string | null): boolean => {
  if (!deptName) return false;
  const normalized = String(deptName).trim();
  return (
    normalized === 'BGĐ' ||
    normalized === 'BGD' ||
    normalized.toLowerCase().includes('giám đốc')
  );
};

const INNOVATION_REQUEST_TYPE_ID = String(REQUEST_TYPE_CODES.INNOVATION);
const LEAVE_REQUEST_TYPE_ID = String(REQUEST_TYPE_CODES.LEAVE);
const SPECIAL_LEAVE_REASONS = new Set([
  'Nghỉ sinh con',
  'Nghỉ chế độ đám cưới',
  'Nghỉ chế độ đám tang',
  'Nghỉ chế độ vợ đẻ',
  'Nghỉ dưỡng sức',
  'Nghỉ thai sản',
]);
const SPECIAL_LEAVE_FOLLOWER_EMPLOYEE_CODES =
  WORKFLOW_ROLE_IDENTIFIERS.SPECIAL_LEAVE_FOLLOWERS?.employeeCodes || [
    '0443',
    '0958',
  ];

const normalizeText = (value: any): string => {
  if (value === undefined || value === null) return '';
  return String(value).trim();
};

const normalizeOptionalText = (value: any): string | null => {
  const normalized = normalizeText(value);
  return normalized || null;
};

const normalizeObjectPayload = (value: any): any => {
  if (!value) return {};
  if (typeof value === 'string') {
    try {
      const parsedValue = JSON.parse(value);
      return parsedValue && typeof parsedValue === 'object' ? parsedValue : {};
    } catch {
      return {};
    }
  }
  return typeof value === 'object' ? value : {};
};

const normalizeProcessingStatus = (value: any): string | null => {
  if (!value) return null;
  const normalized = String(value).trim().toLowerCase();
  const statusMap: Record<string, string> = {
    received: 'received',
    accepted: 'received',
    da_chap_nhan: 'received',
    completed: 'completed',
    complete: 'completed',
    done: 'completed',
    da_hoan_thanh: 'completed',
  };
  return statusMap[normalized] || null;
};

export const computeVirtualRequestStatus = (
  requestStatus?: any,
  approvers?: any[],
): string => {
  if (requestStatus) {
    if (requestStatus.isCanceled) return 'canceled';
    if (requestStatus.isBlocked) return 'blocked';
  }

  if (!approvers || approvers.length === 0) {
    return 'pending';
  }

  const allApproved = approvers.every(
    (approver: any) => approver.status === 'approved',
  );
  const anyRejected = approvers.some(
    (approver: any) => approver.status === 'rejected',
  );

  if (allApproved) return 'approved';
  if (anyRejected) return 'rejected';
  return 'pending';
};

const getProcessingStatus = (request: any): string => {
  if (request?.isCompleted) return 'completed';
  if (request?.isReceived) return 'received';
  return 'pending';
};

export const formatPrismaRequest = (raw: any): any => {
  if (!raw) return raw;

  const {
    users_requests_requestor_idTousers,
    users_requests_completedByTousers,
    users_requests_receivedByTousers,
    requesttypes,
    request_approvers,
    request_statuses,
    request_followers,
    request_attachments,
    payment_request,
    advance_money_requests,
    union_payment_request,
    ...rest
  } = raw;

  const formattedApprovers = Array.isArray(request_approvers)
    ? request_approvers.map((a: any) => {
      const { users, ...apprRest } = a;
      return {
        ...apprRest,
        ...(users !== undefined ? { approver: users } : {}),
      };
    })
    : undefined;

  let formattedStatus: any = undefined;
  if (request_statuses !== undefined) {
    if (request_statuses) {
      const {
        users_request_statuses_canceled_byTousers,
        users_request_statuses_blocked_byTousers,
        ...statusRest
      } = request_statuses;
      formattedStatus = {
        ...statusRest,
        ...(users_request_statuses_canceled_byTousers !== undefined
          ? { canceledByUser: users_request_statuses_canceled_byTousers }
          : {}),
        ...(users_request_statuses_blocked_byTousers !== undefined
          ? { blockedByUser: users_request_statuses_blocked_byTousers }
          : {}),
      };
    } else {
      formattedStatus = null;
    }
  }

  const formattedFollowers = Array.isArray(request_followers)
    ? request_followers.map((f: any) => {
      const { users, ...follRest } = f;
      return {
        ...follRest,
        ...(users !== undefined ? { follower: users } : {}),
      };
    })
    : undefined;

  const formattedAttachments = Array.isArray(request_attachments)
    ? request_attachments.map((att: any) => ({
      id: att.id,
      file_group: att.file_group,
      file_name: att.file_name,
      file_path: `/uploads/requests/${att.file_name}`,
    }))
    : undefined;

  let formattedRequestType: any = undefined;
  if (requesttypes !== undefined) {
    if (requesttypes) {
      const { teams, ...rtRest } = requesttypes;
      formattedRequestType = {
        ...rtRest,
        ...(teams !== undefined ? { department: teams } : {}),
      };
    } else {
      formattedRequestType = null;
    }
  }

  const status = computeVirtualRequestStatus(
    formattedStatus,
    formattedApprovers,
  );
  const processingStatus = getProcessingStatus(rest);

  const result: any = {
    ...rest,
    status,
    processingStatus,
  };

  if (rest.form_data) {
    result.formData = rest.form_data;
  }

  if (users_requests_requestor_idTousers !== undefined) {
    result.requestor = users_requests_requestor_idTousers;
  }
  if (formattedRequestType !== undefined) {
    result.requestType = formattedRequestType;
  }
  if (formattedApprovers !== undefined) {
    result.approvers = formattedApprovers;
  }
  if (formattedStatus !== undefined) {
    result.requestStatus = formattedStatus;
  }
  if (formattedFollowers !== undefined) {
    result.followers = formattedFollowers;
  }
  if (formattedAttachments !== undefined) {
    result.attachments = formattedAttachments;
  }
  if (users_requests_completedByTousers !== undefined) {
    result.completer = users_requests_completedByTousers;
  }
  if (users_requests_receivedByTousers !== undefined) {
    result.receiver = users_requests_receivedByTousers;
  }
  if (payment_request !== undefined) {
    result.paymentRequest = Array.isArray(payment_request)
      ? payment_request[0] || null
      : payment_request;
  }
  if (advance_money_requests !== undefined) {
    result.advanceMoneyRequest = Array.isArray(advance_money_requests)
      ? advance_money_requests[0] || null
      : advance_money_requests;
  }
  if (union_payment_request !== undefined) {
    result.unionPaymentRequest = Array.isArray(union_payment_request)
      ? union_payment_request[0] || null
      : union_payment_request;
  }

  return result;
};

const normalizeApprovers = (approvers: any): any[] => {
  if (!Array.isArray(approvers)) return [];

  const approverMap = new Map<string, any>();
  for (const approver of approvers) {
    if (approver?.user_id) {
      approverMap.set(String(approver.user_id), approver);
    }
  }

  return Array.from(approverMap.values())
    .sort((a, b) => Number(a.step || 0) - Number(b.step || 0))
    .map((approver, index) => ({
      ...approver,
      step: index + 1,
    }));
};

const normalizeFollowers = (followers: any): any[] => {
  if (!Array.isArray(followers)) return [];

  const followerMap = new Map<string, any>();
  for (const follower of followers) {
    const userId = follower?.user_id ?? follower?.id;
    if (userId) {
      followerMap.set(String(userId), {
        ...follower,
        user_id: userId,
      });
    }
  }

  return Array.from(followerMap.values());
};

const shouldAddSpecialLeaveFollowers = (
  requestTypeId: any,
  leaveRegistration: any,
): boolean => {
  const normalizedLeaveRegistration = normalizeObjectPayload(leaveRegistration);
  return (
    String(requestTypeId || '') === LEAVE_REQUEST_TYPE_ID &&
    SPECIAL_LEAVE_REASONS.has(normalizeText(normalizedLeaveRegistration.reason))
  );
};

const getSpecialLeaveFollowers = async () => {
  const users = await prismaClient.users.findMany({
    where: {
      employee_code: { in: SPECIAL_LEAVE_FOLLOWER_EMPLOYEE_CODES },
      deleted_at: null,
    },
    select: { id: true },
  });
  return users.map((user: any) => ({ user_id: user.id }));
};

const buildRequestFollowers = async ({
  followers,
  requestTypeId,
  leaveRegistration,
}: any) => {
  const normalizedFollowers = normalizeFollowers(followers);
  if (!shouldAddSpecialLeaveFollowers(requestTypeId, leaveRegistration)) {
    return normalizedFollowers;
  }
  const specialLeaveFollowers = await getSpecialLeaveFollowers();
  return normalizeFollowers([...normalizedFollowers, ...specialLeaveFollowers]);
};

const buildInnovationProposalData = (
  detail: any,
  data: any,
  requestData: any,
) => {
  const readValue = (...fieldNames: string[]) => {
    for (const fieldName of fieldNames) {
      const value =
        detail[fieldName] ?? data[fieldName] ?? requestData[fieldName];
      if (value !== undefined && value !== null) {
        return value;
      }
    }
    return null;
  };

  const proposalData = {
    innovation_name: normalizeText(
      readValue('innovation_name', 'innovationName'),
    ),
    description: normalizeOptionalText(
      readValue(
        'description',
        'innovation_description',
        'innovationDescription',
      ),
    ),
    implementer: normalizeOptionalText(readValue('implementer')),
    expected_benefit: normalizeText(
      readValue('expected_benefit', 'expectedBenefit'),
    ),
    expected_cost: normalizeText(readValue('expected_cost', 'expectedCost')),
    implementation_time: normalizeText(
      readValue('implementation_time', 'implementationTime'),
    ),
  };

  const errors: string[] = [];

  if (!proposalData.innovation_name) {
    errors.push('Tên sáng kiến là bắt buộc.');
  }
  if (proposalData.innovation_name.length > 255) {
    errors.push('Tên sáng kiến không được vượt quá 255 ký tự.');
  }
  if (proposalData.implementer && proposalData.implementer.length > 255) {
    errors.push('Người thực hiện không được vượt quá 255 ký tự.');
  }
  if (!proposalData.expected_benefit) {
    errors.push('Lợi ích dự kiến là bắt buộc.');
  }
  if (!proposalData.expected_cost) {
    errors.push('Chi phí dự kiến là bắt buộc.');
  }
  if (proposalData.expected_cost.length > 255) {
    errors.push('Chi phí dự kiến không được vượt quá 255 ký tự.');
  }
  if (!proposalData.implementation_time) {
    errors.push('Thời gian thực hiện là bắt buộc.');
  }
  if (proposalData.implementation_time.length > 255) {
    errors.push('Thời gian thực hiện không được vượt quá 255 ký tự.');
  }

  return { proposalData, errors };
};

@Injectable()
export class RequestsService {
  private readonly logger = new Logger(RequestsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly requestIntegrationService: RequestIntegrationService,
  ) {}

  private async resolveAuthUser(authUser: any) {
    const employeeCode = authUser?.employee_code || authUser?.username;
    if (employeeCode) {
      const user = await this.prisma.users.findFirst({
        where: { employee_code: String(employeeCode), deleted_at: null },
        select: {
          id: true,
          name: true,
          avatar: true,
          position: true,
          department: true,
        },
      });
      if (user) return user;
    }
    if (authUser?.id && !Number.isNaN(Number(authUser.id))) {
      return await this.prisma.users.findFirst({
        where: { id: Number(authUser.id), deleted_at: null },
        select: {
          id: true,
          name: true,
          avatar: true,
          position: true,
          department: true,
        },
      });
    }
    return null;
  }

  /**
   * Lấy danh sách tất cả đề xuất có phân quyền và phân trang
   */
  async getAllRequests(query: any, authUser: any) {
    const requestType_id = parseInt(query?.requesttypeid);
    const processingStatus = normalizeProcessingStatus(
      query?.processingStatus ||
      query?.workflowStatus ||
      query?.completionStatus,
    );

    const include: any = {
      users_requests_requestor_idTousers: {
        select: {
          id: true,
          name: true,
          avatar: true,
          position: true,
          department: true,
        },
      },
      requesttypes: {
        select: {
          id: true,
          name: true,
          despartmentName: true,
          teams: {
            select: { name: true },
          },
        },
      },
      request_approvers: {
        select: {
          id: true,
          user_id: true,
          status: true,
          step: true,
          deadline: true,
          approved_at: true,
          note: true,
          users: {
            select: { name: true, avatar: true },
          },
        },
      },
      request_statuses: true,
      users_requests_completedByTousers: {
        select: {
          id: true,
          name: true,
          avatar: true,
          position: true,
          department: true,
        },
      },
      users_requests_receivedByTousers: {
        select: {
          id: true,
          name: true,
          avatar: true,
          position: true,
          department: true,
        },
      },
    };

    const numericRequestTypeId = Number(requestType_id);
    const whereClause: any = !isNaN(numericRequestTypeId)
      ? { requestType_id: numericRequestTypeId }
      : {};

    if (numericRequestTypeId === REQUEST_TYPE_CODES.PAYMENT) {
      include.payment_request = true;
    }
    if (numericRequestTypeId === REQUEST_TYPE_CODES.ADVANCE_MONEY) {
      include.advance_money_requests = true;
    }
    if (numericRequestTypeId === REQUEST_TYPE_CODES.UNION_PAYMENT) {
      include.union_payment_request = true;
    }

    try {
      const user = await this.resolveAuthUser(authUser);
      if (!user) {
        throw new NotFoundException('User not found');
      }

      const isBgd =
        isBgdDepartment(user.department) ||
        authUser?.roles?.includes('ADMIN') ||
        authUser?.roles?.includes('BGD');
      const isLeader =
        !isBgd &&
        ((await isDepartmentTeamLeader(user.id)) ||
          user.position === 'TP' ||
          authUser?.roles?.includes('LEADER'));

      if (isNaN(numericRequestTypeId)) {
        const approvedItems = await this.prisma.request_approvers.findMany({
          where: { user_id: user.id },
          select: { request_id: true },
        });
        const approvedIds = approvedItems.map((a: any) => a.request_id);
        whereClause.OR = [
          { requestor_id: user.id },
          ...(approvedIds.length > 0 ? [{ id: { in: approvedIds } }] : []),
        ];
      } else if (!isBgd) {
        const [approvedItems, followedItems] = await Promise.all([
          this.prisma.request_approvers.findMany({
            where: { user_id: user.id },
            select: { request_id: true },
          }),
          this.prisma.request_followers.findMany({
            where: { user_id: user.id },
            select: { request_id: true },
          }),
        ]);

        const involvedIds = new Set([
          ...approvedItems.map((a: any) => a.request_id),
          ...followedItems.map((f: any) => f.request_id),
        ]);

        const accessConditions: any[] = [
          { requestor_id: user.id },
          ...(involvedIds.size > 0
            ? [{ id: { in: Array.from(involvedIds) } }]
            : []),
        ];

        if (isLeader && user.department) {
          const [deptUsers, deptTypes] = await Promise.all([
            this.prisma.users.findMany({
              where: { department: user.department, deleted_at: null },
              select: { id: true },
            }),
            this.prisma.requesttypes.findMany({
              where: { despartmentName: user.department },
              select: { id: true },
            }),
          ]);

          const deptUserIds = deptUsers.map((u: any) => u.id);
          const deptTypeIds = deptTypes.map((rt: any) => rt.id);

          if (deptUserIds.length > 0) {
            accessConditions.push({ requestor_id: { in: deptUserIds } });
          }
          if (deptTypeIds.length > 0) {
            accessConditions.push({ requestType_id: { in: deptTypeIds } });
          }
        }

        whereClause.OR = accessConditions;
      }

      if (processingStatus === 'completed') {
        whereClause.isCompleted = true;
      } else if (processingStatus === 'received') {
        whereClause.isReceived = true;
        whereClause.isCompleted = false;
      } else if (processingStatus === 'pending') {
        whereClause.isCompleted = false;
        whereClause.isReceived = false;
      }

      const page = parseInt(query?.page) > 0 ? parseInt(query.page) : 1;
      const pageSize =
        parseInt(query?.pageSize) > 0 ? parseInt(query.pageSize) : 50;
      const offset = (page - 1) * pageSize;

      const [total, rawRequests] = await Promise.all([
        this.prisma.requests.count({ where: whereClause }),
        this.prisma.requests.findMany({
          where: whereClause,
          include,
          orderBy: { createAt: 'desc' },
          take: pageSize,
          skip: offset,
        }),
      ]);

      const pagedRequests = rawRequests.map(formatPrismaRequest);
      const totalPages = Math.ceil(total / pageSize);

      return {
        result: pagedRequests,
        pagination: {
          total,
          page,
          pageSize,
          totalPages,
        },
      };
    } catch (error: any) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        error.message || 'Error fetching requests',
      );
    }
  }

  /**
   * Lấy chi tiết đề xuất theo ID
   */
  async getRequestById(id: number | string, authUser?: any) {
    try {
      const numId = Number(id);
      if (Number.isNaN(numId)) {
        throw new BadRequestException('Invalid request ID');
      }

      const user = await this.resolveAuthUser(authUser);
      if (!user) {
        throw new NotFoundException('User not found');
      }

      const rawRequest = await this.prisma.requests.findUnique({
        where: { id: numId },
        include: {
          users_requests_requestor_idTousers: {
            select: {
              id: true,
              name: true,
              avatar: true,
              position: true,
              department: true,
            },
          },
          requesttypes: {
            select: {
              id: true,
              name: true,
              despartmentName: true,
              teams: {
                select: { name: true },
              },
            },
          },
          request_approvers: {
            include: {
              users: {
                select: { name: true, avatar: true },
              },
            },
          },
          request_statuses: {
            include: {
              users_request_statuses_canceled_byTousers: {
                select: { id: true, name: true, avatar: true },
              },
            },
          },
          request_followers: {
            include: {
              users: {
                select: { id: true, name: true, avatar: true },
              },
            },
          },
          request_attachments: true,
          users_requests_completedByTousers: {
            select: {
              id: true,
              name: true,
              avatar: true,
              position: true,
              department: true,
            },
          },
          users_requests_receivedByTousers: {
            select: {
              id: true,
              name: true,
              avatar: true,
              position: true,
              department: true,
            },
          },
        },
      });

      if (!rawRequest) {
        throw new NotFoundException('Request not found');
      }

      const request = formatPrismaRequest(rawRequest);

      const requestor = request.requestor;
      const approvers =
        request.approvers?.map((approver: any) => approver.user_id) || [];
      const followers =
        request.followers?.map((follower: any) => follower.user_id) || [];

      const isBgd =
        isBgdDepartment(user.department) ||
        authUser?.roles?.includes('ADMIN') ||
        authUser?.roles?.includes('BGD');
      if (!isBgd) {
        const isLeader =
          (await isDepartmentTeamLeader(user.id)) ||
          user.position === 'TP' ||
          authUser?.roles?.includes('LEADER');
        const hasAccess = isLeader
          ? requestor?.department === user.department ||
          approvers.includes(user.id) ||
          followers.includes(user.id) ||
          request.requestType?.despartmentName === user.department
          : requestor?.id === user.id ||
          approvers.includes(user.id) ||
          followers.includes(user.id) ||
          request.requestType?.despartmentName === user.department;

        if (!hasAccess) {
          throw new ForbiddenException('Access denied');
        }
      }

      await attachRequestSpecificRegistration(
        request,
        numId,
        request.requestType_id,
      );

      if (request.form_data) {
        request.formData = request.form_data;
      }

      request.processingStatus = getProcessingStatus(request);
      return { result: request };
    } catch (error: any) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        error.message || 'Error fetching request',
      );
    }
  }

  /**
   * Tạo mới đề xuất
   */
  async createRequest(data: any, uploadedFiles?: Express.Multer.File[]) {
    try {
      const {
        leave_registration,
        task_registration: _task_registration,
        overtime_registration: _overtime_registration,
        payment_request: _payment_request,
        advance_request: _advance_request,
        supply_stationery: _supply_stationery,
        approvers,
        followers,
        express_delivery_request: _express_delivery_request,
        recruitment_request: _recruitment_request,
        meeting_room_request: _meeting_room_request,
        office_equipment_repair: _office_equipment_repair,
        office_document_request: _office_document_request,
        office_equipment_request: _office_equipment_request,
        training_request: _training_request,
        vehicle_request: _vehicle_request,
        business_payment_request: _business_payment_request,
        promotion_request: _promotion_request,
        promotionRequest: _promotionRequest,
        transfer_request: _transfer_request,
        transferRequest: _transferRequest,
        resignation_request: _resignation_request,
        resignationRequest: _resignationRequest,
        files,
        business_advance_money_request: _business_advance_money_request,
        innovation_proposal,
        innovationProposal,
        requestTypeId: incomingRequestTypeId,
        request_type_id: incomingRequestTypeSnakeId,
        ...requestData
      } = data || {};

      if (!requestData.requestType_id && incomingRequestTypeId) {
        requestData.requestType_id = incomingRequestTypeId;
      }
      if (!requestData.requestType_id && incomingRequestTypeSnakeId) {
        requestData.requestType_id = incomingRequestTypeSnakeId;
      }

      const normalizedRequestTypeId = String(requestData.requestType_id || '');
      const numericRequestTypeId = Number(requestData.requestType_id);
      let innovationProposalData: any = null;

      if (normalizedRequestTypeId === INNOVATION_REQUEST_TYPE_ID) {
        const detailBySnakeCase = normalizeObjectPayload(innovation_proposal);
        const detailByCamelCase = normalizeObjectPayload(innovationProposal);
        const innovationDetail =
          Object.keys(detailBySnakeCase).length > 0
            ? detailBySnakeCase
            : detailByCamelCase;
        const validation = buildInnovationProposalData(
          innovationDetail,
          data,
          requestData,
        );

        if (validation.errors.length > 0) {
          throw new BadRequestException({
            error: 'Dữ liệu sáng kiến không hợp lệ.',
            details: validation.errors,
          });
        }

        innovationProposalData = validation.proposalData;
        if (!requestData.requestName) {
          requestData.requestName = innovationProposalData.innovation_name;
        }
      }

      const requestType = await this.prisma.requesttypes.findUnique({
        where: { id: numericRequestTypeId },
      });
      if (!requestType) {
        throw new NotFoundException('Không tìm thấy loại yêu cầu.');
      }

      const normalizedFollowers = await buildRequestFollowers({
        followers,
        requestTypeId: normalizedRequestTypeId,
        leaveRegistration: leave_registration,
      });

      const txResult = await this.prisma.$transaction(async (tx) => {
        const now = new Date();
        const request = await tx.requests.create({
          data: {
            requestName: String(requestData.requestName || ''),
            requestType_id: numericRequestTypeId,
            requestor_id: Number(requestData.requestor_id),
            description: requestData.description || null,
            createAt: requestData.createAt
              ? new Date(requestData.createAt)
              : now,
            updateAt: requestData.updateAt
              ? new Date(requestData.updateAt)
              : now,
            isCompleted: Boolean(requestData.isCompleted),
            completedBy: requestData.completedBy
              ? Number(requestData.completedBy)
              : null,
            completed_at: requestData.completed_at
              ? new Date(requestData.completed_at)
              : null,
            isReceived: Boolean(requestData.isReceived),
            receivedBy: requestData.receivedBy
              ? Number(requestData.receivedBy)
              : null,
            received_at: requestData.received_at
              ? new Date(requestData.received_at)
              : null,
            form_data: requestData.form_data || undefined,
          },
        });

        await tx.request_statuses.create({
          data: { request_id: request.id },
        });

        if (
          uploadedFiles &&
          uploadedFiles.length > 0 &&
          files &&
          Object.keys(files).length > 0
        ) {
          const attachmentRecords: any[] = [];
          uploadedFiles.forEach((file) => {
            const fieldnameMatch = file.fieldname.match(/files\[([^\]]+)\]/);
            const fileGroup = fieldnameMatch ? fieldnameMatch[1] : 'other';
            attachmentRecords.push({
              request_id: request.id,
              file_group: fileGroup,
              file_name: file.filename,
              created_at: now,
              updated_at: now,
            });
          });

          if (attachmentRecords.length > 0) {
            await tx.request_attachments.createMany({
              data: attachmentRecords,
            });
          }
        }

        const dbWorkflow = await tx.approval_workflows.findFirst({
          where: {
            request_type_id: numericRequestTypeId,
            is_active: true,
          },
        });

        const deadlineHours =
          dbWorkflow?.deadline_hours ||
          requestType.approval_deadline_hours ||
          24;
        const approvalType = dbWorkflow?.approval_type || 'sequential';

        let approverRecords: any[] = [];
        const normalizedApprovers = normalizeApprovers(approvers);
        if (normalizedApprovers.length > 0) {
          approverRecords = normalizedApprovers.map((approver) => {
            const stepMultiplier =
              approvalType === 'parallel' ? 1 : Number(approver.step) || 1;
            return {
              request_id: request.id,
              user_id: Number(approver.user_id),
              step: Number(approver.step),
              deadline: new Date(
                Date.now() + deadlineHours * 60 * 60 * 1000 * stepMultiplier,
              ),
              status: 'pending' as const,
            };
          });
          await tx.request_approvers.createMany({ data: approverRecords });
        }

        if (normalizedFollowers.length > 0) {
          const followerRecords = normalizedFollowers.map((follower) => ({
            request_id: request.id,
            user_id: Number(follower.user_id),
            added_at: new Date(),
          }));
          await tx.request_followers.createMany({ data: followerRecords });
        }

        await executeRequestDetailStrategy({
          numericRequestTypeId,
          request,
          requestData,
          data,
          approvers,
          innovationProposalData,
          transaction: tx,
        });

        return { request, approverRecords, approvalType };
      });

      const { request, approverRecords, approvalType } = txResult;

      setImmediate(async () => {
        try {
          const endpointPath = (requestType?.path || '').startsWith('/')
            ? requestType.path
            : `/${requestType?.path || ''}`;

          const approversToNotify =
            approvalType === 'parallel'
              ? approverRecords || []
              : (approverRecords || []).filter((a) => String(a.step) === '1');

          const notifyPromises = approversToNotify.map((appr) =>
            createNotification({
              user_id: appr.user_id,
              from_user_id: requestData.requestor_id,
              message: `Bạn có một yêu cầu mới cần phê duyệt: "${requestData.requestName}"`,
              endpoint: `${endpointPath}?view=detail&requestid=${request.id}`,
              is_read: false,
            }),
          );

          if (normalizedFollowers && normalizedFollowers.length > 0) {
            for (const follower of normalizedFollowers) {
              if (follower.user_id) {
                notifyPromises.push(
                  createNotification({
                    user_id: follower.user_id,
                    from_user_id: requestData.requestor_id,
                    message: `Bạn được liệt kê là người theo dõi cho yêu cầu: "${requestData.requestName}"`,
                    endpoint: `${endpointPath}?view=detail&requestid=${request.id}`,
                    is_read: false,
                  }),
                );
              }
            }
          }

          notifyPromises.push(
            createNotification({
              user_id: requestData.requestor_id,
              from_user_id: requestData.requestor_id,
              message: `Yêu cầu "${requestData.requestName}" đã được tạo thành công.`,
              endpoint: `${endpointPath}?view=detail&requestid=${request.id}`,
              is_read: false,
            }),
          );

          await Promise.all(notifyPromises);
        } catch (notifyErr) {
          this.logger.error(
            'Error sending post-create notifications:',
            notifyErr,
          );
        }
      });

      const rawNewRequest = await this.prisma.requests.findUnique({
        where: { id: request.id },
        include: {
          request_approvers: {
            include: {
              users: {
                select: { name: true, avatar: true },
              },
            },
          },
          users_requests_requestor_idTousers: {
            select: {
              id: true,
              name: true,
              avatar: true,
              position: true,
              department: true,
            },
          },
          request_followers: {
            include: {
              users: {
                select: { name: true, avatar: true },
              },
            },
          },
        },
      });

      const newRequest = formatPrismaRequest(rawNewRequest);

      if (
        numericRequestTypeId === REQUEST_TYPE_CODES.INNOVATION &&
        newRequest
      ) {
        const createdInnovationProposal =
          await this.prisma.innovation_proposals.findFirst({
            where: { request_id: request.id },
          });
        newRequest.innovationProposal = createdInnovationProposal;
      }

      return { result: newRequest, request_id: request.id };
    } catch (error: any) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      this.logger.error('Error creating request:', error);
      throw new InternalServerErrorException(
        error.message || 'Error creating request',
      );
    }
  }

  /**
   * Đánh dấu đã tiếp nhận đề xuất
   */
  async markReceived(body: any, _authUser?: any) {
    const { requestId, receivedBy } = body || {};
    const numId = Number(requestId);
    const existing = await this.prisma.requests.findUnique({
      where: { id: numId },
    });
    if (!existing) {
      throw new NotFoundException('Request not found');
    }
    const updated = await this.prisma.requests.update({
      where: { id: numId },
      data: {
        isReceived: true,
        receivedBy: receivedBy ? Number(receivedBy) : null,
        received_at: new Date(),
      },
    });
    const formatted = formatPrismaRequest(updated);
    return { result: formatted };
  }

  /**
   * Đánh dấu hoàn thành đề xuất
   */
  async markCompleted(body: any, _authUser?: any) {
    const { requestId, completedBy } = body || {};
    const numId = Number(requestId);
    const existing = await this.prisma.requests.findUnique({
      where: { id: numId },
    });
    if (!existing) {
      throw new NotFoundException('Request not found');
    }
    const now = new Date();
    const numCompletedBy = completedBy ? Number(completedBy) : null;
    const updated = await this.prisma.requests.update({
      where: { id: numId },
      data: {
        isCompleted: true,
        completedBy: numCompletedBy,
        completed_at: now,
        ...(!existing.isReceived
          ? {
            isReceived: true,
            receivedBy: numCompletedBy,
            received_at: now,
          }
          : {}),
      },
    });
    const formatted = formatPrismaRequest(updated);
    return { result: formatted };
  }

  /**
   * Xóa đề xuất
   */
  async deleteRequest(id: number | string, authUser?: any) {
    const canDelete =
      authUser?.permissions?.includes('request:delete') ||
      authUser?.roles?.includes('ADMIN') ||
      authUser?.roles?.includes('BGD');

    if (!canDelete) {
      throw new ForbiddenException(
        'Bạn không có quyền xóa đề xuất khỏi hệ thống',
      );
    }

    const numId = Number(id);
    const request = await this.prisma.requests.findUnique({
      where: { id: numId },
    });
    if (!request) {
      throw new NotFoundException('Request not found');
    }
    await this.prisma.requests.delete({
      where: { id: numId },
    });

    // Phase 2 Zero-HTTP Sync: gỡ dữ liệu chấm công/cắt cơm nếu đơn bị xóa
    try {
      await this.requestIntegrationService.removeSyncedRequestById(numId);
    } catch (syncErr: any) {
      this.logger.error(
        `[Phase 2 Sync] Failed removing synced data on delete Request #${numId}: ${syncErr?.message || syncErr}`,
      );
    }

    return { message: 'Request deleted successfully' };
  }

  // --- Quản lý Loại đề nghị (RequestTypes) ---
  async getAllRequestTypes() {
    const requestTypes = await this.prisma.requesttypes.findMany({
      orderBy: [{ sort: 'asc' }, { id: 'asc' }],
    });
    return { result: requestTypes || [] };
  }

  async getRequestTypeById(id: string | number) {
    if (!id) {
      throw new BadRequestException('No ID provided');
    }
    const requestType = await this.prisma.requesttypes.findUnique({
      where: { id: Number(id) },
    });
    if (!requestType) {
      throw new NotFoundException('RequestType not found');
    }
    return { result: requestType };
  }

  async createRequestType(body: any) {
    const {
      name,
      despartmentName,
      path: routePath,
      description,
      form_schema,
      sort,
      approval_type,
      approval_deadline_hours,
      workflow_steps,
    } = body || {};

    if (!name || !despartmentName) {
      throw new BadRequestException(
        'Tên loại đề nghị và Phòng ban phụ trách là bắt buộc',
      );
    }

    const normalizedPath =
      routePath && routePath.trim()
        ? routePath.trim().startsWith('/')
          ? routePath.trim()
          : `/${routePath.trim()}`
        : `/${name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/đ/g, 'd')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')}`;

    let dept = await this.prisma.teams.findUnique({
      where: { name: despartmentName.trim() },
    });
    if (!dept) {
      dept = await this.prisma.teams.create({
        data: {
          name: despartmentName.trim(),
          description: `Phòng ban ${despartmentName.trim()}`,
          created_at: new Date(),
        },
      });
    }

    const newRequestType = await this.prisma.requesttypes.create({
      data: {
        name: name.trim(),
        despartmentName: dept.name,
        path: normalizedPath,
        description: description || null,
        sort: typeof sort === 'number' ? sort : 0,
        approval_type: (approval_type || 'sequential') as any,
        approval_deadline_hours: approval_deadline_hours
          ? Number(approval_deadline_hours)
          : 24,
        form_schema: form_schema || undefined,
        created_at: new Date(),
      },
    });

    const initialSteps =
      Array.isArray(workflow_steps) && workflow_steps.length > 0
        ? workflow_steps
        : [
          {
            step: 1,
            title: 'Quản lý trực tiếp',
            approver_type: 'DIRECT_MANAGER',
            department: '',
            user_id: null,
            role_code: '',
            is_required: true,
          },
          {
            step: 2,
            title: `Trưởng phòng ${dept.name}`,
            approver_type: 'DEPARTMENT_LEADER',
            department: dept.name,
            user_id: null,
            role_code: '',
            is_required: true,
          },
        ];

    await this.prisma.approval_workflows.create({
      data: {
        request_type_id: newRequestType.id,
        request_type_code: `TYPE_${newRequestType.id}`,
        request_type_name: newRequestType.name,
        department_name: dept.name,
        approval_type: (newRequestType.approval_type || 'sequential') as any,
        deadline_hours: newRequestType.approval_deadline_hours || 24,
        steps: initialSteps,
        is_active: true,
        description: description || `Luồng phê duyệt cho ${newRequestType.name}`,
        created_at: new Date(),
        updated_at: new Date(),
      },
    });

    return {
      message: 'Tạo loại đề nghị và luồng phê duyệt thành công',
      result: newRequestType,
    };
  }

  async updateRequestType(id: string | number, body: any) {
    if (!id) {
      throw new BadRequestException('RequestType ID is required');
    }

    const numId = Number(id);
    const requestType = await this.prisma.requesttypes.findUnique({
      where: { id: numId },
    });
    if (!requestType) {
      throw new NotFoundException('Không tìm thấy loại đề nghị');
    }

    const {
      name,
      despartmentName,
      path: routePath,
      description,
      sort,
      approval_type,
      approval_deadline_hours,
      form_schema,
      workflow_steps,
    } = body || {};

    const updateData: any = {};
    if (name) updateData.name = name.trim();
    if (description !== undefined) updateData.description = description;
    if (sort !== undefined) updateData.sort = Number(sort);
    if (approval_type) updateData.approval_type = approval_type;
    if (approval_deadline_hours !== undefined) {
      updateData.approval_deadline_hours = Number(approval_deadline_hours);
    }
    if (form_schema !== undefined) {
      updateData.form_schema = form_schema;
    }
    if (routePath) {
      updateData.path = routePath.startsWith('/')
        ? routePath
        : `/${routePath}`;
    }

    if (
      despartmentName &&
      despartmentName.trim() !== requestType.despartmentName
    ) {
      let dept = await this.prisma.teams.findUnique({
        where: { name: despartmentName.trim() },
      });
      if (!dept) {
        dept = await this.prisma.teams.create({
          data: {
            name: despartmentName.trim(),
            description: `Phòng ban ${despartmentName.trim()}`,
            created_at: new Date(),
          },
        });
      }
      updateData.despartmentName = dept.name;
    }

    const updatedRequestType = await this.prisma.requesttypes.update({
      where: { id: numId },
      data: updateData,
    });

    const workflow = await this.prisma.approval_workflows.findFirst({
      where: { request_type_id: numId },
    });
    if (workflow) {
      const wfUpdate: any = { updated_at: new Date() };
      if (name) wfUpdate.request_type_name = name.trim();
      if (updatedRequestType.despartmentName) {
        wfUpdate.department_name = updatedRequestType.despartmentName;
      }
      if (approval_type) wfUpdate.approval_type = approval_type;
      if (approval_deadline_hours) {
        wfUpdate.deadline_hours = Number(approval_deadline_hours);
      }
      if (Array.isArray(workflow_steps)) wfUpdate.steps = workflow_steps;
      await this.prisma.approval_workflows.update({
        where: { id: workflow.id },
        data: wfUpdate,
      });
    } else if (Array.isArray(workflow_steps) && workflow_steps.length > 0) {
      await this.prisma.approval_workflows.create({
        data: {
          request_type_id: numId,
          request_type_code: `TYPE_${numId}`,
          request_type_name: updatedRequestType.name,
          department_name: updatedRequestType.despartmentName,
          approval_type: (updatedRequestType.approval_type ||
            'sequential') as any,
          deadline_hours: updatedRequestType.approval_deadline_hours || 24,
          steps: workflow_steps,
          is_active: true,
          created_at: new Date(),
          updated_at: new Date(),
        },
      });
    }

    return {
      message: 'Cập nhật loại đề nghị thành công',
      result: updatedRequestType,
    };
  }

  async deleteRequestType(id: string | number) {
    if (!id) {
      throw new BadRequestException('RequestType ID is required');
    }

    const numId = Number(id);
    const requestType = await this.prisma.requesttypes.findUnique({
      where: { id: numId },
    });
    if (!requestType) {
      throw new NotFoundException('Không tìm thấy loại đề nghị');
    }

    const count = await this.prisma.requests.count({
      where: { requestType_id: numId },
    });
    if (count > 0) {
      throw new BadRequestException(
        `Không thể xóa loại đề nghị này vì đã có ${count} phiếu đề xuất đang sử dụng trong hệ thống. Bạn có thể chỉnh sửa hoặc tắt kích hoạt luồng duyệt!`,
      );
    }

    await this.prisma.approval_workflows.deleteMany({
      where: { request_type_id: numId },
    });
    await this.prisma.requesttypes.delete({
      where: { id: numId },
    });

    return {
      message: `Đã xóa loại đề nghị "${requestType.name}" thành công`,
    };
  }

  async updateRequestTypeSchema(id: string | number, body: any) {
    return this.updateRequestType(id, body);
  }
}
