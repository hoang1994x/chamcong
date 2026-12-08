import 'reflect-metadata';
import { join } from 'path';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.enableShutdownHooks();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    }),
  );
  app.use(compression());
  app.use(cookieParser());

  app.useBodyParser('json', { limit: '10mb' });
  app.useBodyParser('urlencoded', { limit: '10mb', extended: true });

  app.enableCors({
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Custom-Header',
      'Accept',
      'x-sync-secret',
    ],
  });

  // Static uploads cho cả DK Request (uploads/) và Chấm công Mobile Selfie (public/uploads/)
  app.useStaticAssets(join(__dirname, '..', 'uploads'), {
    prefix: '/uploads/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  app.useStaticAssets(join(__dirname, '..', 'public'));

  // Endpoint /health giữ tương thích ngược (song song với /api/v1/health)
  app.getHttpAdapter().get('/health', (_req: any, res: any) => {
    res.json({
      status: 'ok',
      service: 'DKPharma Unified Backend (Attendance + Request)',
      timestamp: new Date().toISOString(),
    });
  });

  // SPA fallback cho FE Chấm công (public/index.html)
  const spaIndexPath = join(__dirname, '..', 'public', 'index.html');
  app.use((req: any, res: any, next: () => void) => {
    if (
      req.method === 'GET' &&
      req.path !== '/' &&
      !req.path.startsWith('/api') &&
      !req.path.startsWith('/health') &&
      !req.path.startsWith('/docs') &&
      !req.path.startsWith('/uploads') &&
      !req.path.startsWith('/socket.io') &&
      !req.path.startsWith('/.well-known') &&
      !/\.[a-zA-Z0-9]+$/.test(req.path)
    ) {
      return res.sendFile(spaIndexPath);
    }
    next();
  });

  app.setGlobalPrefix('api/v1', {
    exclude: ['docs', 'docs/(.*)', '.well-known', '.well-known/(.*)'],
  });

  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new LoggingInterceptor());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('DK Pharma — Unified Attendance & Request API')
    .setDescription(
      'Backend hợp nhất cho Hệ thống Chấm công & Lương (MySQL mitacosql) và Hệ thống Quản lý Đề xuất Phê duyệt DK Request (Prisma 7 / MySQL dkdatabase). Phục vụ độc lập 2 Frontend tách biệt.',
    )
    .setVersion('2.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'Authorization',
        in: 'header',
      },
      'JWT-auth',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      filter: true,
      docExpansion: 'none',
    },
  });

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  logger.log(`🚀 Unified DKPharma Backend (Attendance + Request) running on http://localhost:${port}/api/v1`);
  logger.log(`📄 Swagger Docs available on http://localhost:${port}/docs`);
}

void bootstrap();
