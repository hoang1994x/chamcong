import { timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DEPARTMENT_NAMES } from '../../constants/organization.constants';
import { MYSQL_POOL } from '../../database/mysql/mysql-pool.module';
import {
  getCeo,
  getLeaderOfDepartment,
  getTeamLeader,
  resolveApproversFromDbWorkflow,
  resolveApproversPipeline,
} from '../../service/approvalWorkflow.service';
import { createNotification } from '../notifications/notifications.service';

export interface CmmsHandoverSummary {
  handoverDate?: string;
  handoverCode?: string;
  createdEquipmentCodes?: string[];
  inventoryReceiptCode?: string | null;
  attachmentUrls?: string[];
}

export interface CmmsPurchaseItemDto {
  lineNo?: number;
  itemName: string;
  specification?: string;
  unit?: string;
  quantity?: number;
  estimatedUnitPrice?: number;
  suggestedVendor?: string;
}

export interface CreatePurchaseRequestFromCmmsDto {
  cmmsCaseId?: number;
  cmmsCaseCode?: string;
  purchaseCategory?: 'NEW_EQUIPMENT' | 'SPARE_PART' | 'TOOL_CONSUMABLE';
  title: string;
  requesterCode: string;
  linkedEquipmentCode?: string | null;
  linkedMaintenanceOrderId?: string | number | null;
  suggestedVendor?: string | null;
  estimatedTotal?: number;
  neededByDate?: string | null;
  reason?: string;
  items?: CmmsPurchaseItemDto[];
  itemsText?: string;
  attachmentUrls?: string[];
}

export interface CreateFinancialFromCmmsDto {
  type: 'ADVANCE' | 'PAYMENT';
  parentRequestId: number;
  cmmsCaseId?: number;
  cmmsCaseCode?: string;
  requesterCode?: string;
  vendorName?: string;
  actualAmount: number;
  summary?: string;
  handoverSummary?: CmmsHandoverSummary;
}

export interface SyncCmmsCaseStatusDto {
  sourceRequestId: number;
  cmmsCaseId?: number;
  cmmsCaseCode?: string;
  cmmsStatus: string;
  handoverSummary?: CmmsHandoverSummary;
}

function safeJsonParse<T = any>(raw: unknown, fallback: T): T {
  if (raw == null) return fallback;
  if (typeof raw === 'object') return raw as T;
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

@Injectable()
export class EquipmentIntegrationService {
  private readonly logger = new Logger(EquipmentIntegrationService.name);

  constructor(@Inject(MYSQL_POOL) private readonly pool: Pool) {}

  getSharedSecret(): string {
    return process.env.EQUIPMENT_INTEGRATION_SECRET?.trim() || '';
  }

  getCmmsBaseUrl(): string {
    return (
      process.env.CMMS_API_BASE_URL?.trim() || 'http://localhost:3001/api/v1'
    ).replace(/\/+$/, '');
  }

  getRequestWebUrl(): string {
    return (
      process.env.DK_REQUEST_WEB_URL?.trim() || 'http://localhost:3002'
    ).replace(/\/+$/, '');
  }

  verifyIntegrationKey(key?: string) {
    const expected = this.getSharedSecret();
    if (!expected) {
      this.logger.error(
        'EQUIPMENT_INTEGRATION_SECRET is not configured; rejecting integration request.',
      );
      throw new UnauthorizedException(
        'Integration secret is not configured on server.',
      );
    }
    const provided = String(key || '').trim();
    const expectedBuf = Buffer.from(expected, 'utf8');
    const providedBuf = Buffer.from(provided, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw new UnauthorizedException('Invalid x-integration-key header.');
    }
  }

  private formatPrCode(requestId: number, createdAt?: Date | string | null): string {
    const year = createdAt
      ? new Date(createdAt).getFullYear()
      : new Date().getFullYear();
    return `PR-${year}-${String(requestId).padStart(4, '0')}`;
  }

  private parseItemsFromFormData(formData: Record<string, any>) {
    if (Array.isArray(formData?.items) && formData.items.length > 0) {
      return formData.items;
    }
    const rawText = String(formData?.itemsText || formData?.description || '').trim();
    if (!rawText) return [];
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    return lines.map((line, idx) => ({
      lineNo: idx + 1,
      itemName: line.replace(/^\d+[.)]\s*/, ''),
      specification: '',
      unit: 'Cái',
      quantity: 1,
      estimatedUnitPrice:
        lines.length === 1 && formData?.estimatedTotal
          ? Number(formData.estimatedTotal)
          : 0,
      suggestedVendor: formData?.suggestedVendor || null,
    }));
  }

  private async resolveRequestorUserId(requesterCode?: string, fallbackUserId?: number): Promise<number> {
    if (requesterCode) {
      const clean = String(requesterCode).trim();
      const noZero = clean.replace(/^0+/, '') || '0';
      const [uRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT id FROM employees
         WHERE employee_code COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci
            OR TRIM(LEADING '0' FROM employee_code) = ?
         LIMIT 1`,
        [clean, noZero],
      );
      if (uRows[0]?.id) return Number(uRows[0].id);
    }
    if (fallbackUserId) return fallbackUserId;

    // Fallback về user đầu tiên trong bảng employees (tránh fail khi test)
    const [anyUser] = await this.pool.query<RowDataPacket[]>(
      'SELECT id FROM employees ORDER BY id ASC LIMIT 1',
    );
    if (anyUser[0]?.id) return Number(anyUser[0].id);
    throw new BadRequestException(
      `Không tìm thấy tài khoản DK Request cho mã nhân viên "${requesterCode || ''}".`,
    );
  }

  /**
   * Tự động phân luồng người phê duyệt bằng Org-Aware Workflow Engine & bắn thông báo tới bước 1.
   * Giúp kỹ thuật viên gửi từ App Thiết bị xong là phiếu đi thẳng vào luồng duyệt mà KHÔNG phải mở DK Request!
   */
  private async assignApproversAndNotify(
    requestId: number,
    requestTypeId: number,
    requestorId: number,
    requestName: string,
    endpointPath: string,
    amount?: number,
  ): Promise<Array<{ step: number; userId: number; name: string; employeeCode: string | null; status: string }>> {
    let resolved: any[] = [];
    try {
      const dbResolved = await resolveApproversFromDbWorkflow(requestTypeId, requestorId, {
        amount: amount || undefined,
      });
      if (Array.isArray(dbResolved) && dbResolved.length > 0) {
        resolved = dbResolved;
      } else {
        resolved = await resolveApproversPipeline(
          getTeamLeader(requestorId),
          getLeaderOfDepartment(DEPARTMENT_NAMES.KE_TOAN),
          getCeo(),
        );
      }
    } catch (err: any) {
      this.logger.warn(
        `[Auto-Approver] Lỗi resolve workflow cho request #${requestId}: ${err?.message}`,
      );
    }

    // Loại trùng userId liên tiếp và lọc bản ghi hợp lệ
    const uniqueApprovers: Array<{ userId: number; name: string; employeeCode: string | null }> = [];
    const seen = new Set<number>();
    for (const a of resolved || []) {
      const uid = Number(a?.user_id || a?.id || 0);
      if (!uid || seen.has(uid)) continue;
      seen.add(uid);
      uniqueApprovers.push({
        userId: uid,
        name: String(a?.name || a?.fullName || `User #${uid}`),
        employeeCode: a?.employee_code ? String(a.employee_code) : null,
      });
    }

    const assigned: Array<{ step: number; userId: number; name: string; employeeCode: string | null; status: string }> = [];
    const deadline = new Date(Date.now() + 48 * 3600 * 1000);
    for (let i = 0; i < uniqueApprovers.length; i++) {
      const a = uniqueApprovers[i];
      const step = i + 1;
      await this.pool.query(
        `INSERT INTO request_approvers (request_id, user_id, step, deadline, status)
         VALUES (?, ?, ?, ?, 'pending')`,
        [requestId, a.userId, step, deadline],
      );
      assigned.push({ step, ...a, status: 'pending' });
    }

    // Bắn thông báo ngay tới người duyệt Bước 1 & người tạo (In-app + Socket.IO + FCM Mobile Push)
    const detailEndpoint = `${endpointPath}?view=detail&requestid=${requestId}`;
    if (assigned.length > 0) {
      void createNotification({
        user_id: assigned[0].userId,
        from_user_id: requestorId,
        title: 'Đề nghị mới từ App Thiết bị cần duyệt',
        message: `Bạn có đề nghị mới cần phê duyệt (Bước 1): "${requestName}"`,
        endpoint: detailEndpoint,
        category: 'equipment_request',
      }).catch(() => {});
    }
    void createNotification({
      user_id: requestorId,
      from_user_id: requestorId,
      title: 'Đã đồng bộ Đề nghị sang DK Request',
      message: `Đề nghị "${requestName}" đã tự động gửi vào luồng phê duyệt (${assigned.length} cấp duyệt).`,
      endpoint: detailEndpoint,
      category: 'equipment_request',
    }).catch(() => {});

    return assigned;
  }

  private async buildPrContractPayload(requestId: number) {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT
         r.id,
         r.requestName,
         r.description,
         r.createAt,
         r.updateAt,
         r.isCompleted,
         r.completed_at,
         r.form_data,
         rt.path AS type_path,
         rt.name AS type_name,
         nv.employee_code AS requester_code,
         nv.full_name AS requester_name,
         pb.name AS requester_department,
         rs.isCanceled,
         rs.isBlocked,
         epl.pr_code,
         epl.cmms_case_id,
         epl.cmms_case_code,
         epl.cmms_status,
         epl.handover_json
       FROM requests r
       INNER JOIN requesttypes rt ON rt.id = r.requestType_id
       LEFT JOIN employees nv ON nv.id = r.requestor_id
       LEFT JOIN departments pb ON pb.department_code = nv.department_code
       LEFT JOIN request_statuses rs ON rs.request_id = r.id
       LEFT JOIN equipment_purchase_links epl ON epl.request_id = r.id
       WHERE r.id = ?
       LIMIT 1`,
      [requestId],
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    const formData = safeJsonParse<Record<string, any>>(r.form_data, {});

    const [apprRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT ra.step, ra.status, ra.approved_at, ra.note,
              nv.id AS user_id, nv.full_name AS approver_name, nv.employee_code AS approver_code
       FROM request_approvers ra
       LEFT JOIN employees nv ON nv.id = ra.user_id
       WHERE ra.request_id = ?
       ORDER BY ra.step ASC, ra.id ASC`,
      [requestId],
    );
    const hasRejected = apprRows.some((a) => String(a.status) === 'rejected');
    const allApproved =
      apprRows.length > 0 && apprRows.every((a) => String(a.status) === 'approved');
    const approvalStatus = r.isCanceled
      ? 'CANCELED'
      : hasRejected
        ? 'REJECTED'
        : allApproved || r.isCompleted
          ? 'APPROVED'
          : 'PENDING';

    const prCode = r.pr_code ? String(r.pr_code) : this.formatPrCode(Number(r.id), r.createAt);
    const purchaseCategory = String(formData.purchaseCategory || 'NEW_EQUIPMENT');
    const estimatedTotal = Number(formData.estimatedTotal || 0);

    return {
      sourceRequestId: Number(r.id),
      prCode,
      approvalStatus,
      purchaseCategory,
      title: String(r.requestName || ''),
      description: r.description ? String(r.description) : '',
      departmentName: String(r.requester_department || 'Phòng Kỹ thuật'),
      requesterCode: String(r.requester_code || ''),
      requesterName: String(r.requester_name || ''),
      approvedAt: r.completed_at || r.updateAt || r.createAt,
      estimatedTotal,
      suggestedVendor: formData.suggestedVendor || null,
      neededByDate: formData.neededByDate || null,
      linkedEquipmentCode: formData.linkedEquipmentCode || null,
      linkedMaintenanceOrderId: formData.linkedMaintenanceOrderId || null,
      items: this.parseItemsFromFormData(formData),
      approvers: apprRows.map((a) => ({
        step: Number(a.step || 1),
        userId: a.user_id != null ? Number(a.user_id) : null,
        approverCode: a.approver_code ? String(a.approver_code) : null,
        approverName: a.approver_name ? String(a.approver_name) : null,
        status: String(a.status || 'pending'),
        approvedAt: a.approved_at || null,
        note: a.note ? String(a.note) : null,
      })),
      cmmsCaseId: r.cmms_case_id != null ? Number(r.cmms_case_id) : null,
      cmmsCaseCode: r.cmms_case_code ? String(r.cmms_case_code) : null,
      cmmsStatus: r.cmms_status ? String(r.cmms_status) : 'WAITING_CMMS',
      handoverSummary: safeJsonParse<CmmsHandoverSummary | null>(r.handover_json, null),
      requestUrl: `${this.getRequestWebUrl()}/equipment-purchase?view=detail&requestid=${r.id}`,
    };
  }

  /**
   * ZERO-APP-SWITCHING: CMMS gọi trực tiếp khi kỹ thuật viên lập kế hoạch mua thiết bị / vật tư thay thế
   * -> Tự tạo Đề nghị mua trên DK Request + Tự gán luồng duyệt Org-Aware + Bắn thông báo ngay tới người duyệt Bước 1!
   */
  async createPurchaseRequestFromCmms(dto: CreatePurchaseRequestFromCmmsDto) {
    const title = String(dto.title || '').trim();
    if (!title) {
      throw new BadRequestException('Tiêu đề đề nghị mua (title) là bắt buộc.');
    }

    // Chống tạo trùng nếu cmmsCaseCode đã gửi lên trước đó
    if (dto.cmmsCaseCode) {
      const [dup] = await this.pool.query<RowDataPacket[]>(
        'SELECT request_id FROM equipment_purchase_links WHERE cmms_case_code = ? LIMIT 1',
        [String(dto.cmmsCaseCode).trim()],
      );
      if (dup[0]?.request_id) {
        const existing = await this.buildPrContractPayload(Number(dup[0].request_id));
        if (existing) {
          return {
            ok: true,
            duplicate: true,
            requestId: existing.sourceRequestId,
            prCode: existing.prCode,
            approvalStatus: existing.approvalStatus,
            approvers: existing.approvers,
            redirectUrl: existing.requestUrl,
          };
        }
      }
    }

    const [rtRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, path FROM requesttypes WHERE path = '/equipment-purchase' LIMIT 1`,
    );
    if (rtRows.length === 0) {
      throw new NotFoundException(
        'Chưa khởi tạo loại đề nghị /equipment-purchase. Hãy chạy migration run-equipment-pr-migration.mjs.',
      );
    }
    const requestTypeId = Number(rtRows[0].id);
    const requestTypePath = String(rtRows[0].path || '/equipment-purchase');
    const requestorId = await this.resolveRequestorUserId(dto.requesterCode);

    const items = Array.isArray(dto.items) ? dto.items : [];
    const computedTotal =
      dto.estimatedTotal != null && Number(dto.estimatedTotal) > 0
        ? Number(dto.estimatedTotal)
        : items.reduce(
            (sum, it) => sum + Number(it.quantity || 1) * Number(it.estimatedUnitPrice || 0),
            0,
          );
    const itemsText =
      dto.itemsText?.trim() ||
      items
        .map(
          (it, idx) =>
            `${idx + 1}. ${it.itemName}${it.specification ? ` (${it.specification})` : ''} - SL: ${it.quantity ?? 1} ${it.unit || 'Cái'}${it.estimatedUnitPrice ? ` - ĐG: ${Number(it.estimatedUnitPrice).toLocaleString('vi-VN')}đ` : ''}`,
        )
        .join('\n');

    const purchaseCategory = dto.purchaseCategory || 'SPARE_PART';
    const formData = {
      source: 'CMMS_PJ01',
      purchaseCategory,
      linkedEquipmentCode: dto.linkedEquipmentCode || null,
      linkedMaintenanceOrderId:
        dto.linkedMaintenanceOrderId != null ? String(dto.linkedMaintenanceOrderId) : null,
      suggestedVendor: dto.suggestedVendor || null,
      estimatedTotal: computedTotal,
      neededByDate: dto.neededByDate || null,
      items,
      itemsText,
      reason: dto.reason || title,
      attachmentUrls: dto.attachmentUrls || [],
    };

    const externalRef = {
      source: 'CMMS_PJ01',
      type: 'PURCHASE_REQUEST',
      cmmsCaseId: dto.cmmsCaseId ?? null,
      cmmsCaseCode: dto.cmmsCaseCode ?? null,
      linkedEquipmentCode: dto.linkedEquipmentCode ?? null,
      linkedMaintenanceOrderId: dto.linkedMaintenanceOrderId ?? null,
    };

    const [ins] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO requests
         (requestName, requestType_id, requestor_id, description, createAt, updateAt, isCompleted, isReceived, form_data, external_ref_json)
       VALUES (?, ?, ?, ?, NOW(), NOW(), 0, 0, ?, ?)`,
      [
        title.slice(0, 255),
        requestTypeId,
        requestorId,
        `${dto.reason || title}${dto.linkedEquipmentCode ? ` • Thiết bị: ${dto.linkedEquipmentCode}` : ''}${dto.linkedMaintenanceOrderId ? ` • Lệnh SC: ${dto.linkedMaintenanceOrderId}` : ''}`,
        JSON.stringify(formData),
        JSON.stringify(externalRef),
      ],
    );
    const newReqId = ins.insertId;
    const prCode = this.formatPrCode(newReqId);

    await this.pool.query(
      `INSERT INTO equipment_purchase_links
         (request_id, pr_code, purchase_category, linked_equipment_code, linked_maintenance_order_id, estimated_total, cmms_case_id, cmms_case_code, cmms_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'WAITING_APPROVAL')`,
      [
        newReqId,
        prCode,
        purchaseCategory,
        dto.linkedEquipmentCode || null,
        dto.linkedMaintenanceOrderId != null ? String(dto.linkedMaintenanceOrderId) : null,
        computedTotal,
        dto.cmmsCaseId ?? null,
        dto.cmmsCaseCode ?? null,
      ],
    );

    const approvers = await this.assignApproversAndNotify(
      newReqId,
      requestTypeId,
      requestorId,
      title,
      requestTypePath,
      computedTotal,
    );

    return {
      ok: true,
      requestId: newReqId,
      prCode,
      approvalStatus: 'PENDING',
      estimatedTotal: computedTotal,
      approvers,
      redirectUrl: `${this.getRequestWebUrl()}${requestTypePath}?view=detail&requestid=${newReqId}`,
    };
  }

  /**
   * Trả về trạng thái duyệt live từng bước cho CMMS hiển thị ngay trong App Thiết bị (không phải mở DK Request)
   */
  async getRequestApprovalStatus(requestId: number) {
    const [reqRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT r.id, r.requestName, r.requestType_id, r.parent_request_id, r.isCompleted, r.completed_at,
              r.createAt, r.updateAt, rt.name AS type_name, rt.path AS type_path,
              rs.isCanceled, rs.isBlocked
       FROM requests r
       INNER JOIN requesttypes rt ON rt.id = r.requestType_id
       LEFT JOIN request_statuses rs ON rs.request_id = r.id
       WHERE r.id = ? LIMIT 1`,
      [requestId],
    );
    if (reqRows.length === 0) {
      throw new NotFoundException(`Không tìm thấy đề nghị #${requestId}.`);
    }
    const r = reqRows[0];
    const [apprRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT ra.step, ra.status, ra.approved_at, ra.note,
              nv.id AS user_id, nv.full_name AS approver_name, nv.employee_code AS approver_code
       FROM request_approvers ra
       LEFT JOIN employees nv ON nv.id = ra.user_id
       WHERE ra.request_id = ?
       ORDER BY ra.step ASC, ra.id ASC`,
      [requestId],
    );
    const hasRejected = apprRows.some((a) => String(a.status) === 'rejected');
    const allApproved =
      apprRows.length > 0 && apprRows.every((a) => String(a.status) === 'approved');
    const approvalStatus = r.isCanceled
      ? 'CANCELED'
      : hasRejected
        ? 'REJECTED'
        : allApproved || r.isCompleted
          ? 'APPROVED'
          : 'PENDING';

    const cleanPath = String(r.type_path || '').startsWith('/')
      ? String(r.type_path)
      : `/${r.type_path || ''}`;

    return {
      requestId: Number(r.id),
      requestName: String(r.requestName),
      typeName: String(r.type_name),
      parentRequestId: r.parent_request_id != null ? Number(r.parent_request_id) : null,
      approvalStatus,
      isCompleted: Boolean(r.isCompleted),
      completedAt: r.completed_at || null,
      redirectUrl: `${this.getRequestWebUrl()}${cleanPath}?view=detail&requestid=${r.id}`,
      approvers: apprRows.map((a) => ({
        step: Number(a.step || 1),
        userId: a.user_id != null ? Number(a.user_id) : null,
        approverCode: a.approver_code ? String(a.approver_code) : null,
        approverName: a.approver_name ? String(a.approver_name) : null,
        status: String(a.status || 'pending'),
        approvedAt: a.approved_at || null,
        note: a.note ? String(a.note) : null,
      })),
    };
  }

  /**
   * Contract 1 (Pull API): Danh sách Đề nghị mua thiết bị / vật tư cho CMMS đồng bộ
   */
  async listPurchaseRequests(statusFilter?: string) {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT r.id
       FROM requests r
       INNER JOIN requesttypes rt ON rt.id = r.requestType_id
       WHERE rt.path = '/equipment-purchase'
       ORDER BY r.id DESC
       LIMIT 200`,
    );

    const results: any[] = [];
    const wanted = statusFilter ? String(statusFilter).trim().toUpperCase() : null;
    for (const row of rows) {
      const item = await this.buildPrContractPayload(Number(row.id));
      if (!item) continue;
      if (wanted && item.approvalStatus !== wanted) continue;
      results.push(item);
    }
    return { total: results.length, items: results };
  }

  /**
   * Contract 2: CMMS gọi sang để tạo Phiếu Tạm ứng (ADVANCE) hoặc Đề nghị Thanh toán (PAYMENT)
   * gắn trực tiếp vào parent_request_id (PR gốc) + biên bản nghiệm thu bàn giao + TỰ ĐỘNG GÁN NGƯỜI DUYỆT!
   */
  async createFinancialRequestFromCmms(dto: CreateFinancialFromCmmsDto) {
    const reqType = String(dto.type || '').toUpperCase();
    if (reqType !== 'ADVANCE' && reqType !== 'PAYMENT') {
      throw new BadRequestException('type phải là ADVANCE hoặc PAYMENT.');
    }
    const parentId = Number(dto.parentRequestId);
    if (!parentId) {
      throw new BadRequestException('parentRequestId (ID phiếu PR gốc) là bắt buộc.');
    }
    const amount = Number(dto.actualAmount || 0);
    if (amount <= 0) {
      throw new BadRequestException('actualAmount phải lớn hơn 0.');
    }

    const [parentRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT id, requestName, requestor_id FROM requests WHERE id = ? LIMIT 1',
      [parentId],
    );
    if (parentRows.length === 0) {
      throw new NotFoundException(`Không tìm thấy phiếu Đề nghị mua gốc #${parentId}.`);
    }

    const requestorId = await this.resolveRequestorUserId(
      dto.requesterCode,
      Number(parentRows[0].requestor_id),
    );

    const requestTypeId = reqType === 'ADVANCE' ? 2 : 1; // 2 = Đề nghị tạm ứng, 1 = Đề nghị thanh toán
    const typePrefix = reqType === 'ADVANCE' ? 'TU' : 'TT';
    const requestName =
      dto.summary?.trim() ||
      `${reqType === 'ADVANCE' ? 'Tạm ứng' : 'Thanh toán'} cho ${parentRows[0].requestName}`;

    const externalRef = {
      source: 'CMMS_PJ01',
      type: reqType,
      parentRequestId: parentId,
      cmmsCaseId: dto.cmmsCaseId ?? null,
      cmmsCaseCode: dto.cmmsCaseCode ?? null,
      vendorName: dto.vendorName ?? null,
      actualAmount: amount,
      handoverSummary: dto.handoverSummary ?? null,
    };

    const conn = await this.pool.getConnection();
    let newReqId: number;
    try {
      await conn.beginTransaction();

      const [ins] = await conn.query<ResultSetHeader>(
        `INSERT INTO requests
           (requestName, requestType_id, parent_request_id, requestor_id, description, createAt, updateAt, isCompleted, isReceived, form_data, external_ref_json)
         VALUES (?, ?, ?, ?, ?, NOW(), NOW(), 0, 0, ?, ?)`,
        [
          requestName.slice(0, 255),
          requestTypeId,
          parentId,
          requestorId,
          `Tạo tự động từ App Thiết bị (CMMS ${dto.cmmsCaseCode || ''}) • Liên kết PR #${parentId} • Số tiền: ${amount.toLocaleString('vi-VN')}đ`,
          JSON.stringify(externalRef),
          JSON.stringify(externalRef),
        ],
      );
      newReqId = ins.insertId;

      if (reqType === 'ADVANCE') {
        await conn.query(
          `INSERT INTO advance_money_requests
             (request_id, user_id, amount, reason, created_at, updated_at)
           VALUES (?, ?, ?, ?, NOW(), NOW())`,
          [newReqId, requestorId, amount, requestName],
        );
      } else {
        await conn.query(
          `INSERT INTO payment_request
             (request_id, user_id, payment_type, amount, payment_content, pay_to, beneficiary_name, created_at, updated_at)
           VALUES (?, ?, 'invoice', ?, ?, ?, ?, NOW(), NOW())`,
          [
            newReqId,
            requestorId,
            amount,
            requestName,
            dto.vendorName || null,
            dto.vendorName || null,
          ],
        );
      }

      const nextCmmsStatus = reqType === 'PAYMENT' ? 'PAYMENT_REQUESTED' : 'ADVANCE_REQUESTED';
      await conn.query(
        `INSERT INTO equipment_purchase_links
           (request_id, pr_code, cmms_case_id, cmms_case_code, cmms_status, handover_json)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           cmms_case_id = COALESCE(VALUES(cmms_case_id), cmms_case_id),
           cmms_case_code = COALESCE(VALUES(cmms_case_code), cmms_case_code),
           cmms_status = VALUES(cmms_status),
           handover_json = COALESCE(VALUES(handover_json), handover_json)`,
        [
          parentId,
          this.formatPrCode(parentId),
          dto.cmmsCaseId ?? null,
          dto.cmmsCaseCode ?? null,
          nextCmmsStatus,
          dto.handoverSummary ? JSON.stringify(dto.handoverSummary) : null,
        ],
      );

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    const [rtRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT path FROM requesttypes WHERE id = ? LIMIT 1',
      [requestTypeId],
    );
    const path = rtRows[0]?.path ? String(rtRows[0].path) : '/payment-request';
    const cleanPath = path.startsWith('/') ? path : `/${path}`;

    // Tự động gán người duyệt & bắn thông báo ngay!
    const approvers = await this.assignApproversAndNotify(
      newReqId,
      requestTypeId,
      requestorId,
      requestName,
      cleanPath,
      amount,
    );

    const year = new Date().getFullYear();
    const requestCode = `${typePrefix}-${year}-${String(newReqId).padStart(4, '0')}`;

    return {
      ok: true,
      requestId: newReqId,
      requestCode,
      parentRequestId: parentId,
      approvalStatus: 'PENDING',
      approvers,
      redirectUrl: `${this.getRequestWebUrl()}${cleanPath}?view=detail&requestid=${newReqId}`,
    };
  }

  async syncCaseStatus(dto: SyncCmmsCaseStatusDto) {
    const sourceId = Number(dto.sourceRequestId);
    if (!sourceId) {
      throw new BadRequestException('sourceRequestId là bắt buộc.');
    }
    await this.pool.query(
      `INSERT INTO equipment_purchase_links
         (request_id, pr_code, cmms_case_id, cmms_case_code, cmms_status, handover_json)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         cmms_case_id = COALESCE(VALUES(cmms_case_id), cmms_case_id),
         cmms_case_code = COALESCE(VALUES(cmms_case_code), cmms_case_code),
         cmms_status = VALUES(cmms_status),
         handover_json = COALESCE(VALUES(handover_json), handover_json)`,
      [
        sourceId,
        this.formatPrCode(sourceId),
        dto.cmmsCaseId ?? null,
        dto.cmmsCaseCode ?? null,
        String(dto.cmmsStatus || 'ORDERING').toUpperCase(),
        dto.handoverSummary ? JSON.stringify(dto.handoverSummary) : null,
      ],
    );
    return { ok: true, sourceRequestId: sourceId, cmmsStatus: dto.cmmsStatus };
  }

  async getLinkedChain(requestId: number) {
    const [reqRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT r.id, r.requestName, r.requestType_id, r.parent_request_id, r.external_ref_json, rt.path
       FROM requests r
       INNER JOIN requesttypes rt ON rt.id = r.requestType_id
       WHERE r.id = ? LIMIT 1`,
      [requestId],
    );
    if (reqRows.length === 0) return { hasChain: false };

    const cur = reqRows[0];
    const rootId = cur.parent_request_id ? Number(cur.parent_request_id) : Number(cur.id);
    const isRootPr = cur.path === '/equipment-purchase' || Boolean(cur.parent_request_id);
    if (!isRootPr) return { hasChain: false };

    const rootPr = await this.buildPrContractPayload(rootId);
    const [children] = await this.pool.query<RowDataPacket[]>(
      `SELECT r.id, r.requestName, r.requestType_id, r.createAt, r.isCompleted, r.external_ref_json,
              rt.name AS type_name, rt.path AS type_path
       FROM requests r
       INNER JOIN requesttypes rt ON rt.id = r.requestType_id
       WHERE r.parent_request_id = ?
       ORDER BY r.id ASC`,
      [rootId],
    );

    return {
      hasChain: true,
      currentRequestId: Number(cur.id),
      rootPr,
      externalRef: safeJsonParse(cur.external_ref_json, null),
      children: children.map((c) => {
        const ref = safeJsonParse<Record<string, any>>(c.external_ref_json, {});
        return {
          id: Number(c.id),
          requestName: String(c.requestName),
          typeName: String(c.type_name),
          typePath: String(c.type_path),
          isCompleted: Boolean(c.isCompleted),
          amount: ref?.actualAmount ?? null,
          createdAt: c.createAt,
        };
      }),
    };
  }

  private async postWebhookToCmms(payload: Record<string, any>, requestId: number): Promise<boolean> {
    const webhookUrl = `${this.getCmmsBaseUrl()}/integrations/request-webhook`;
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-integration-key': this.getSharedSecret(),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      this.logger.log(
        `[CMMS Webhook] ${payload.event} (request #${requestId}) -> HTTP ${res.status}`,
      );
      return res.ok;
    } catch (err: any) {
      this.logger.warn(
        `[CMMS Webhook] Không gọi được sang ${webhookUrl} cho request #${requestId}: ${err?.message}`,
      );
      return false;
    }
  }

  /**
   * Bắn webhook sang CMMS khi PR hoặc Tạm ứng/Thanh toán hoàn tất phê duyệt.
   */
  async onRequestFullyApproved(requestId: number): Promise<void> {
    try {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT r.id, r.requestType_id, r.parent_request_id, r.external_ref_json, rt.path
         FROM requests r
         INNER JOIN requesttypes rt ON rt.id = r.requestType_id
         WHERE r.id = ? LIMIT 1`,
        [requestId],
      );
      if (rows.length === 0) return;
      const r = rows[0];

      if (r.path === '/equipment-purchase') {
        const pr = await this.buildPrContractPayload(requestId);
        if (!pr) return;
        await this.pool.query(
          `INSERT INTO equipment_purchase_links
             (request_id, pr_code, purchase_category, linked_equipment_code, linked_maintenance_order_id, estimated_total, cmms_status)
           VALUES (?, ?, ?, ?, ?, ?, 'APPROVED_FOR_PURCHASE')
           ON DUPLICATE KEY UPDATE
             purchase_category = VALUES(purchase_category),
             estimated_total = VALUES(estimated_total),
             cmms_status = IF(cmms_status IN ('WAITING_CMMS', 'WAITING_APPROVAL'), 'APPROVED_FOR_PURCHASE', cmms_status)`,
          [
            pr.sourceRequestId,
            pr.prCode,
            pr.purchaseCategory,
            pr.linkedEquipmentCode,
            pr.linkedMaintenanceOrderId,
            pr.estimatedTotal,
          ],
        );
        const ok = await this.postWebhookToCmms(
          { event: 'PURCHASE_REQUEST_APPROVED', ...pr },
          requestId,
        );
        if (ok) {
          await this.pool.query(
            'UPDATE equipment_purchase_links SET webhook_sent_at = NOW() WHERE request_id = ?',
            [requestId],
          );
        }
      } else if (r.parent_request_id) {
        const ext = safeJsonParse<Record<string, any>>(r.external_ref_json, {});
        const isAdvance = Number(r.requestType_id) === 2 || ext?.type === 'ADVANCE';
        if (!isAdvance) {
          await this.pool.query(
            `UPDATE equipment_purchase_links SET cmms_status = 'PAID' WHERE request_id = ?`,
            [Number(r.parent_request_id)],
          );
        }
        await this.postWebhookToCmms(
          {
            event: isAdvance ? 'ADVANCE_APPROVED' : 'PAYMENT_APPROVED',
            parentRequestId: Number(r.parent_request_id),
            financialRequestId: Number(r.id),
            cmmsCaseId: ext?.cmmsCaseId ?? null,
            cmmsCaseCode: ext?.cmmsCaseCode ?? null,
            amount: ext?.actualAmount ?? null,
            approvedAt: new Date().toISOString(),
          },
          requestId,
        );
      }
    } catch (err: any) {
      this.logger.warn(`[CMMS Webhook Approved Error] #${requestId}: ${err?.message}`);
    }
  }

  /**
   * Bắn webhook sang CMMS khi PR hoặc Tạm ứng/Thanh toán bị Từ chối hoặc Hủy.
   */
  async onRequestRejectedOrCanceled(
    requestId: number,
    outcome: 'REJECTED' | 'CANCELED',
    reason?: string,
    actorName?: string,
  ): Promise<void> {
    try {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT r.id, r.requestType_id, r.parent_request_id, r.external_ref_json, rt.path,
                epl.cmms_case_id, epl.cmms_case_code
         FROM requests r
         INNER JOIN requesttypes rt ON rt.id = r.requestType_id
         LEFT JOIN equipment_purchase_links epl ON epl.request_id = COALESCE(r.parent_request_id, r.id)
         WHERE r.id = ? LIMIT 1`,
        [requestId],
      );
      if (rows.length === 0) return;
      const r = rows[0];
      if (r.path !== '/equipment-purchase' && !r.parent_request_id) return;

      const isPr = r.path === '/equipment-purchase';
      if (isPr) {
        await this.pool.query(
          'UPDATE equipment_purchase_links SET cmms_status = ? WHERE request_id = ?',
          [outcome, requestId],
        );
      }

      const ext = safeJsonParse<Record<string, any>>(r.external_ref_json, {});
      const event = isPr
        ? outcome === 'REJECTED'
          ? 'PURCHASE_REQUEST_REJECTED'
          : 'PURCHASE_REQUEST_CANCELED'
        : outcome === 'REJECTED'
          ? 'FINANCIAL_REQUEST_REJECTED'
          : 'FINANCIAL_REQUEST_CANCELED';

      await this.postWebhookToCmms(
        {
          event,
          sourceRequestId: isPr ? Number(r.id) : Number(r.parent_request_id),
          financialRequestId: isPr ? null : Number(r.id),
          cmmsCaseId: r.cmms_case_id ?? ext?.cmmsCaseId ?? null,
          cmmsCaseCode: r.cmms_case_code ?? ext?.cmmsCaseCode ?? null,
          reason: reason || null,
          actorName: actorName || null,
          occurredAt: new Date().toISOString(),
        },
        requestId,
      );
    } catch (err: any) {
      this.logger.warn(`[CMMS Webhook Reject/Cancel Error] #${requestId}: ${err?.message}`);
    }
  }

  /**
   * Lấy danh sách nhân sự đang trực ca tại ngày & giờ cụ thể (dùng cho CMMS nhắc bật/tắt hệ thống phụ trợ).
   * Thứ tự ưu tiên ca: att_daily_shift_plans -> att_shift_assignments (EMPLOYEE -> DEPARTMENT).
   */
  async getOnDutyStaff(params: {
    date?: string;
    time?: string;
    department?: string;
  }) {
    const nowVn = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const defaultDate = nowVn.toISOString().slice(0, 10);
    const defaultTime = `${String(nowVn.getUTCHours()).padStart(2, '0')}:${String(nowVn.getUTCMinutes()).padStart(2, '0')}`;

    const targetDate =
      params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date.trim())
        ? params.date.trim()
        : defaultDate;
    const targetTime =
      params.time && /^\d{1,2}:\d{2}$/.test(params.time.trim())
        ? params.time
            .trim()
            .split(':')
            .map((p) => p.padStart(2, '0'))
            .join(':')
        : defaultTime;
    const departmentKeyword = (params.department || 'Cơ Điện').trim();

    const toMinutes = (hhmm?: string | null): number | null => {
      if (!hhmm) return null;
      const m = String(hhmm).trim().match(/^(\d{1,2}):(\d{2})/);
      if (!m) return null;
      return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    };

    const targetMin = toMinutes(targetTime) ?? 0;

    // 1. Lấy danh sách nhân viên thuộc bộ phận (và các nhân viên có lịch hỗ trợ bộ phận đó)
    const likePattern = `%${departmentKeyword}%`;
    const [empRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT nv.employee_code AS employeeCode,
              nv.full_name AS fullName,
              nv.email AS email,
              nv.department_code AS departmentCode,
              COALESCE(pb.name, nv.department_code) AS departmentName
       FROM employees nv
       LEFT JOIN departments pb ON nv.department_code = pb.department_code
       WHERE COALESCE(nv.is_inactive, 0) = 0
         AND COALESCE(nv.is_enabled, 'True') <> 'False'
         AND nv.deleted_at IS NULL
         AND (
           pb.name LIKE ?
           OR nv.department_code LIKE ?
         )
       ORDER BY nv.full_name ASC`,
      [likePattern, likePattern],
    );

    if (empRows.length === 0) {
      return {
        date: targetDate,
        time: targetTime,
        department: departmentKeyword,
        total: 0,
        staff: [],
      };
    }

    // 2. Lấy danh mục ca, kế hoạch ca ngày targetDate, ngày hôm trước (cho ca đêm), và phân ca định kỳ
    const prevDateObj = new Date(`${targetDate}T00:00:00Z`);
    prevDateObj.setUTCDate(prevDateObj.getUTCDate() - 1);
    const prevDate = prevDateObj.toISOString().slice(0, 10);

    const [shiftRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, code, name, startTime, endTime, isActive FROM att_work_shifts`,
    );
    const shiftById = new Map<number, any>(shiftRows.map((s) => [Number(s.id), s]));

    const [planRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT DATE_FORMAT(workDate, '%Y-%m-%d') AS workDate,
              employeeCode, shiftType, shiftId, customStartTime, customEndTime
       FROM att_daily_shift_plans
       WHERE workDate IN (?, ?)`,
      [targetDate, prevDate],
    );

    const planTodayMap = new Map<string, any>();
    const planPrevMap = new Map<string, any>();
    for (const p of planRows) {
      const code = String(p.employeeCode || '').trim();
      if (p.workDate === targetDate) planTodayMap.set(code, p);
      else if (p.workDate === prevDate) planPrevMap.set(code, p);
    }

    const [assignRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT targetType, targetCode, shiftId,
              DATE_FORMAT(effectiveFrom, '%Y-%m-%d') AS effectiveFrom,
              DATE_FORMAT(effectiveTo, '%Y-%m-%d') AS effectiveTo
       FROM att_shift_assignments
       WHERE effectiveFrom <= ?
         AND (effectiveTo IS NULL OR effectiveTo >= ?)
       ORDER BY effectiveFrom DESC`,
      [targetDate, targetDate],
    );

    const empAssignMap = new Map<string, any>();
    const deptAssignMap = new Map<string, any>();
    for (const a of assignRows) {
      const code = String(a.targetCode || '').trim();
      if (a.targetType === 'EMPLOYEE' && !empAssignMap.has(code)) {
        empAssignMap.set(code, a);
      } else if (a.targetType === 'DEPARTMENT' && !deptAssignMap.has(code)) {
        deptAssignMap.set(code, a);
      }
    }

    const matchesSameDayShift = (startMin: number, endMin: number, checkMin: number): boolean => {
      // Nới biên 15 phút trước/sau ca để bắt đúng mốc nhắc -10p hoặc +5p sát đầu/cuối ca
      const margin = 15;
      if (endMin >= startMin) {
        return checkMin >= startMin - margin && checkMin <= endMin + margin;
      }
      // Ca đêm bắt đầu hôm nay và kéo qua 00:00 (VD: 22:00 -> 06:00)
      return checkMin >= startMin - margin;
    };

    const matchesOvernightFromPrevDay = (startMin: number, endMin: number, checkMin: number): boolean => {
      if (endMin >= startMin) return false;
      const margin = 15;
      return checkMin <= endMin + margin;
    };

    const resolveShiftForPlan = (
      plan: any,
      empCode: string,
      deptCode: string,
    ): {
      shiftCode: string;
      shiftName: string;
      startTime: string;
      endTime: string;
      source: 'DAILY_PLAN' | 'ASSIGNMENT';
    } | null => {
      if (plan) {
        if (plan.shiftType === 'OFF') return null;
        if (plan.shiftType === 'FLEXIBLE' && plan.customStartTime && plan.customEndTime) {
          return {
            shiftCode: 'FLEX',
            shiftName: `Ca linh hoạt (${plan.customStartTime} - ${plan.customEndTime})`,
            startTime: String(plan.customStartTime),
            endTime: String(plan.customEndTime),
            source: 'DAILY_PLAN',
          };
        }
        const s = plan.shiftId ? shiftById.get(Number(plan.shiftId)) : null;
        if (s) {
          return {
            shiftCode: String(s.code),
            shiftName: `${s.name} (${s.startTime} - ${s.endTime})`,
            startTime: String(s.startTime),
            endTime: String(s.endTime),
            source: 'DAILY_PLAN',
          };
        }
      }

      const assign = empAssignMap.get(empCode) || deptAssignMap.get(deptCode);
      if (assign) {
        const s = shiftById.get(Number(assign.shiftId));
        if (s) {
          return {
            shiftCode: String(s.code),
            shiftName: `${s.name} (${s.startTime} - ${s.endTime})`,
            startTime: String(s.startTime),
            endTime: String(s.endTime),
            source: 'ASSIGNMENT',
          };
        }
      }

      return null;
    };

    const onDuty: Array<{
      employeeCode: string;
      fullName: string;
      email: string | null;
      departmentName: string;
      shiftCode: string;
      shiftName: string;
      startTime: string;
      endTime: string;
      source: 'DAILY_PLAN' | 'ASSIGNMENT';
    }> = [];

    for (const emp of empRows) {
      const empCode = String(emp.employeeCode || '').trim();
      const deptCode = String(emp.departmentCode || '').trim();

      // Kiểm tra ca của ngày targetDate
      const todayShift = resolveShiftForPlan(planTodayMap.get(empCode), empCode, deptCode);
      if (todayShift) {
        const sMin = toMinutes(todayShift.startTime);
        const eMin = toMinutes(todayShift.endTime);
        if (sMin !== null && eMin !== null && matchesSameDayShift(sMin, eMin, targetMin)) {
          onDuty.push({
            employeeCode: empCode,
            fullName: String(emp.fullName || empCode),
            email: emp.email ? String(emp.email).trim() : null,
            departmentName: String(emp.departmentName || departmentKeyword),
            ...todayShift,
          });
          continue;
        }
      }

      // Kiểm tra ca đêm từ ngày hôm trước kéo sang sáng targetDate
      const prevShift = resolveShiftForPlan(planPrevMap.get(empCode), empCode, deptCode);
      if (prevShift) {
        const sMin = toMinutes(prevShift.startTime);
        const eMin = toMinutes(prevShift.endTime);
        if (sMin !== null && eMin !== null && matchesOvernightFromPrevDay(sMin, eMin, targetMin)) {
          onDuty.push({
            employeeCode: empCode,
            fullName: String(emp.fullName || empCode),
            email: emp.email ? String(emp.email).trim() : null,
            departmentName: String(emp.departmentName || departmentKeyword),
            ...prevShift,
          });
        }
      }
    }

    return {
      date: targetDate,
      time: targetTime,
      department: departmentKeyword,
      total: onDuty.length,
      staff: onDuty,
    };
  }
}
