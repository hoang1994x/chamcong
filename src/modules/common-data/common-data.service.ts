import {
  Injectable,
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { REQUEST_TYPE_CODES } from '../../constants/requestTypes.constants';

@Injectable()
export class CommonDataService {
  private readonly logger = new Logger(CommonDataService.name);

  constructor(private readonly prisma: PrismaService) {}

  // --- Items (VPP Danh mục) ---
  async getAllItems() {
    try {
      const products = await this.prisma.items.findMany();
      return { result: products };
    } catch (error) {
      this.logger.error('Error fetching products', error);
      throw new InternalServerErrorException('Error fetching products');
    }
  }

  async createItem(body: any) {
    const { product_code, product_name, unit } = body || {};
    if (!product_code || !product_name || !unit) {
      throw new BadRequestException(
        'Product code, name, and unit are required',
      );
    }
    try {
      const now = new Date();
      const newItem = await this.prisma.items.create({
        data: {
          product_code: String(product_code).trim(),
          product_name: String(product_name).trim(),
          unit: String(unit).trim(),
          created_at: now,
          updated_at: now,
        },
      });
      return { result: newItem };
    } catch (error) {
      this.logger.error('Error creating item', error);
      throw new InternalServerErrorException('Error creating item');
    }
  }

  async updateItem(productCode: string, body: any) {
    const { product_name, unit } = body || {};
    if (!productCode || !product_name || !unit) {
      throw new BadRequestException(
        'Product code, name, and unit are required',
      );
    }
    const item = await this.prisma.items.findUnique({
      where: { product_code: productCode },
    });
    if (!item) {
      throw new NotFoundException('Item not found');
    }
    const updated = await this.prisma.items.update({
      where: { product_code: productCode },
      data: {
        product_name: String(product_name).trim(),
        unit: String(unit).trim(),
        updated_at: new Date(),
      },
    });
    return { result: updated };
  }

  async deleteItem(productCode: string) {
    if (!productCode) {
      throw new BadRequestException('Product code is required');
    }
    const item = await this.prisma.items.findUnique({
      where: { product_code: productCode },
    });
    if (!item) {
      throw new NotFoundException('Item not found');
    }
    await this.prisma.items.delete({ where: { product_code: productCode } });
    return { message: 'Item deleted successfully' };
  }

  // --- SupplyStationery ---
  async updateSupplyStationery(body: any) {
    try {
      const supplyStationeries: any[] = body?.supplyStationeries || [];
      const requestId = Number(body?.request_id);

      const receivedIds = supplyStationeries
        .filter((item) => item.id)
        .map((item) => Number(item.id));

      if (receivedIds.length > 0) {
        await this.prisma.supply_stationery.deleteMany({
          where: {
            request_id: requestId,
            id: {
              notIn: receivedIds,
            },
          },
        });
      } else {
        await this.prisma.supply_stationery.deleteMany({
          where: { request_id: requestId },
        });
      }

      for (const item of supplyStationeries) {
        const { id, isNew, ...itemData } = item;
        if (id) {
          await this.prisma.supply_stationery.update({
            where: { id: Number(id) },
            data: {
              product_code: itemData.product_code ?? null,
              product_name: itemData.product_name ?? null,
              quantity: itemData.quantity ? Number(itemData.quantity) : null,
              unit: itemData.unit ?? null,
              usage_purpose: itemData.usage_purpose ?? null,
              note: itemData.note ?? null,
            },
          });
        } else {
          await this.prisma.supply_stationery.create({
            data: {
              request_id: requestId,
              product_code: itemData.product_code ?? null,
              product_name: itemData.product_name ?? null,
              quantity: itemData.quantity ? Number(itemData.quantity) : null,
              unit: itemData.unit ?? null,
              usage_purpose: itemData.usage_purpose ?? null,
              note: itemData.note ?? null,
            },
          });
        }
      }

      return { result: 'Supply Stationeries updated successfully' };
    } catch (error) {
      this.logger.error('Error updating supply stationeries:', error);
      throw new InternalServerErrorException(
        'Error updating supply stationeries',
      );
    }
  }

  // --- SapItems ---
  async getSapItems() {
    try {
      const prefix = process.env.SAP_ITEM_CODE_PREFIX;
      return await this.prisma.sapitems.findMany(
        prefix
          ? {
              where: {
                ItemCode: {
                  startsWith: prefix.trim(),
                },
              },
            }
          : undefined,
      );
    } catch (error) {
      this.logger.error('Lỗi khi lấy danh sách sap items:', error);
      throw new InternalServerErrorException('Internal Server Error');
    }
  }

  // --- BusinessPartners ---
  async getBusinessPartners() {
    try {
      return await this.prisma.business_partners.findMany();
    } catch (error) {
      this.logger.error('Lỗi khi lấy danh sách đối tác kinh doanh:', error);
      throw new InternalServerErrorException('Internal Server Error');
    }
  }

  // --- InvoiceItems ---
  async updateInvoiceItems(body: any) {
    try {
      const invoiceItems: any[] = body?.invoiceItems || [];
      const invoiceRequestId = Number(body?.invoice_request_id);

      const receivedIds = invoiceItems
        .filter((item) => item.id)
        .map((item) => Number(item.id));

      if (receivedIds.length > 0) {
        await this.prisma.invoice_items.deleteMany({
          where: {
            invoice_request_id: invoiceRequestId,
            id: {
              notIn: receivedIds,
            },
          },
        });
      } else {
        await this.prisma.invoice_items.deleteMany({
          where: { invoice_request_id: invoiceRequestId },
        });
      }

      for (const item of invoiceItems) {
        const { id, isNew, ...itemData } = item;
        if (id) {
          await this.prisma.invoice_items.update({
            where: { id: Number(id) },
            data: {
              product_code: itemData.product_code ?? null,
              product_name: itemData.product_name,
              batch_number: itemData.batch_number ?? null,
              quantity: itemData.quantity,
              unit_price: itemData.unit_price,
              tax_rate: itemData.tax_rate ?? 0,
              notes: itemData.notes ?? null,
              unit: itemData.unit ?? null,
            },
          });
        } else {
          await this.prisma.invoice_items.create({
            data: {
              invoice_request_id: invoiceRequestId,
              product_code: itemData.product_code ?? null,
              product_name: itemData.product_name,
              batch_number: itemData.batch_number ?? null,
              quantity: itemData.quantity,
              unit_price: itemData.unit_price,
              tax_rate: itemData.tax_rate ?? 0,
              notes: itemData.notes ?? null,
              unit: itemData.unit ?? null,
            },
          });
        }
      }

      return { result: 'Invoice items updated successfully' };
    } catch (error) {
      this.logger.error('Error updating invoice items:', error);
      throw new InternalServerErrorException('Error updating invoice items');
    }
  }

  // --- LeaveHour ---
  async getLeaveHourByUserId(userId: string | number) {
    if (!userId) {
      throw new BadRequestException('No user ID provided');
    }
    const year = new Date().getFullYear();
    const uid = Number(userId);

    try {
      const totalAnnualLeaveHours =
        await this.prisma.user_annual_leaves.findFirst({
          where: { user_id: uid, year },
        });

      const requests = await this.prisma.requests.findMany({
        where: {
          requestor_id: uid,
          requestType_id: REQUEST_TYPE_CODES.LEAVE,
          createAt: {
            gte: new Date(`${year}-01-01T00:00:00.000Z`),
            lt: new Date(`${year + 1}-01-01T00:00:00.000Z`),
          },
        },
        include: {
          leave_registrations: {
            select: { hours: true, reason: true },
          },
          request_approvers: {
            select: { id: true, status: true },
          },
        },
      });

      const annualLeaveKeywords = (
        process.env.ANNUAL_LEAVE_REASON_KEYWORDS || 'Nghỉ phép năm,phép năm'
      )
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean);

      const approvedRequests = requests.filter((req) => {
        const approvers = req.request_approvers || [];
        const isApproved =
          approvers.length > 0 &&
          approvers.every((a) => a.status === 'approved');
        const reason = String(req.leave_registrations?.[0]?.reason || '').toLowerCase();
        return (
          isApproved &&
          annualLeaveKeywords.some((kw) => reason.includes(kw))
        );
      });

      const usedLeaveHours = approvedRequests.reduce((total: number, req) => {
        const hours = req.leave_registrations?.[0]?.hours ?? 0;
        return total + hours;
      }, 0);

      const result = {
        totalAnnualLeaveHours: totalAnnualLeaveHours?.total_leave_hours ?? 0,
        usedLeaveHours:
          usedLeaveHours + (totalAnnualLeaveHours?.used_leave_hours ?? 0),
      };

      return { result };
    } catch (error) {
      this.logger.error('Error fetching leave hour:', error);
      throw new InternalServerErrorException('Error fetching leave hour');
    }
  }

  // --- Overtime ---
  async getTotalOverTimeByUserId(userId: string | number) {
    if (!userId) {
      throw new BadRequestException('User ID is required');
    }
    const uid = Number(userId);

    try {
      const currentDate = new Date();
      const currentMonth = currentDate.getMonth() + 1;
      const currentYear = currentDate.getFullYear();

      const yearlyRequests = await this.prisma.requests.findMany({
        where: {
          requestor_id: uid,
          requestType_id: REQUEST_TYPE_CODES.OVERTIME,
          createAt: {
            gte: new Date(`${currentYear}-01-01T00:00:00.000Z`),
            lt: new Date(`${currentYear + 1}-01-01T00:00:00.000Z`),
          },
        },
        include: {
          overtime_registrations: {
            select: { hours: true },
          },
          request_approvers: {
            select: { id: true, status: true },
          },
        },
      });

      const approvedYearlyRequests = yearlyRequests.filter((req) => {
        const approvers = req.request_approvers || [];
        return (
          approvers.length > 0 &&
          approvers.every((a) => a.status === 'approved')
        );
      });

      const totalOverTimeHours = approvedYearlyRequests.reduce(
        (total: number, req) => {
          return total + (req.overtime_registrations?.[0]?.hours ?? 0);
        },
        0,
      );

      const monthlyOverTime = approvedYearlyRequests.reduce(
        (total: number, req) => {
          const requestMonth = req.createAt
            ? new Date(req.createAt).getMonth() + 1
            : 0;
          if (requestMonth === currentMonth) {
            return total + (req.overtime_registrations?.[0]?.hours ?? 0);
          }
          return total;
        },
        0,
      );

      return {
        result: {
          totalOverTimeHours,
          monthlyOverTime,
        },
      };
    } catch (error) {
      this.logger.error('Error fetching overtime:', error);
      throw new InternalServerErrorException('Error fetching overtime');
    }
  }
}
