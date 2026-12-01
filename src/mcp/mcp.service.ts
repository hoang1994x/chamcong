import { Injectable } from '@nestjs/common';
import { AttendanceQueryService } from '../attendance/services/attendance-query.service';
import { AttendanceSummaryService } from '../attendance/services/attendance-summary.service';
import { AttendanceSyncService } from '../attendance/services/attendance-sync.service';
import { HrmIntegrationService } from '../hrm/services/hrm-integration.service';
import { MealService } from '../meal/services/meal.service';
import { McpAuthContext } from './mcp-oauth.service';

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, any>;
}

interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, any>;
}

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-03-26', '2024-11-05'];

@Injectable()
export class McpService {
  constructor(
    private readonly summaryService: AttendanceSummaryService,
    private readonly queryService: AttendanceQueryService,
    private readonly syncService: AttendanceSyncService,
    private readonly hrmService: HrmIntegrationService,
    private readonly mealService: MealService,
  ) {}

  private hasPermission(ctx: McpAuthContext, moduleKey: string): boolean {
    if (ctx.user.role === 'admin') return true;
    const perm = ctx.permissions?.[moduleKey];
    if (perm && typeof perm.view === 'boolean') {
      return perm.view;
    }
    if (moduleKey.startsWith('my_')) return true;
    return ctx.dataScope !== 'self';
  }

  private getUserAllowedDepartments(ctx: McpAuthContext): string[] {
    const set = new Set<string>();
    const main = (ctx.user.departmentName || '').trim();
    if (main && main !== 'Chưa phân bổ') set.add(main);
    for (const d of ctx.user.allowedDepartments || []) {
      const clean = String(d || '').trim();
      if (clean) set.add(clean);
    }
    return Array.from(set);
  }

  private getAllowedDepartment(ctx: McpAuthContext, requestedDept?: string): string | undefined {
    const req = requestedDept?.trim();
    if (ctx.dataScope === 'all') {
      return req || undefined;
    }
    if (ctx.dataScope === 'department') {
      const allowed = this.getUserAllowedDepartments(ctx);
      if (req && allowed.some((d) => d.toLowerCase() === req.toLowerCase())) {
        return req;
      }
      if (allowed.length === 1) return allowed[0];
      return undefined;
    }
    return undefined;
  }

  private filterRowsByScope<T extends Record<string, any>>(
    rows: T[],
    ctx: McpAuthContext,
  ): T[] {
    if (!Array.isArray(rows)) return [];
    if (ctx.dataScope === 'all') return rows;
    if (ctx.dataScope === 'department') {
      const allowedLower = new Set(
        this.getUserAllowedDepartments(ctx).map((d) => d.toLowerCase()),
      );
      if (allowedLower.size === 0) return rows.filter((r) => this.isSelfRow(r, ctx));
      return rows.filter(
        (r) =>
          allowedLower.has(
            String(r.departmentName || r.department || r.TenPhongBan || '')
              .trim()
              .toLowerCase(),
          ) || this.isSelfRow(r, ctx),
      );
    }
    return rows.filter((r) => this.isSelfRow(r, ctx));
  }

  private isSelfRow(row: Record<string, any>, ctx: McpAuthContext): boolean {
    const code = String(row.employeeCode || row.MaNhanVien || '').trim();
    const mcc = Number(row.machineUserId || row.MaChamCong || 0);
    return (
      (ctx.user.employeeCode && code === ctx.user.employeeCode) ||
      (ctx.user.machineUserId != null && mcc > 0 && mcc === ctx.user.machineUserId)
    );
  }

  getToolDefinitions(ctx: McpAuthContext): McpToolDefinition[] {
    const tools: McpToolDefinition[] = [
      {
        name: 'get_my_profile',
        description:
          'Xem thông tin tài khoản, mã nhân viên, phòng ban, vai trò và phạm vi dữ liệu của người dùng đang kết nối MCP.',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'get_my_attendance',
        description:
          'Tra cứu bảng chấm công cá nhân theo tháng (công chuẩn, ngày đi làm, đi muộn, về sớm, giờ tăng ca).',
        inputSchema: {
          type: 'object',
          properties: {
            month: {
              type: 'string',
              description: 'Tháng cần xem theo định dạng YYYY-MM (mặc định tháng hiện tại).',
            },
          },
        },
      },
      {
        name: 'get_daily_attendance',
        description:
          'Tra cứu bảng chấm công theo ngày (giờ vào/ra, trạng thái đi làm/vắng/đi muộn). Tự động lọc theo phân quyền người dùng.',
        inputSchema: {
          type: 'object',
          properties: {
            date: {
              type: 'string',
              description: 'Ngày cần xem theo định dạng YYYY-MM-DD (mặc định hôm nay).',
            },
            department: {
              type: 'string',
              description: 'Tên phòng ban cần lọc (tùy chọn).',
            },
            search: {
              type: 'string',
              description: 'Từ khóa tìm theo mã NV hoặc họ tên (tùy chọn).',
            },
            limit: {
              type: 'number',
              description: 'Số dòng tối đa trả về (mặc định 50, tối đa 200).',
            },
          },
        },
      },
      {
        name: 'get_monthly_attendance',
        description:
          'Tra cứu tổng hợp công, giờ làm, đi muộn, về sớm và tăng ca theo tháng. Tự động lọc theo phân quyền người dùng.',
        inputSchema: {
          type: 'object',
          properties: {
            month: {
              type: 'string',
              description: 'Tháng cần xem theo định dạng YYYY-MM (mặc định tháng hiện tại).',
            },
            department: {
              type: 'string',
              description: 'Tên phòng ban cần lọc (tùy chọn).',
            },
            search: {
              type: 'string',
              description: 'Tìm theo mã NV hoặc họ tên (tùy chọn).',
            },
            limit: {
              type: 'number',
              description: 'Số nhân viên tối đa trả về (mặc định 50, tối đa 200).',
            },
          },
        },
      },
      {
        name: 'get_attendance_logs',
        description:
          'Tra cứu nhật ký quẹt thẻ thô (raw punch logs) từ máy chấm công hoặc chấm công di động.',
        inputSchema: {
          type: 'object',
          properties: {
            employeeCode: {
              type: 'string',
              description: 'Mã nhân viên hoặc mã máy chấm công (tùy chọn).',
            },
            fromDate: {
              type: 'string',
              description: 'Từ ngày YYYY-MM-DD (tùy chọn).',
            },
            toDate: {
              type: 'string',
              description: 'Đến ngày YYYY-MM-DD (tùy chọn).',
            },
            limit: {
              type: 'number',
              description: 'Số bản ghi tối đa (mặc định 50, tối đa 200).',
            },
          },
        },
      },
      {
        name: 'list_employees',
        description:
          'Tra cứu danh sách nhân sự trong hệ thống chấm công (mã NV, mã máy chấm công, họ tên, phòng ban, chức vụ).',
        inputSchema: {
          type: 'object',
          properties: {
            search: { type: 'string', description: 'Tìm theo mã NV hoặc tên.' },
            department: { type: 'string', description: 'Lọc theo tên phòng ban.' },
            limit: { type: 'number', description: 'Số lượng tối đa (mặc định 50, tối đa 200).' },
          },
        },
      },
      {
        name: 'list_departments',
        description: 'Lấy danh sách phòng ban hiện có trong hệ thống.',
        inputSchema: { type: 'object', properties: {} },
      },
    ];

    if (this.hasPermission(ctx, 'meal') || ctx.dataScope !== 'self') {
      tools.push({
        name: 'get_meal_summary',
        description:
          'Tra cứu thống kê suất ăn theo tháng và phòng ban (tổng suất, ăn trưa/tối, báo cắt).',
        inputSchema: {
          type: 'object',
          properties: {
            year: { type: 'number', description: 'Năm (mặc định năm hiện tại).' },
            month: { type: 'number', description: 'Tháng 1-12 (mặc định tháng hiện tại).' },
            department: { type: 'string', description: 'Tên phòng ban (tùy chọn).' },
          },
        },
      });
    }

    if (ctx.user.role === 'admin' || ctx.user.role === 'hr' || this.hasPermission(ctx, 'settings')) {
      tools.push({
        name: 'check_device_status',
        description: 'Kiểm tra trạng thái kết nối TCP tới máy chấm công mặc định.',
        inputSchema: { type: 'object', properties: {} },
      });
    }

    return tools;
  }

  async handleJsonRpc(
    req: JsonRpcRequest,
    ctx: McpAuthContext,
  ): Promise<Record<string, any> | null> {
    const id = req.id ?? null;
    const method = req.method;

    // Notifications (no id) return null -> HTTP 202 Accepted
    if (method === 'notifications/initialized' || id === undefined) {
      return null;
    }

    try {
      if (method === 'initialize') {
        const requestedVersion = String(req.params?.protocolVersion || '2025-03-26');
        const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion)
          ? requestedVersion
          : '2025-03-26';
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion,
            capabilities: {
              tools: { listChanged: false },
            },
            serverInfo: {
              name: 'dkpharma-attendance-mcp',
              version: '2.0.0',
            },
          },
        };
      }

      if (method === 'ping') {
        return { jsonrpc: '2.0', id, result: {} };
      }

      if (method === 'tools/list') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            tools: this.getToolDefinitions(ctx),
          },
        };
      }

      if (method === 'tools/call') {
        const toolName = String(req.params?.name || '');
        const args = (req.params?.arguments || {}) as Record<string, any>;
        const data = await this.executeTool(toolName, args, ctx);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(data, null, 2),
              },
            ],
            isError: false,
          },
        };
      }

      return {
        jsonrpc: '2.0',
        id,
        error: {
          code: -32601,
          message: `Method not found: ${method}`,
        },
      };
    } catch (err: any) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                error: err?.message || 'Lỗi khi thực thi công cụ MCP.',
              }),
            },
          ],
          isError: true,
        },
      };
    }
  }

  private async executeTool(
    name: string,
    args: Record<string, any>,
    ctx: McpAuthContext,
  ): Promise<any> {
    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const clampLimit = (v: any) => Math.min(Math.max(Number(v) || 50, 1), 200);

    switch (name) {
      case 'get_my_profile': {
        return {
          employeeCode: ctx.user.employeeCode,
          machineUserId: ctx.user.machineUserId,
          employeeName: ctx.user.employeeName,
          departmentName: ctx.user.departmentName,
          allowedDepartments: this.getUserAllowedDepartments(ctx),
          title: ctx.user.title,
          role: ctx.user.role,
          dataScope: ctx.dataScope,
          authMethod: ctx.authMethod,
        };
      }

      case 'get_my_attendance': {
        const month = String(args.month || defaultMonth).trim();
        const monthly: any = await this.summaryService.getMonthlySummary(month);
        const rows = Array.isArray(monthly?.records)
          ? monthly.records
          : Array.isArray(monthly?.employees)
            ? monthly.employees
            : [];
        const mine = rows.find((r: any) => this.isSelfRow(r, ctx)) || null;
        return {
          month: monthly?.month || month,
          employee: mine,
        };
      }

      case 'get_daily_attendance': {
        const date = args.date ? String(args.date).trim() : undefined;
        const daily: any = await this.summaryService.getDailySummary(date);
        const rawRows: any[] = Array.isArray(daily?.records)
          ? daily.records
          : Array.isArray(daily?.employees)
            ? daily.employees
            : [];
        let rows = this.filterRowsByScope(rawRows, ctx);

        const deptFilter = args.department ? String(args.department).trim().toLowerCase() : '';
        if (deptFilter) {
          rows = rows.filter((r) =>
            String(r.departmentName || r.department || '').toLowerCase().includes(deptFilter),
          );
        }
        const search = args.search ? String(args.search).trim().toLowerCase() : '';
        if (search) {
          rows = rows.filter(
            (r) =>
              String(r.employeeCode || '').toLowerCase().includes(search) ||
              String(r.employeeName || '').toLowerCase().includes(search),
          );
        }

        const limit = clampLimit(args.limit);
        return {
          date: daily?.date || date,
          summary: daily?.summary || null,
          totalMatched: rows.length,
          returned: Math.min(rows.length, limit),
          employees: rows.slice(0, limit),
        };
      }

      case 'get_monthly_attendance': {
        const month = String(args.month || defaultMonth).trim();
        const monthly: any = await this.summaryService.getMonthlySummary(month);
        const rawRows: any[] = Array.isArray(monthly?.records)
          ? monthly.records
          : Array.isArray(monthly?.employees)
            ? monthly.employees
            : [];
        let rows = this.filterRowsByScope(rawRows, ctx);

        const deptFilter = args.department ? String(args.department).trim().toLowerCase() : '';
        if (deptFilter) {
          rows = rows.filter((r) =>
            String(r.departmentName || r.department || '').toLowerCase().includes(deptFilter),
          );
        }
        const search = args.search ? String(args.search).trim().toLowerCase() : '';
        if (search) {
          rows = rows.filter(
            (r) =>
              String(r.employeeCode || '').toLowerCase().includes(search) ||
              String(r.employeeName || '').toLowerCase().includes(search),
          );
        }

        const limit = clampLimit(args.limit);
        return {
          month: monthly?.month || month,
          summary: monthly?.summary || null,
          totalMatched: rows.length,
          returned: Math.min(rows.length, limit),
          employees: rows.slice(0, limit).map((r) => ({
            employeeCode: r.employeeCode,
            machineUserId: r.machineUserId,
            employeeName: r.employeeName,
            departmentName: r.departmentName,
            totalWorkDays: r.totalWorkDays,
            totalWorkHours: r.totalWorkHours,
            lateCount: r.lateCount ?? r.lateDays,
            earlyLeaveCount: r.earlyLeaveCount ?? r.earlyLeaveDays,
            otHours: r.totalApprovedOtHours ?? r.otHours,
            leaveDays: r.totalLeaveDays ?? r.leaveDays,
          })),
        };
      }

      case 'get_attendance_logs': {
        const limit = clampLimit(args.limit);
        const empCode =
          ctx.dataScope === 'self'
            ? ctx.user.employeeCode
            : args.employeeCode
              ? String(args.employeeCode).trim()
              : undefined;

        const logs = await this.queryService.list({
          employeeCode: empCode,
          from: args.fromDate ? `${String(args.fromDate).trim()} 00:00:00` : undefined,
          to: args.toDate ? `${String(args.toDate).trim()} 23:59:59` : undefined,
          limit,
          offset: 0,
        } as any);

        const scoped =
          ctx.dataScope === 'all' ? logs : this.filterRowsByScope(logs as any[], ctx);
        return {
          totalReturned: scoped.length,
          logs: scoped.slice(0, limit),
        };
      }

      case 'list_employees': {
        const limit = clampLimit(args.limit);
        const res: any = await this.hrmService.listEmployees({
          search: args.search ? String(args.search).trim() : undefined,
          department: this.getAllowedDepartment(ctx, args.department),
        });
        const rawList: any[] = Array.isArray(res) ? res : res?.employees || res?.data || [];
        const scoped = this.filterRowsByScope(rawList, ctx);
        return {
          totalMatched: scoped.length,
          returned: Math.min(scoped.length, limit),
          employees: scoped.slice(0, limit),
        };
      }

      case 'list_departments': {
        return this.hrmService.listDepartments();
      }

      case 'get_meal_summary': {
        if (!this.hasPermission(ctx, 'meal') && ctx.dataScope === 'self') {
          throw new Error('Bạn không có quyền xem thống kê suất ăn.');
        }
        const year = Number(args.year) || now.getFullYear();
        const month = Number(args.month) || now.getMonth() + 1;
        const dept = this.getAllowedDepartment(ctx, args.department);
        const report: any = await this.mealService.getMonthlyReport(year, month, dept);
        const scopedEmps = this.filterRowsByScope(
          Array.isArray(report?.employees) ? report.employees : [],
          ctx,
        );
        return {
          year,
          month,
          department: dept || (ctx.dataScope === 'department' ? this.getUserAllowedDepartments(ctx).join(', ') : 'Tất cả'),
          summary: report?.summary || null,
          totalEmployees: scopedEmps.length,
          employees: scopedEmps.slice(0, 100),
        };
      }

      case 'check_device_status': {
        if (ctx.user.role !== 'admin' && ctx.user.role !== 'hr' && !this.hasPermission(ctx, 'settings')) {
          throw new Error('Bạn không có quyền kiểm tra trạng thái máy chấm công.');
        }
        return this.syncService.checkDefaultDevice();
      }

      default:
        throw new Error(`Tool không tồn tại: ${name}`);
    }
  }
}
