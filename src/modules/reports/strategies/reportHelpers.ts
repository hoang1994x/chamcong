import * as path from 'path';
import * as fs from 'fs';
import { Response } from 'express';
import { prismaClient } from '../../../database/prisma/prisma.service';
import { formatPrismaRequest } from '../../requests/requests.service';

import { Logger } from '@nestjs/common';
const moduleLogger = new Logger('ReportHelpers');

const candidateRoot = path.resolve(__dirname, '../../../../');
export const destinationPath = fs.existsSync(
  path.join(candidateRoot, 'template'),
)
  ? candidateRoot
  : process.cwd();

export interface ExportStrategyParams {
  where: any;
  status: string;
  isExportJson?: boolean;
  res: Response;
}

/**
 * Lấy thời điểm duyệt cuối cùng của danh sách approvers
 */
export const getLastApprovedAt = (approvers: any[]): string => {
  if (approvers && approvers.length > 0) {
    const approvedApprovers = approvers.filter((a) => a.status === 'approved');
    if (approvedApprovers.length > 0) {
      const lastApprover = approvedApprovers.reduce((prev, curr) =>
        prev.step > curr.step ? prev : curr,
      );
      return lastApprover.approved_at
        ? new Date(lastApprover.approved_at).toLocaleString('vi-VN')
        : '';
    }
  }
  return '';
};

/**
 * Chuyển đổi mã trạng thái sang văn bản hiển thị
 */
export const getStatusText = (status: string): string => {
  switch (status) {
    case 'approved':
      return 'Đã phê duyệt';
    case 'rejected':
      return 'Bị từ chối';
    case 'pending':
      return 'Đang chờ';
    default:
      return status || '';
  }
};

const mapDriverOptionToLabel = (val: any): string | null => {
  if (!val) return null;
  if (val === 'T__l_i') return 'Tự lái';
  if (val === 'Thu__ng__i_l_i') return 'Thuê người lái';
  if (val === 'Thu__xe___T_i_x_') return 'Thuê xe + Tài xế';
  return String(val);
};

/**
 * Truy vấn danh sách Requests cho báo cáo bằng Prisma 7 và chuẩn hóa sang định dạng legacy
 */
export const queryReportRequests = async (
  where: any,
  extraInclude: Record<string, any> = {},
): Promise<any[]> => {
  const rawRequests = await prismaClient.requests.findMany({
    where,
    include: {
      users_requests_requestor_idTousers: {
        select: {
          id: true,
          employee_code: true,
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
          approved_at: true,
          note: true,
          users: {
            select: { name: true, avatar: true },
          },
        },
      },
      request_followers: {
        select: {
          id: true,
          user_id: true,
          request_id: true,
          added_at: true,
          users: {
            select: { name: true, avatar: true },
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
      request_statuses: true,
      ...extraInclude,
    },
    orderBy: { createAt: 'desc' },
  });

  return rawRequests.map((raw: any) => {
    const formatted = formatPrismaRequest(raw);

    if (raw.supply_stationery !== undefined) {
      formatted.supplyStationeries = raw.supply_stationery || [];
    }
    if (raw.office_equipment_requests !== undefined) {
      formatted.officeEquipmentRequests = raw.office_equipment_requests || [];
    }
    if (raw.office_documents !== undefined) {
      formatted.officeDocumentRequest = Array.isArray(raw.office_documents)
        ? raw.office_documents[0] || null
        : raw.office_documents;
    }
    if (raw.meeting_room_requests !== undefined) {
      formatted.meetingRoomRequest = Array.isArray(raw.meeting_room_requests)
        ? raw.meeting_room_requests[0] || null
        : raw.meeting_room_requests;
    }
    if (raw.notarization_requests !== undefined) {
      formatted.notarizationRequest = Array.isArray(raw.notarization_requests)
        ? raw.notarization_requests[0] || null
        : raw.notarization_requests;
    }
    if (raw.office_equipment_repair !== undefined) {
      formatted.officeEquipmentRepair = Array.isArray(
        raw.office_equipment_repair,
      )
        ? raw.office_equipment_repair[0] || null
        : raw.office_equipment_repair;
    }
    if (raw.administrative_requests !== undefined) {
      formatted.administrativeRequest = Array.isArray(
        raw.administrative_requests,
      )
        ? raw.administrative_requests[0] || null
        : raw.administrative_requests;
    }
    if (raw.vehicle_requests !== undefined) {
      const vr = Array.isArray(raw.vehicle_requests)
        ? raw.vehicle_requests[0] || null
        : raw.vehicle_requests;
      formatted.vehicleRequest = vr
        ? {
            ...vr,
            driver_option: mapDriverOptionToLabel(vr.driver_option),
          }
        : null;
    }
    if (raw.leave_registrations !== undefined) {
      formatted.leaveRegistration = Array.isArray(raw.leave_registrations)
        ? raw.leave_registrations[0] || null
        : raw.leave_registrations;
    }
    if (raw.overtime_registrations !== undefined) {
      formatted.overtimeRegistration = Array.isArray(raw.overtime_registrations)
        ? raw.overtime_registrations[0] || null
        : raw.overtime_registrations;
    }

    return formatted;
  });
};

/**
 * Stream trực tiếp file Excel về client qua HTTP không qua đĩa (0 Disk I/O, chống rò rỉ bộ nhớ đĩa)
 */
export const sendExcelFileResponse = async (
  res: Response,
  workbook: any,
  _outputSubDir: string,
  outputFileName: string,
) => {
  try {
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(outputFileName)}"`,
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    moduleLogger.error('Error streaming Excel file:', err);
    if (!res.headersSent) {
      res.status(500).send({ error: 'Error downloading file' });
    }
  }
};
