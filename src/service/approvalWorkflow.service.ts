import { prismaClient } from '../database/prisma/prisma.service';
import {
  DEPARTMENT_NAMES,
  FUNCTIONAL_DEPARTMENTS,
  WORKFLOW_ROLE_IDENTIFIERS,
} from '../constants/organization.constants';
import type { OrgStructureService } from '../org-structure/org-structure.service';
import type { ApprovalRuleStep } from '../org-structure/org-structure.types';

let orgStructureServiceRef: OrgStructureService | null = null;

import { Logger } from '@nestjs/common';
const moduleLogger = new Logger('ApprovalWorkflow');

export const registerOrgStructureService = (service: OrgStructureService) => {
  orgStructureServiceRef = service;
};

export const getOrgStructureService = (): OrgStructureService | null =>
  orgStructureServiceRef;

const ORG_V2_STEP_TYPES = new Set([
  'REPORTING_LINE',
  'REPORTING_CHAIN_UNTIL_RANK',
  'ANCESTOR_UNIT_HEAD',
  'POSITION_CODE',
  'FUNCTIONAL_UNIT_HEAD',
  'FINANCIAL_APPROVER',
]);

const ORG_V2_COMPATIBLE_TYPES = new Set([
  ...ORG_V2_STEP_TYPES,
  'DIRECT_MANAGER',
  'DEPARTMENT_LEADER',
  'FUNCTIONAL_LEADER',
  'CEO',
]);

export const USER_BASIC_ATTRIBUTES = [
  'id',
  'name',
  'email',
  'avatar',
  'position',
  'department',
];

export const USER_BASIC_SELECT = {
  id: true,
  name: true,
  email: true,
  avatar: true,
  position: true,
  department: true,
} as const;

// Bộ nhớ cache tạm thời cho thông tin phòng ban (TTL 5 phút)
const departmentCache = new Map<string, { data: any; timestamp: number }>();
const DEPT_CACHE_TTL = 5 * 60 * 1000;

const getCachedDepartment = (key: string) => {
  const cached = departmentCache.get(key);
  if (cached && Date.now() - cached.timestamp < DEPT_CACHE_TTL) {
    return cached.data;
  }
  departmentCache.delete(key);
  return null;
};

const setCachedDepartment = (key: string, data: any) => {
  departmentCache.set(key, { data, timestamp: Date.now() });
};

// Bộ nhớ cache tạm thời cho cấu hình workflow từ DB (TTL 60s)
const workflowCache = new Map<number, { data: any; timestamp: number }>();
const WORKFLOW_CACHE_TTL = 60 * 1000;

const getCachedWorkflow = (requestTypeId: number) => {
  const cached = workflowCache.get(requestTypeId);
  if (cached && Date.now() - cached.timestamp < WORKFLOW_CACHE_TTL) {
    return cached.data;
  }
  workflowCache.delete(requestTypeId);
  return null;
};

const setCachedWorkflow = (requestTypeId: number, data: any) => {
  workflowCache.set(requestTypeId, { data, timestamp: Date.now() });
};

export const clearWorkflowCache = (requestTypeId?: number | string) => {
  if (requestTypeId) {
    workflowCache.delete(Number(requestTypeId));
  } else {
    workflowCache.clear();
  }
};

/**
 * Lấy danh sách người dùng theo danh sách mã nhân viên
 */
export const getUsersByEmployeeCodes = async (
  employeeCodes: string[] = [],
): Promise<any[]> => {
  try {
    if (!employeeCodes || employeeCodes.length === 0) return [];
    return await prismaClient.users.findMany({
      where: {
        employee_code: {
          in: employeeCodes,
        },
        deleted_at: null,
      },
      select: USER_BASIC_SELECT,
    });
  } catch (error) {
    moduleLogger.error('Error fetching users by employee codes:', error);
    return [];
  }
};

/**
 * Chuẩn hóa và tìm cấu hình vai trò từ WORKFLOW_ROLE_IDENTIFIERS
 */
const getRoleIdentifierConfig = (roleCode?: string | null) => {
  if (!roleCode || typeof roleCode !== 'string') return null;
  const upper = roleCode.toUpperCase().trim();

  if (WORKFLOW_ROLE_IDENTIFIERS[upper]) {
    return WORKFLOW_ROLE_IDENTIFIERS[upper];
  }

  // Hỗ trợ alias qua lại: SPECIALIST_<X> <-> <X>_SPECIALIST
  if (upper.startsWith('SPECIALIST_')) {
    const swapped = upper.replace('SPECIALIST_', '') + '_SPECIALIST';
    if (WORKFLOW_ROLE_IDENTIFIERS[swapped]) {
      return WORKFLOW_ROLE_IDENTIFIERS[swapped];
    }
  } else if (upper.endsWith('_SPECIALIST')) {
    const swapped = 'SPECIALIST_' + upper.replace('_SPECIALIST', '');
    if (WORKFLOW_ROLE_IDENTIFIERS[swapped]) {
      return WORKFLOW_ROLE_IDENTIFIERS[swapped];
    }
  }

  return null;
};

/**
 * Tra cứu người dùng theo cấu hình vai trò (ưu tiên Employee Code, fallback theo User ID)
 */
export const resolveUsersByRole = async (roleConfig: any): Promise<any[]> => {
  if (!roleConfig) return [];

  let targetConfig: any = roleConfig;
  if (typeof roleConfig === 'string') {
    targetConfig = getRoleIdentifierConfig(roleConfig) || {};
  } else if (roleConfig.roleCode || roleConfig.role_code) {
    const matched = getRoleIdentifierConfig(
      roleConfig.roleCode || roleConfig.role_code,
    );
    targetConfig = {
      employeeCodes:
        roleConfig.employeeCodes && roleConfig.employeeCodes.length > 0
          ? roleConfig.employeeCodes
          : matched?.employeeCodes || [],
      fallbackUserIds:
        roleConfig.fallbackUserIds && roleConfig.fallbackUserIds.length > 0
          ? roleConfig.fallbackUserIds
          : matched?.fallbackUserIds || [],
    };
  }

  const { employeeCodes = [], fallbackUserIds = [] } = targetConfig;

  try {
    if (employeeCodes.length > 0) {
      const usersByCode = await getUsersByEmployeeCodes(employeeCodes);
      if (usersByCode.length > 0) {
        return usersByCode;
      }
    }

    if (fallbackUserIds.length > 0) {
      const numericIds = fallbackUserIds
        .map((id: any) => Number(id))
        .filter((id: number) => !Number.isNaN(id));
      if (numericIds.length === 0) return [];
      return await prismaClient.users.findMany({
        where: {
          id: {
            in: numericIds,
          },
          deleted_at: null,
        },
        select: USER_BASIC_SELECT,
      });
    }

    return [];
  } catch (error) {
    moduleLogger.error('Error resolving users by role:', error);
    return [];
  }
};

/**
 * Tra cứu một người dùng đơn lẻ theo vai trò
 */
export const resolveSingleUserByRole = async (
  roleConfig: any,
): Promise<any | null> => {
  const users = await resolveUsersByRole(roleConfig);
  return users.length > 0 ? users[0] : null;
};

/**
 * Tìm phòng ban linh hoạt từ bảng `teams` (đồng bộ từ HRM)
 */
export const findDepartmentDynamically = async (
  departmentKeyOrName?: string | null,
): Promise<any | null> => {
  if (!departmentKeyOrName) return null;

  const trimmedKey = String(departmentKeyOrName).trim();
  const cached = getCachedDepartment(trimmedKey);
  if (cached !== null) return cached;

  try {
    let result: any = null;

    const functionalConfig =
      FUNCTIONAL_DEPARTMENTS[trimmedKey] ||
      Object.values(FUNCTIONAL_DEPARTMENTS).find(
        (cfg) => cfg.defaultName === trimmedKey || cfg.key === trimmedKey,
      );

    if (functionalConfig) {
      const envCustomName = process.env[functionalConfig.envKey];
      if (envCustomName && envCustomName.trim()) {
        const deptByEnv = await prismaClient.teams.findUnique({
          where: { name: envCustomName.trim() },
          select: { name: true, team_leader: true, description: true },
        });
        if (deptByEnv) {
          result = deptByEnv;
          setCachedDepartment(trimmedKey, result);
          return result;
        }
      }

      const deptByDefault = await prismaClient.teams.findUnique({
        where: { name: functionalConfig.defaultName },
        select: { name: true, team_leader: true, description: true },
      });
      if (deptByDefault) {
        result = deptByDefault;
        setCachedDepartment(trimmedKey, result);
        return result;
      }

      const aliasConditions = functionalConfig.aliases.map((alias) => ({
        name: {
          contains: alias,
        },
      }));

      const deptByAlias = await prismaClient.teams.findFirst({
        where: {
          OR: aliasConditions,
        },
        select: { name: true, team_leader: true, description: true },
      });
      if (deptByAlias) {
        result = deptByAlias;
        setCachedDepartment(trimmedKey, result);
        return result;
      }
    }

    const exactDept = await prismaClient.teams.findUnique({
      where: { name: trimmedKey },
      select: { name: true, team_leader: true, description: true },
    });
    if (exactDept) {
      result = exactDept;
      setCachedDepartment(trimmedKey, result);
      return result;
    }

    result = await prismaClient.teams.findFirst({
      where: {
        name: {
          contains: trimmedKey,
        },
      },
      select: { name: true, team_leader: true, description: true },
    });

    setCachedDepartment(trimmedKey, result);
    return result;
  } catch (error) {
    moduleLogger.error(
      `Error finding department dynamically (${departmentKeyOrName}):`,
      error,
    );
    return null;
  }
};

/**
 * Lấy Tổng Giám Đốc (CEO) từ phòng Ban Giám Đốc đồng bộ từ HRM
 */
export const getCeo = async (): Promise<any | null> => {
  try {
    const bgdDepartment = await findDepartmentDynamically('BGD');

    if (bgdDepartment?.team_leader) {
      const ceo = await prismaClient.users.findFirst({
        where: { id: Number(bgdDepartment.team_leader), deleted_at: null },
        select: USER_BASIC_SELECT,
      });
      if (ceo) return ceo;
    }

    const ceoByPosition = await prismaClient.users.findFirst({
      where: {
        deleted_at: null,
        OR: [
          { position: { contains: 'Tổng Giám Đốc' } },
          { position: { contains: 'CEO' } },
          { position: { contains: 'Giám Đốc Điều Hành' } },
        ],
      },
      select: USER_BASIC_SELECT,
    });

    return ceoByPosition;
  } catch (error) {
    moduleLogger.error('Error fetching CEO:', error);
    return null;
  }
};

/**
 * Lấy Trưởng phòng theo khóa chức năng hoặc tên phòng ban từ HRM
 */
export const getLeaderOfDepartment = async (
  departmentKeyOrName?: string | null,
): Promise<any | null> => {
  try {
    const department = await findDepartmentDynamically(departmentKeyOrName);

    if (!department?.team_leader) return null;

    return await prismaClient.users.findFirst({
      where: { id: Number(department.team_leader), deleted_at: null },
      select: USER_BASIC_SELECT,
    });
  } catch (error) {
    moduleLogger.error(
      `Error fetching leader of department ${departmentKeyOrName}:`,
      error,
    );
    return null;
  }
};

/**
 * Lấy Trưởng bộ phận trực tiếp của nhân viên
 */
export const getTeamLeader = async (
  userId: number | string,
): Promise<any | null> => {
  try {
    const numId = Number(userId);
    if (Number.isNaN(numId)) return null;

    const user = await prismaClient.users.findFirst({
      where: { id: numId, deleted_at: null },
      select: USER_BASIC_SELECT,
    });
    if (!user) return null;

    if (user.department) {
      const department = await findDepartmentDynamically(user.department);

      if (department?.team_leader) {
        if (String(department.team_leader) !== String(userId)) {
          const teamLeader = await prismaClient.users.findFirst({
            where: { id: Number(department.team_leader), deleted_at: null },
            select: USER_BASIC_SELECT,
          });
          if (teamLeader) return teamLeader;
        }
      }
    }

    const managerLevel1 = await prismaClient.user_managers.findFirst({
      where: {
        user_id: numId,
        level: 1,
      },
      select: { manager_id: true },
    });

    if (!managerLevel1?.manager_id) return null;

    return await prismaClient.users.findFirst({
      where: { id: Number(managerLevel1.manager_id), deleted_at: null },
      select: USER_BASIC_SELECT,
    });
  } catch (error) {
    moduleLogger.error('Error fetching team leader:', error);
    return null;
  }
};

/**
 * Kiểm tra xem người dùng có phải là Trưởng phòng của phòng ban hiện tại (HRM) không
 */
export const isDepartmentTeamLeader = async (
  userId: number | string,
): Promise<boolean> => {
  try {
    const numId = Number(userId);
    if (Number.isNaN(numId)) return false;

    const user = await prismaClient.users.findFirst({
      where: { id: numId, deleted_at: null },
      select: { id: true, department: true },
    });
    if (!user?.department) return false;

    const department = await findDepartmentDynamically(user.department);
    return String(department?.team_leader) === String(userId);
  } catch (error) {
    moduleLogger.error('Error checking department team leader:', error);
    return false;
  }
};

/**
 * Lấy quản lý cấp 2 của nhân viên
 */
export const getManagerLevel2 = async (
  userId: number | string,
): Promise<any | null> => {
  try {
    const numId = Number(userId);
    if (Number.isNaN(numId)) return null;

    const managerLevel2 = await prismaClient.user_managers.findFirst({
      where: {
        user_id: numId,
        level: 2,
      },
      select: { manager_id: true },
    });

    if (!managerLevel2?.manager_id) return null;

    return await prismaClient.users.findFirst({
      where: { id: Number(managerLevel2.manager_id), deleted_at: null },
      select: USER_BASIC_SELECT,
    });
  } catch (error) {
    moduleLogger.error('Error fetching manager level 2:', error);
    return null;
  }
};

/**
 * Chuẩn hóa danh sách người phê duyệt / người theo dõi: lọc trùng lặp và gán level 1..n
 */
export const processApproversList = (approvers: any[] = []): any[] => {
  const validApprovers = approvers.filter(Boolean);
  if (validApprovers.length === 0) return [];

  const uniqueApprovers = validApprovers.filter(
    (item, index, self) =>
      index === self.findLastIndex((a) => a.id === item.id),
  );

  return uniqueApprovers.map((approver, index) => {
    const plain =
      typeof approver.get === 'function'
        ? approver.get({ plain: true })
        : approver;
    return {
      level: index + 1,
      ...plain,
    };
  });
};

/**
 * Trích xuất người phê duyệt cho một bước cấu hình workflow động
 */
export const resolveStepApprover = async (
  step: any,
  userId: number | string,
): Promise<any | null> => {
  if (!step || !step.approver_type) return null;

  switch (step.approver_type) {
    case 'DIRECT_MANAGER':
      return await getTeamLeader(userId);

    case 'DEPARTMENT_LEADER': {
      const currentUser = await prismaClient.users.findFirst({
        where: { id: Number(userId), deleted_at: null },
      });
      if (currentUser?.department) {
        return await getLeaderOfDepartment(currentUser.department);
      }
      return null;
    }

    case 'FUNCTIONAL_LEADER':
      if (step.department) {
        return await getLeaderOfDepartment(step.department);
      }
      return null;

    case 'CEO':
      return await getCeo();

    case 'SPECIFIC_USER':
      if (step.user_id) {
        return await prismaClient.users.findFirst({
          where: { id: Number(step.user_id), deleted_at: null },
          select: USER_BASIC_SELECT,
        });
      }
      return null;

    case 'ROLE':
      if (step.role_code) {
        return await resolveSingleUserByRole({
          roleCode: step.role_code,
        });
      }
      return null;

    default:
      return null;
  }
};

/**
 * Giải quyết danh sách người phê duyệt từ cấu hình quy trình động trong DB.
 * Ưu tiên động cơ Org-Aware V2 (tuyến báo cáo, kiêm nhiệm, gộp trùng, ủy quyền, chống tự duyệt),
 * tự động fallback sang resolver cũ nếu vị trí trong sơ đồ tổ chức chưa được gán người.
 */
export const resolveApproversFromDbWorkflow = async (
  requestTypeId: number | string,
  userId: number | string,
  context?: { amount?: number; leaveDays?: number; preferredPositionId?: number | null },
): Promise<any[] | null> => {
  try {
    const numericTypeId = Number(requestTypeId);
    let workflow = getCachedWorkflow(numericTypeId);

    if (workflow === null) {
      workflow = await prismaClient.approval_workflows.findFirst({
        where: { request_type_id: numericTypeId, is_active: true },
      });
      setCachedWorkflow(numericTypeId, workflow || false);
    }

    if (
      !workflow ||
      !Array.isArray(workflow.steps) ||
      workflow.steps.length === 0
    ) {
      return null;
    }

    const numericUserId = Number(userId);
    const resolvedEntries: any[] = [];
    const seenUserIds = new Map<number, number>();

    const appendUser = (
      userObj: any,
      stepTitle: string,
      meta?: { positionTitles?: string[]; delegatedFromName?: string | null },
    ) => {
      if (!userObj || !userObj.id) return;
      const uid = Number(userObj.id);
      if (uid === numericUserId) return; // Chống tự duyệt

      // Tự động gộp trùng nếu cùng 1 người duyệt xuất hiện ở nhiều bước (kiêm nhiệm)
      if (seenUserIds.has(uid)) {
        const idx = seenUserIds.get(uid)!;
        const existing = resolvedEntries[idx];
        const mergedTitles = new Set<string>([
          ...(existing.mergedStepTitles || [existing.stepTitle].filter(Boolean)),
          stepTitle,
        ]);
        existing.mergedStepTitles = Array.from(mergedTitles);
        existing.stepTitle = existing.mergedStepTitles.join(' / ');
        if (meta?.positionTitles?.length) {
          existing.positionTitles = Array.from(
            new Set([...(existing.positionTitles || []), ...meta.positionTitles]),
          );
        }
        return;
      }

      const plain =
        typeof userObj.get === 'function' ? userObj.get({ plain: true }) : userObj;
      seenUserIds.set(uid, resolvedEntries.length);
      resolvedEntries.push({
        ...plain,
        stepTitle,
        ...(meta?.positionTitles?.length ? { positionTitles: meta.positionTitles } : {}),
        ...(meta?.delegatedFromName ? { delegatedFromName: meta.delegatedFromName } : {}),
      });
    };

    for (const step of workflow.steps as any[]) {
      const stepType = String(step?.approver_type || '').toUpperCase();
      const stepTitle = step?.title || step?.name || stepType;
      let handledByOrgV2 = false;

      if (orgStructureServiceRef && ORG_V2_COMPATIBLE_TYPES.has(stepType)) {
        try {
          const ruleStep: ApprovalRuleStep = {
            name: stepTitle,
            approver_type: stepType as ApprovalRuleStep['approver_type'],
            level: step?.level != null ? Number(step.level) : undefined,
            target_rank: step?.target_rank != null ? Number(step.target_rank) : undefined,
            unit_type: step?.unit_type || undefined,
            use_deputy: Boolean(step?.use_deputy),
            position_code: step?.position_code || undefined,
            functional_tag: step?.functional_tag || undefined,
            department: step?.department || undefined,
            conditions: step?.conditions || undefined,
          };
          const sim = await orgStructureServiceRef.simulateApprovalFlow({
            userIdOrCode: numericUserId,
            steps: [ruleStep],
            amount: context?.amount,
            leaveDays: context?.leaveDays,
            requestTypeId: numericTypeId,
            preferredPositionId: context?.preferredPositionId,
          });

          if (sim.finalSteps.length > 0) {
            const ids = sim.finalSteps
              .map((s) => s.userId)
              .filter((id): id is number => id != null);
            const users =
              ids.length > 0
                ? await prismaClient.users.findMany({
                    where: { id: { in: ids }, deleted_at: null },
                    select: USER_BASIC_SELECT,
                  })
                : [];
            const userMap = new Map(users.map((u) => [Number(u.id), u]));

            for (const s of sim.finalSteps) {
              if (s.userId != null && userMap.has(s.userId)) {
                appendUser(userMap.get(s.userId), s.label || stepTitle, {
                  positionTitles: s.positionTitles,
                  delegatedFromName: s.delegatedFromName,
                });
                handledByOrgV2 = true;
              }
            }
          } else if (
            ORG_V2_STEP_TYPES.has(stepType) ||
            sim.trace.some((t) => t.status === 'SKIPPED_SELF' || t.status === 'SKIPPED_CONDITION')
          ) {
            // Bước mới của Org V2 hoặc đã chủ đích bỏ qua (tự duyệt / không thỏa điều kiện) -> không fallback cũ
            handledByOrgV2 = true;
          }
        } catch (orgErr) {
          moduleLogger.warn(
            `[OrgV2 fallback] Step ${stepType} fell back to legacy resolver:`,
            (orgErr as any)?.message || orgErr,
          );
        }
      }

      if (!handledByOrgV2) {
        const approverUser = await resolveStepApprover(step, userId);
        if (approverUser) {
          appendUser(approverUser, stepTitle);
        }
      }
    }

    return resolvedEntries.length > 0
      ? processApproversList(resolvedEntries)
      : null;
  } catch (error) {
    moduleLogger.error(
      `Error resolving approvers from DB workflow (type: ${requestTypeId}):`,
      error,
    );
    return null;
  }
};

/**
 * Kết hợp và giải quyết song song danh sách người dùng từ các hàm phân giải (Resolvers)
 */
export const resolveApproversPipeline = async (
  ...resolvers: any[]
): Promise<any[]> => {
  try {
    const resolved = await Promise.all(
      resolvers.map(async (r) => {
        try {
          return typeof r === 'function' ? await r() : await r;
        } catch (err) {
          moduleLogger.error('Error executing resolver in pipeline:', err);
          return null;
        }
      }),
    );
    const flattened = (resolved as any).flat(Infinity).filter(Boolean);
    return processApproversList(flattened);
  } catch (error) {
    moduleLogger.error('Error in resolveApproversPipeline:', error);
    return [];
  }
};

export { DEPARTMENT_NAMES, FUNCTIONAL_DEPARTMENTS, WORKFLOW_ROLE_IDENTIFIERS };
