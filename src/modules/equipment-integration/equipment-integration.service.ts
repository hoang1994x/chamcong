import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { MYSQL_POOL } from '../../database/mysql/mysql-pool.module';

export interface CmmsHandoverSummary {
  handoverDate?: string;
  handoverCode?: string;
  createdEquipmentCodes?: string[];
  inventoryReceiptCode?: string | null;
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
    return (
      process.env.EQUIPMENT_INTEGRATION_SECRET?.trim() ||
      'dkpharma_req_cmms_sync_2026'
    );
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
    if (!key || String(key).trim() !== expected) {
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
         u.employee_code AS requester_code,
         u.name AS requester_name,
         u.department AS requester_department,
         rs.isCanceled,
         rs.isBlocked,
         epl.pr_code,
         epl.cmms_case_id,
         epl.cmms_case_code,
         epl.cmms_status,
         epl.handover_json
       FROM requests r
       INNER JOIN requesttypes rt ON rt.id = r.requestType_id
       LEFT JOIN users u ON u.id = r.requestor_id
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
      `SELECT status, updateAt FROM request_approvers WHERE request_id = ?`,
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
      cmmsCaseId: r.cmms_case_id != null ? Number(r.cmms_case_id) : null,
      cmmsCaseCode: r.cmms_case_code ? String(r.cmms_case_code) : null,
      cmmsStatus: r.cmms_status ? String(r.cmms_status) : 'WAITING_CMMS',
      handoverSummary: safeJsonParse<CmmsHandoverSummary | null>(r.handover_json, null),
      requestUrl: `${this.getRequestWebUrl()}/equipment-purchase?view=detail&requestid=${r.id}`,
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
   * gắn trực tiếp vào parent_request_id (PR gốc) + biên bản nghiệm thu bàn giao.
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

    let requestorId = Number(parentRows[0].requestor_id);
    if (dto.requesterCode) {
      const [uRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT id FROM users
         WHERE employee_code COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci
         LIMIT 1`,
        [String(dto.requesterCode).trim()],
      );
      if (uRows[0]?.id) requestorId = Number(uRows[0].id);
    }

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
      const newReqId = ins.insertId;

      if (reqType === 'ADVANCE') {
        await conn.query(
          `INSERT INTO advance_money_requests
             (request_id, amount, reason, created_at, updated_at)
           VALUES (?, ?, ?, NOW(), NOW())`,
          [newReqId, amount, requestName],
        ).catch(() => {
          // Bỏ qua nếu schema bảng phụ khác cột; dữ liệu đầy đủ đã nằm trên form_data & external_ref_json
        });
      } else {
        await conn.query(
          `INSERT INTO payment_request
             (request_id, total_amount, content, beneficiary, created_at, updated_at)
           VALUES (?, ?, ?, ?, NOW(), NOW())`,
          [newReqId, amount, requestName, dto.vendorName || null],
        ).catch(() => {});
      }

      // Cập nhật bảng liên kết PR <-> CMMS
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

      const [rtRows] = await this.pool.query<RowDataPacket[]>(
        'SELECT path FROM requesttypes WHERE id = ? LIMIT 1',
        [requestTypeId],
      );
      const path = rtRows[0]?.path ? String(rtRows[0].path) : '/payment-request';
      const cleanPath = path.startsWith('/') ? path : `/${path}`;
      const year = new Date().getFullYear();
      const requestCode = `${typePrefix}-${year}-${String(newReqId).padStart(4, '0')}`;

      return {
        ok: true,
        requestId: newReqId,
        requestCode,
        parentRequestId: parentId,
        redirectUrl: `${this.getRequestWebUrl()}${cleanPath}?view=detail&requestid=${newReqId}`,
      };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  /**
   * CMMS cập nhật tiến độ mua sắm / bàn giao về DK Request để hiển thị cho Kế toán & BGĐ
   */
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

  /**
   * Trả về chuỗi liên kết đầy đủ (PR gốc -> CMMS Case -> Tạm ứng -> Thanh toán) cho giao diện Chi tiết Request
   */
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

  /**
   * Webhook bắn sang CMMS (IDE 2) khi PR hoặc Tạm ứng/Thanh toán liên kết hoàn tất phê duyệt.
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

      const webhookUrl = `${this.getCmmsBaseUrl()}/integrations/request-webhook`;
      let payload: Record<string, any> | null = null;

      if (r.path === '/equipment-purchase') {
        const pr = await this.buildPrContractPayload(requestId);
        if (!pr) return;
        await this.pool.query(
          `INSERT INTO equipment_purchase_links
             (request_id, pr_code, purchase_category, linked_equipment_code, linked_maintenance_order_id, estimated_total, cmms_status)
           VALUES (?, ?, ?, ?, ?, ?, 'WAITING_CMMS')
           ON DUPLICATE KEY UPDATE
             purchase_category = VALUES(purchase_category),
             estimated_total = VALUES(estimated_total)`,
          [
            pr.sourceRequestId,
            pr.prCode,
            pr.purchaseCategory,
            pr.linkedEquipmentCode,
            pr.linkedMaintenanceOrderId,
            pr.estimatedTotal,
          ],
        );
        payload = { event: 'PURCHASE_REQUEST_APPROVED', ...pr };
      } else if (r.parent_request_id) {
        const ext = safeJsonParse<Record<string, any>>(r.external_ref_json, {});
        const isAdvance = Number(r.requestType_id) === 2 || ext?.type === 'ADVANCE';
        payload = {
          event: isAdvance ? 'ADVANCE_APPROVED' : 'PAYMENT_APPROVED',
          parentRequestId: Number(r.parent_request_id),
          financialRequestId: Number(r.id),
          cmmsCaseId: ext?.cmmsCaseId ?? null,
          cmmsCaseCode: ext?.cmmsCaseCode ?? null,
          amount: ext?.actualAmount ?? null,
          approvedAt: new Date().toISOString(),
        };
        if (!isAdvance) {
          await this.pool.query(
            `UPDATE equipment_purchase_links SET cmms_status = 'PAID' WHERE request_id = ?`,
            [Number(r.parent_request_id)],
          );
        }
      }

      if (!payload) return;

      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-integration-key': this.getSharedSecret(),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok && r.path === '/equipment-purchase') {
        await this.pool.query(
          'UPDATE equipment_purchase_links SET webhook_sent_at = NOW() WHERE request_id = ?',
          [requestId],
        );
      }
      this.logger.log(
        `[CMMS Webhook] ${payload.event} (request #${requestId}) -> HTTP ${res.status}`,
      );
    } catch (err: any) {
      this.logger.warn(
        `[CMMS Webhook] Không thể gọi sang ${this.getCmmsBaseUrl()} cho request #${requestId} (CMMS có thể đang tắt, có thể đồng bộ lại bằng Pull API): ${err?.message}`,
      );
    }
  }
}
