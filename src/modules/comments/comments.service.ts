import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { createNotification } from '../notifications/notifications.service';
import { sendEmail } from '../../service/sendmailService';

import { Logger } from '@nestjs/common';
const moduleLogger = new Logger('CommentsService');

@Injectable()
export class CommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAllByRequestId(requestId: string | number) {
    if (!requestId) {
      throw new BadRequestException('Request ID is required');
    }

    try {
      const reqId = Number(requestId);
      const comments = await this.prisma.comments.findMany({
        where: { request_id: reqId },
        include: {
          users: {
            select: {
              id: true,
              name: true,
              email: true,
              avatar: true,
            },
          },
          comment_files: {
            select: {
              id: true,
              file_name: true,
              file_type: true,
            },
          },
          comment_mentions: {
            select: {
              id: true,
              mentioned_user_id: true,
              users: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  avatar: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      });

      const publicPath = '/uploads/comments/';
      const mapped = comments.map((c) => ({
        id: c.id,
        comment_text: c.comment_text,
        user_id: c.user_id,
        request_id: c.request_id,
        createdAt: c.createdAt,
        commenter: c.users,
        files: (c.comment_files || []).map((f) => ({
          ...f,
          file_path: publicPath + f.file_name,
        })),
        mentions: (c.comment_mentions || []).map((m) => ({
          id: m.id,
          mentioned_user_id: m.mentioned_user_id,
          mentionedUser: m.users,
        })),
      }));

      return { result: mapped };
    } catch (error: any) {
      throw new InternalServerErrorException(
        error.message || 'Error fetching comments',
      );
    }
  }

  async createOne(body: any, files?: Express.Multer.File[]) {
    const data = { ...(body || {}) };
    if (!data || Object.keys(data).length === 0) {
      throw new BadRequestException('Invalid input data');
    }
    if (!data.request_id) {
      throw new BadRequestException('Request ID is required');
    }
    if (!data.user_id) {
      throw new BadRequestException('User ID is required');
    }

    try {
      const comment = await this.prisma.comments.create({
        data: {
          request_id: Number(data.request_id),
          user_id: Number(data.user_id),
          comment_text: data.comment_text || '',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });

      if (files && files.length > 0) {
        await this.prisma.comment_files.createMany({
          data: files.map((file) => ({
            comment_id: comment.id,
            file_name: file.filename,
            file_type: file.mimetype,
          })),
        });
      }

      const commentWithDetails = await this.prisma.comments.findUnique({
        where: { id: comment.id },
        include: {
          users: {
            select: {
              id: true,
              name: true,
              email: true,
              avatar: true,
            },
          },
          comment_files: {
            select: {
              id: true,
              file_name: true,
              file_type: true,
            },
          },
          comment_mentions: {
            select: {
              id: true,
              mentioned_user_id: true,
              users: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  avatar: true,
                },
              },
            },
          },
        },
      });

      const publicPath = '/uploads/comments/';
      const result = commentWithDetails
        ? {
            id: commentWithDetails.id,
            comment_text: commentWithDetails.comment_text,
            user_id: commentWithDetails.user_id,
            request_id: commentWithDetails.request_id,
            createdAt: commentWithDetails.createdAt,
            commenter: commentWithDetails.users,
            files: (commentWithDetails.comment_files || []).map((f) => ({
              ...f,
              file_path: publicPath + f.file_name,
            })),
            mentions: (commentWithDetails.comment_mentions || []).map((m) => ({
              id: m.id,
              mentioned_user_id: m.mentioned_user_id,
              mentionedUser: m.users,
            })),
          }
        : null;

      if (!result) {
        throw new InternalServerErrorException(
          'Error fetching created comment',
        );
      }

      // Chạy nền gửi thông báo và email
      setImmediate(async () => {
        try {
          const request = await this.prisma.requests.findUnique({
            where: { id: Number(data.request_id) },
            select: {
              id: true,
              requestName: true,
              requestor_id: true,
              requestType_id: true,
              requesttypes: {
                select: { id: true, name: true, path: true },
              },
              request_approvers: {
                select: { user_id: true },
              },
              request_followers: {
                select: { user_id: true },
              },
            },
          });

          if (!request) return;

          const sender = await this.prisma.users.findUnique({
            where: { id: Number(data.user_id) },
            select: {
              id: true,
              name: true,
              email: true,
              avatar: true,
            },
          });
          const senderName = sender?.name || 'Thành viên';

          const appUrl = (
            process.env.APP_URL || 'http://localhost:3002'
          ).replace(/\/+$/, '');
          const reqTypePath = request.requesttypes?.path || '';
          const normalizedPath = reqTypePath.startsWith('/')
            ? reqTypePath
            : `/${reqTypePath}`;
          const detailEndpoint = `${normalizedPath}?view=detail&requestid=${request.id}`;

          const recipientIdSet = new Set<number>();
          if (Number(data.user_id) !== Number(request.requestor_id)) {
            recipientIdSet.add(Number(request.requestor_id));
          }
          request.request_approvers?.forEach((a) => {
            if (Number(data.user_id) !== Number(a.user_id)) {
              recipientIdSet.add(Number(a.user_id));
            }
          });
          request.request_followers?.forEach((f) => {
            if (Number(data.user_id) !== Number(f.user_id)) {
              recipientIdSet.add(Number(f.user_id));
            }
          });

          const recipientIds = Array.from(recipientIdSet);
          if (recipientIds.length === 0) return;

          const recipients = await this.prisma.users.findMany({
            where: { id: { in: recipientIds } },
            select: {
              id: true,
              name: true,
              email: true,
            },
          });

          const notificationPromises = recipients.map((recipient) => {
            const isRequestor =
              Number(recipient.id) === Number(request.requestor_id);
            const msg = isRequestor
              ? `${senderName} đã bình luận về yêu cầu "${request.requestName}" của bạn.`
              : `${senderName} đã bình luận về yêu cầu "${request.requestName}".`;

            return createNotification({
              user_id: recipient.id,
              from_user_id: data.user_id,
              message: msg,
              endpoint: detailEndpoint,
              is_read: false,
            }).catch((err: any) =>
              moduleLogger.warn('[Comment Notification Error]:', err.message),
            );
          });

          const emailPromises = recipients.map((recipient) => {
            if (!recipient.email) return Promise.resolve();
            return sendEmail({
              to: recipient.email,
              subject: `Bình luận mới từ ${senderName} về yêu cầu "${request.requestName}"`,
              body: `${senderName} đã bình luận về yêu cầu "${request.requestName}".\n\nNội dung: "${data.comment_text}"\n\nXem chi tiết tại: ${appUrl}${detailEndpoint}`,
            }).catch((err: any) =>
              moduleLogger.warn('[Comment Email Error]:', err.message),
            );
          });

          await Promise.allSettled([...notificationPromises, ...emailPromises]);
        } catch (bgError) {
          moduleLogger.error('[Comment Background Task Error]:', bgError);
        }
      });

      return { result };
    } catch (error: any) {
      if (
        error instanceof BadRequestException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        error.message || 'Error creating comment',
      );
    }
  }
}
