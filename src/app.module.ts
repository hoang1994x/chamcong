import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import configuration from './config/configuration';

// Attendance & Payroll Modules (MySQL mitacosql)
import { AttendanceModule } from './attendance/attendance.module';
import { AuthModule as AttendanceAuthModule } from './auth/auth.module';
import { HrmModule } from './hrm/hrm.module';
import { HrLifecycleModule } from './hr-lifecycle/hr-lifecycle.module';
import { MealModule } from './meal/meal.module';
import { McpModule } from './mcp/mcp.module';
import { OrgStructureModule } from './org-structure/org-structure.module';
import { PayrollModule } from './payroll/payroll.module';
import { RequestModule as AttendanceRequestSyncModule } from './request/request.module';
import { SettingsModule } from './settings/settings.module';

// DK Request Modules (Prisma 7 / MySQL dkpharma_db)
import { MysqlPoolModule } from './database/mysql/mysql-pool.module';
import { PrismaModule } from './database/prisma/prisma.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule as UnifiedAuthModule } from './modules/auth/auth.module';
import { CommentsModule } from './modules/comments/comments.module';
import { CommonDataModule } from './modules/common-data/common-data.module';
import { DepartmentsModule } from './modules/departments/departments.module';
import { EquipmentIntegrationModule } from './modules/equipment-integration/equipment-integration.module';
import { FilesModule } from './modules/files/files.module';
import { HealthModule } from './modules/health/health.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { RbacModule } from './modules/rbac/rbac.module';
import { ReportsModule } from './modules/reports/reports.module';
import { RequestsModule } from './modules/requests/requests.module';
import { SyncModule } from './modules/sync/sync.module';
import { UsersModule } from './modules/users/users.module';
import { WorkflowsModule } from './modules/workflows/workflows.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env'],
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 300,
      },
    ]),

    // Core Database Pools (Unified dkpharma_db)
    MysqlPoolModule,
    PrismaModule,

    // Core Attendance & Payroll
    AttendanceAuthModule,
    AttendanceModule,
    HrmModule,
    HrLifecycleModule,
    OrgStructureModule,
    MealModule,
    McpModule,
    PayrollModule,
    AttendanceRequestSyncModule,
    SettingsModule,

    // Core DK Request Platform
    HealthModule,
    AuditModule,
    UnifiedAuthModule,
    RbacModule,
    WorkflowsModule,
    UsersModule,
    DepartmentsModule,
    RequestsModule,
    CommentsModule,
    FilesModule,
    ReportsModule,
    CommonDataModule,
    NotificationsModule,
    EquipmentIntegrationModule,
    SyncModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
