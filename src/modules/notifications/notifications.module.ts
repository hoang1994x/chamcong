import { Module, Global } from '@nestjs/common';
import { FirebasePushService } from './firebase-push.service';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Global()
@Module({
  controllers: [NotificationsController],
  providers: [FirebasePushService, NotificationsGateway, NotificationsService],
  exports: [FirebasePushService, NotificationsGateway, NotificationsService],
})
export class NotificationsModule {}
