import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private static activeServer: Server | null = null;
  private readonly logger = new Logger(NotificationsGateway.name);

  constructor(private readonly prisma: PrismaService) {}

  afterInit(server: Server) {
    NotificationsGateway.activeServer = server;
    (global as any)._io = server;
    this.logger.log('WebSocket Gateway initialized.');
  }

  static emitToUser(userId: string | number, message: any) {
    const ioServer = NotificationsGateway.activeServer || (global as any)._io;
    if (ioServer) {
      ioServer.to(String(userId)).emit('receiveNotification', message);
    }
  }

  async handleConnection(socket: Socket) {
    this.logger.log(`Client connected: ${socket.id}`);

    try {
      const connectLog = await this.prisma.user_connection_logs.create({
        data: {
          user_id: null,
          event_type: 'CONNECT',
          event_time: new Date(),
          ip_address: socket.handshake.address,
          user_agent: socket.handshake.headers['user-agent'] || null,
          device_info: socket.handshake.headers['user-agent'] || null,
          socket_id: socket.id,
          location: null,
        },
      });
      (socket as any).connectLogId = connectLog.id;
    } catch (err: any) {
      this.logger.warn(`Could not log connect event: ${err.message}`);
    }
  }

  async handleDisconnect(socket: Socket) {
    this.logger.log(`Client disconnected: ${socket.id}`);
    const userId = (socket as any).userId;
    try {
      if (userId && !Number.isNaN(Number(userId))) {
        await this.prisma.user_connection_logs.create({
          data: {
            user_id: Number(userId),
            event_type: 'DISCONNECT',
            event_time: new Date(),
            ip_address: socket.handshake.address,
            user_agent: socket.handshake.headers['user-agent'] || null,
            device_info: socket.handshake.headers['user-agent'] || null,
            socket_id: socket.id,
            location: null,
          },
        });
      }
    } catch (err: any) {
      this.logger.warn(`Could not log disconnect event: ${err.message}`);
    }
  }

  @SubscribeMessage('joinRoom')
  async handleJoinRoom(
    @ConnectedSocket() socket: Socket,
    @MessageBody() userId: any,
  ) {
    const roomId = String(userId);
    socket.join(roomId);
    (socket as any).userId = userId;
    this.logger.log(`Socket ${socket.id} joined room ${roomId}`);

    const connectLogId = (socket as any).connectLogId;
    if (connectLogId && !Number.isNaN(Number(userId))) {
      try {
        await this.prisma.user_connection_logs.update({
          where: { id: Number(connectLogId) },
          data: { user_id: Number(userId) },
        });
      } catch (err: any) {
        this.logger.warn(
          `Could not update user_id in connect log: ${err.message}`,
        );
      }
    }
    return { status: 'joined', room: roomId };
  }

  @SubscribeMessage('sendNotification')
  handleSendNotification(
    @MessageBody() payload: { roomId: string; message: any },
  ) {
    if (payload?.roomId) {
      this.server
        .to(String(payload.roomId))
        .emit('receiveNotification', payload.message);
    }
  }

  sendToUser(userId: string | number, message: any) {
    this.server.to(String(userId)).emit('receiveNotification', message);
  }
}
