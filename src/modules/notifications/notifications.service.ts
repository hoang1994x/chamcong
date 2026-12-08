import {
  Injectable,
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import {
  PrismaService,
  prismaClient,
} from '../../database/prisma/prisma.service';
import { NotificationsGateway } from './notifications.gateway';

export interface CreateNotificationPayload {
  user_id: number | string;
  from_user_id?: number | string | null;
  message: string;
  endpoint?: string;
  is_read?: boolean;
}

/**
 * Helper tạo thông báo độc lập dùng cho cả NestJS Service và các background callbacks
 */
export async function createNotification({
  user_id,
  from_user_id,
  message,
  endpoint,
  is_read = false,
}: CreateNotificationPayload) {
  const userId = Number(user_id);
  const fromUserId = from_user_id ? Number(from_user_id) : null;

  const notification = await prismaClient.notifications.create({
    data: {
      user_id: userId,
      from_user_id: fromUserId,
      message,
      endpoint: endpoint ?? null,
      is_read,
    },
  });

  const notifications = await prismaClient.notifications.findMany({
    where: { user_id: userId },
    include: {
      sender: {
        select: {
          id: true,
          name: true,
          avatar: true,
        },
      },
    },
    orderBy: { created_at: 'desc' },
    take: 100,
  });
  NotificationsGateway.emitToUser(userId, notifications);
  return notification;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsGateway: NotificationsGateway,
  ) {}

  private async resolveUser(authUser: any) {
    if (authUser?.id) {
      const byPk = await this.prisma.users.findUnique({
        where: { id: Number(authUser.id) },
      });
      if (byPk) return byPk;
    }
    const employeeCode = authUser?.employee_code || authUser?.username;
    if (!employeeCode) {
      throw new BadRequestException('User ID is required');
    }
    const user = await this.prisma.users.findUnique({
      where: { employee_code: String(employeeCode) },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async getAllByUserId(authUser: any) {
    try {
      const user = await this.resolveUser(authUser);
      const notifications = await this.prisma.notifications.findMany({
        where: { user_id: user.id },
        include: {
          sender: {
            select: {
              id: true,
              name: true,
              avatar: true,
            },
          },
        },
        orderBy: { created_at: 'desc' },
        take: 100,
      });
      return { result: notifications };
    } catch (error: any) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException('Error fetching notifications');
    }
  }

  async markAsRead(notificationId: string | number) {
    if (!notificationId) {
      throw new BadRequestException('Notification ID is required');
    }
    const notifId = Number(notificationId);
    const existing = await this.prisma.notifications.findUnique({
      where: { id: notifId },
    });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }
    const notification = await this.prisma.notifications.update({
      where: { id: notifId },
      data: { is_read: true },
    });
    return { result: notification };
  }

  async markAsReadAllByUserId(authUser: any) {
    const user = await this.resolveUser(authUser);
    await this.prisma.notifications.updateMany({
      where: { user_id: user.id, is_read: false },
      data: { is_read: true },
    });
    return { message: 'All notifications marked as read' };
  }

  async create(payload: CreateNotificationPayload) {
    return createNotification(payload);
  }
}
