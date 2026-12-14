import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import * as dotenv from 'dotenv';
dotenv.config();

function createMariaDbAdapter() {
  return new PrismaMariaDb({
    host: process.env.DB_HOST || process.env.MYSQL_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || process.env.MYSQL_PORT || '3306', 10),
    user: process.env.DB_USER || process.env.DATABASE_USERNAME || process.env.MYSQL_USER || 'root',
    password:
      process.env.DB_PASSWORD ??
      process.env.DATABASE_PASSWORD ??
      process.env.MYSQL_PASSWORD ??
      '',
    database: process.env.DB_NAME || process.env.MYSQL_DATABASE || 'dkpharma_db',
    connectionLimit: parseInt(process.env.DB_POOL_MAX || '20', 10),
    allowPublicKeyRetrieval: true,
  });
}

export const prismaClient = new PrismaClient({
  adapter: createMariaDbAdapter(),
});

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      adapter: createMariaDbAdapter(),
    });
  }

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log(
        'Prisma Client v7 (Adapter MariaDB/MySQL) connected to database successfully.',
      );
    } catch (error) {
      this.logger.warn(
        `Prisma Client could not connect to Request DB (${process.env.DB_NAME || process.env.MYSQL_DATABASE || 'dkpharma_db'}) at startup: ${(error as Error).message}. Attendance endpoints will still operate normally.`,
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Prisma Client disconnected.');
  }
}
