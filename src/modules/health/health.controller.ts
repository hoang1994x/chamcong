import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { PrismaService } from '../../database/prisma/prisma.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({
    summary: 'Kiểm tra trạng thái sức khỏe của Server và Prisma 7 Database',
  })
  @ApiResponse({ status: 200, description: 'Hệ thống hoạt động bình thường' })
  async checkHealth() {
    let prismaStatus = 'healthy';
    let prismaLatencyMs = 0;

    const prismaStart = Date.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      prismaLatencyMs = Date.now() - prismaStart;
    } catch (error: any) {
      prismaStatus = `unhealthy: ${error.message}`;
    }

    const memoryUsage = process.memoryUsage();

    return {
      status: prismaStatus === 'healthy' ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        orm: 'Prisma 7.10.1 (@prisma/adapter-mariadb)',
        status: prismaStatus,
        latencyMs: prismaLatencyMs,
      },
      system: {
        nodeVersion: process.version,
        platform: process.platform,
        memory: {
          rssMb: Math.round(memoryUsage.rss / 1024 / 1024),
          heapTotalMb: Math.round(memoryUsage.heapTotal / 1024 / 1024),
          heapUsedMb: Math.round(memoryUsage.heapUsed / 1024 / 1024),
        },
      },
    };
  }
}
