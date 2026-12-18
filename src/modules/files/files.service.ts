import {
  Injectable,
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Response } from 'express';
import * as path from 'path';
import * as fs from 'fs';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import {
  buildOrganizationExportData,
  fetchOrganizationRequestForExport,
  getRequestTypeId,
  getOrganizationTemplate,
  prepareTrainingParticipantTable,
} from '../../utils/organizationRequestExport';
import { REQUEST_TYPE_CODES } from '../../constants/requestTypes.constants';

import { Logger } from '@nestjs/common';
const moduleLogger = new Logger('FilesService');

const candidateRoot = path.resolve(__dirname, '../../../');
const destinationPath = fs.existsSync(path.join(candidateRoot, 'template'))
  ? candidateRoot
  : process.cwd();

const MIME_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.doc': 'application/msword',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.txt': 'text/plain; charset=utf-8',
};

@Injectable()
export class FilesService {
  private getContentType(fileName: string): string {
    const ext = path.extname(fileName).toLowerCase();
    return MIME_TYPES[ext] || 'application/octet-stream';
  }

  private getSafeFilePath(requestedPath?: string): string | null {
    if (!requestedPath || typeof requestedPath !== 'string') return null;
    const resolvedBase = path.resolve(destinationPath);
    const sanitized = requestedPath.replace(/^(\.\.[\/\\])+/, '');
    const resolvedPath = path.resolve(resolvedBase, sanitized);

    if (!resolvedPath.startsWith(resolvedBase)) {
      return null;
    }
    return resolvedPath;
  }

  async sendFile(filepath: string | undefined, res: Response, inline = false) {
    if (!filepath) {
      return res.status(400).send({ error: 'File path is required' });
    }

    const fullPath = this.getSafeFilePath(filepath);
    if (!fullPath || !fs.existsSync(fullPath)) {
      return res.status(404).send({ error: 'File not found or access denied' });
    }

    try {
      const fileName = path.basename(fullPath);
      const disposition = inline ? 'inline' : 'attachment';
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="${encodeURIComponent(fileName)}"`,
      );
      res.setHeader('Content-Type', this.getContentType(fileName));
      return res.sendFile(fullPath);
    } catch (error) {
      moduleLogger.error('Error retrieving file:', error);
      return res.status(500).send({ error: 'Error retrieving file' });
    }
  }

  async exportDocx(body: any, res: Response) {
    const { requestId, id, request, template: bodyTemplate, data } = body || {};
    const exportRequestId =
      requestId || id || request?.id || data?.request_id || data?.id;
    if (!bodyTemplate && !exportRequestId && !request && !data) {
      return res
        .status(400)
        .send({ error: 'Template or requestId is required' });
    }

    try {
      let exportRequest = request;
      if (exportRequestId) {
        exportRequest =
          await fetchOrganizationRequestForExport(exportRequestId);
        if (!exportRequest) {
          return res.status(404).send({ error: 'Request not found' });
        }
      }

      const requestTypeId =
        getRequestTypeId(exportRequest) ||
        getRequestTypeId(body) ||
        getRequestTypeId(data);
      const template = bodyTemplate || getOrganizationTemplate(requestTypeId);

      if (!template) {
        return res.status(400).send({
          error: 'EXPORT_TEMPLATE_NOT_CONFIGURED',
          message:
            `Chưa cấu hình mẫu xuất file cho loại đề nghị ${requestTypeId || ''}`.trim(),
          requestId: exportRequestId || null,
          requestTypeId: requestTypeId || null,
        });
      }

      const renderData = exportRequest
        ? buildOrganizationExportData(exportRequest, data || {})
        : data;
      if (!renderData) {
        return res.status(400).send({ error: 'Data is required' });
      }

      const templatePath = path.join(destinationPath, 'template', template);
      if (!fs.existsSync(templatePath)) {
        return res.status(404).send({
          error: 'EXPORT_TEMPLATE_FILE_NOT_FOUND',
          message: 'Không tìm thấy file mẫu xuất file',
          requestId: exportRequestId || null,
          requestTypeId: requestTypeId || null,
          template,
        });
      }

      let buffer: Buffer;
      try {
        const content = fs.readFileSync(templatePath, 'binary');
        const zip = new PizZip(content);
        if (Number(requestTypeId) === REQUEST_TYPE_CODES.TRAINING) {
          prepareTrainingParticipantTable(zip);
        }
        const doc = new Docxtemplater(zip, {
          paragraphLoop: true,
          linebreaks: true,
        });
        doc.render(renderData);
        buffer = doc.getZip().generate({ type: 'nodebuffer' });
      } catch (error: any) {
        moduleLogger.error('Error rendering export file:', error);
        return res.status(500).send({
          error: 'EXPORT_RENDER_FAILED',
          message: error.message || 'Không render được file xuất',
          requestId: exportRequestId || null,
          requestTypeId: requestTypeId || null,
          template,
        });
      }

      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${encodeURIComponent(template)}"`,
      );
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      );
      return res.send(buffer);
    } catch (error: any) {
      moduleLogger.error('Error generating file:', error);
      return res
        .status(500)
        .send({ error: error.message || 'Error generating file' });
    }
  }
}
