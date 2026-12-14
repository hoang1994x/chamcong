import { Global, Inject, Logger, Module, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPool, Pool, PoolOptions } from 'mysql2/promise';

export const MYSQL_POOL = 'MYSQL_POOL';

@Global()
@Module({
  providers: [
    {
      provide: MYSQL_POOL,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): Pool => {
        const mysqlPort = Number.parseInt(
          configService.get<string>('MYSQL_PORT', '3306'),
          10,
        );
        const connectionLimit = Number.parseInt(
          configService.get<string>('MYSQL_POOL_LIMIT', '25'),
          10,
        );
        const options: PoolOptions = {
          host: configService.get<string>('MYSQL_HOST', '127.0.0.1'),
          port: Number.isNaN(mysqlPort) ? 3306 : mysqlPort,
          user: configService.get<string>('MYSQL_USER', 'root'),
          password: configService.get<string>('MYSQL_PASSWORD', ''),
          database: configService.get<string>('MYSQL_DATABASE', 'dkpharma_db'),
          charset: 'utf8mb4',
          connectionLimit: Number.isNaN(connectionLimit) ? 25 : connectionLimit,
          dateStrings: true,
          waitForConnections: true,
        };
        return createPool(options);
      },
    },
  ],
  exports: [MYSQL_POOL],
})
export class MysqlPoolModule implements OnModuleDestroy {
  private readonly logger = new Logger(MysqlPoolModule.name);

  constructor(@Inject(MYSQL_POOL) private readonly pool: Pool) {}

  async onModuleDestroy() {
    try {
      await this.pool.end();
      this.logger.log('Shared MySQL pool closed cleanly.');
    } catch (err: any) {
      this.logger.warn(`Error closing shared MySQL pool: ${err?.message || err}`);
    }
  }
}
