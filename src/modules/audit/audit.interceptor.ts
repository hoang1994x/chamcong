import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditService } from './audit.service';

const SENSITIVE_KEYS = new Set([
  'password',
  'passWord',
  'newPassword',
  'newPassWord',
  'oldPassword',
  'token',
  'accessToken',
  'refreshToken',
]);

function sanitizePayload(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.slice(0, 20).map(sanitizePayload);
  const cleaned: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k)) {
      cleaned[k] = '***REDACTED***';
    } else if (typeof v === 'object' && v !== null) {
      cleaned[k] = sanitizePayload(v);
    } else {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

function classifyAuditAction(
  method: string,
  path: string,
  body: any,
): { entityType: string; action: string; description: string } | null {
  const lowerPath = path.toLowerCase();

  // Bỏ qua các endpoint kiểm tra token hoặc đánh dấu đã đọc thông báo thông thường
  if (
    lowerPath.includes('/checktoken') ||
    lowerPath.includes('/refresh') ||
    lowerPath.includes('/notification/markread') ||
    lowerPath.includes('/notifications/markread') ||
    lowerPath.includes('/file/export') ||
    lowerPath.includes('/files/export') ||
    lowerPath.includes('/report/export') ||
    lowerPath.includes('/reports/export')
  ) {
    return null;
  }

  if (lowerPath.includes('/auth/login')) {
    return {
      entityType: 'AUTH',
      action: 'USER_LOGIN',
      description: `Người dùng đăng nhập hệ thống (${body?.email || ''})`,
    };
  }

  if (lowerPath.includes('/auth/logout')) {
    return {
      entityType: 'AUTH',
      action: 'USER_LOGOUT',
      description: 'Người dùng đăng xuất hệ thống',
    };
  }

  if (lowerPath.includes('/approver') || lowerPath.includes('/approvers')) {
    if (lowerPath.includes('forward')) {
      return {
        entityType: 'REQUEST',
        action: 'FORWARD_REQUEST',
        description: 'Chuyển tiếp phê duyệt đề nghị',
      };
    }
    const status = body?.status;
    if (status === 'approved') {
      return {
        entityType: 'REQUEST',
        action: 'APPROVE_REQUEST',
        description: 'Phê duyệt đề nghị',
      };
    }
    if (status === 'rejected') {
      return {
        entityType: 'REQUEST',
        action: 'REJECT_REQUEST',
        description: 'Từ chối đề nghị',
      };
    }
    return {
      entityType: 'REQUEST',
      action: `${method}_APPROVER`,
      description: 'Cập nhật người phê duyệt đề nghị',
    };
  }

  if (lowerPath.includes('/request') || lowerPath.includes('/requests')) {
    if (lowerPath.includes('cancel')) {
      return {
        entityType: 'REQUEST',
        action: 'CANCEL_REQUEST',
        description: 'Hủy phiếu đề nghị',
      };
    }
    if (lowerPath.includes('block')) {
      return {
        entityType: 'REQUEST',
        action: 'BLOCK_REQUEST',
        description: 'Khóa phiếu đề nghị',
      };
    }
    if (lowerPath.includes('receive')) {
      return {
        entityType: 'REQUEST',
        action: 'RECEIVE_REQUEST',
        description: 'Tiếp nhận xử lý đề nghị',
      };
    }
    if (lowerPath.includes('complete')) {
      return {
        entityType: 'REQUEST',
        action: 'COMPLETE_REQUEST',
        description: 'Xác nhận hoàn tất đề nghị',
      };
    }
    if (method === 'POST') {
      return {
        entityType: 'REQUEST',
        action: 'CREATE_REQUEST',
        description: `Tạo mới đề nghị: ${body?.requestName || ''}`.trim(),
      };
    }
    if (method === 'PUT' || method === 'PATCH') {
      return {
        entityType: 'REQUEST',
        action: 'UPDATE_REQUEST',
        description: 'Cập nhật thông tin đề nghị',
      };
    }
    if (method === 'DELETE') {
      return {
        entityType: 'REQUEST',
        action: 'DELETE_REQUEST',
        description: 'Xóa đề nghị',
      };
    }
  }

  if (lowerPath.includes('/workflow')) {
    return {
      entityType: 'WORKFLOW',
      action: lowerPath.includes('reset')
        ? 'RESET_WORKFLOW'
        : 'UPDATE_WORKFLOW',
      description: 'Cập nhật cấu hình quy trình phê duyệt động',
    };
  }

  if (lowerPath.includes('/rbac')) {
    return {
      entityType: 'RBAC',
      action: `${method}_RBAC`,
      description: 'Thay đổi phân quyền vai trò (RBAC)',
    };
  }

  if (lowerPath.includes('/department')) {
    return {
      entityType: 'DEPARTMENT',
      action: `${method}_DEPARTMENT`,
      description: `Thao tác danh mục phòng ban (${method})`,
    };
  }

  if (lowerPath.includes('/user')) {
    if (lowerPath.includes('password')) {
      return {
        entityType: 'USER',
        action: 'CHANGE_PASSWORD',
        description: 'Thay đổi mật khẩu tài khoản',
      };
    }
    return {
      entityType: 'USER',
      action: `${method}_USER`,
      description: `Cập nhật thông tin nhân sự (${method})`,
    };
  }

  if (lowerPath.includes('/comment')) {
    return {
      entityType: 'COMMENT',
      action: 'CREATE_COMMENT',
      description: 'Đăng bình luận mới trên đề nghị',
    };
  }

  if (lowerPath.includes('/sync')) {
    return {
      entityType: 'SYNC',
      action: 'DATA_SYNC',
      description: 'Đồng bộ dữ liệu hệ thống',
    };
  }

  return {
    entityType: 'SYSTEM',
    action: `${method}_${lowerPath.split('/').filter(Boolean).pop()?.toUpperCase() || 'ACTION'}`,
    description: `${method} ${path}`,
  };
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    if (!req) return next.handle();

    const method = (req.method || '').toUpperCase();
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      return next.handle();
    }

    const path = req.originalUrl || req.url || '';
    const body = req.body || {};
    const classification = classifyAuditAction(method, path, body);

    if (!classification) {
      return next.handle();
    }

    return next.handle().pipe(
      tap((responseData) => {
        setImmediate(() => {
          const user = req.user || req.auth || responseData?.userInfo || null;
          const entityId =
            req.params?.requestId ||
            req.params?.id ||
            body?.request_id ||
            body?.requestId ||
            body?.id ||
            responseData?.result?.request_id ||
            responseData?.result?.id ||
            responseData?.userInfo?.id ||
            null;

          this.auditService.log({
            user_id: user?.id ? Number(user.id) : null,
            user_name: user?.name || null,
            user_email: user?.email || body?.email || null,
            action: classification.action,
            entity_type: classification.entityType,
            entity_id: entityId,
            description: classification.description,
            new_values: sanitizePayload(body),
            ip_address:
              req.headers?.['x-forwarded-for'] ||
              req.ip ||
              req.socket?.remoteAddress ||
              null,
            user_agent: req.headers?.['user-agent'] || null,
          });
        });
      }),
    );
  }
}
