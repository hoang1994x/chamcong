import { Injectable } from '@nestjs/common';
import { Request, Response } from 'express';
import { PrismaService } from '../../database/prisma/prisma.service';
import { handleExportReport } from './strategies';

import { Logger } from '@nestjs/common';
const moduleLogger = new Logger('ReportsService');

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async exportReport(req: Request, res: Response) {
    const { status, requestTypeId, startDate, endDate, userId, isExportJson } =
      req.body;
    const normalizedRequestTypeId = Number(requestTypeId);

    if (
      !status ||
      requestTypeId === undefined ||
      requestTypeId === null ||
      requestTypeId === '' ||
      !startDate ||
      !endDate
    ) {
      return res.status(400).send({
        error: 'Status, Request Type, Start Date, and End Date are required',
      });
    }

    if (Number.isNaN(normalizedRequestTypeId)) {
      return res.status(400).send({ error: 'Request Type must be a number' });
    }

    try {
      const user = await this.prisma.users.findUnique({
        where: { id: Number(userId) },
      });
      if (!user) {
        return res.status(404).send({ error: 'User not found' });
      }

      const where = {
        requestType_id: normalizedRequestTypeId,
        createAt: {
          gte: new Date(`${startDate} 00:00:00`),
          lte: new Date(`${endDate} 23:59:59`),
        },
      };

      return await handleExportReport({
        requestTypeId: normalizedRequestTypeId,
        where,
        status,
        isExportJson,
        res,
      });
    } catch (error) {
      moduleLogger.error('Error generating report:', error);
      if (!res.headersSent) {
        return res.status(500).send({ error: 'Error generating report' });
      }
    }
  }
}
