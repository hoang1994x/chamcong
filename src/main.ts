import 'reflect-metadata';
import { join } from 'path';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.useBodyParser('json', { limit: '10mb' });
  app.useBodyParser('urlencoded', { limit: '10mb', extended: true });

  app.enableCors({
    origin: true,
    credentials: true,
  });

  app.useStaticAssets(join(__dirname, '..', 'public'));

  // SPA fallback: trả về index.html khi F5 hoặc truy cập trực tiếp các route của React Router
  const spaIndexPath = join(__dirname, '..', 'public', 'index.html');
  app.use((req: any, res: any, next: () => void) => {
    if (
      req.method === 'GET' &&
      req.path !== '/' &&
      !req.path.startsWith('/api') &&
      !req.path.startsWith('/health') &&
      !req.path.startsWith('/docs') &&
      !req.path.startsWith('/.well-known') &&
      !/\.[a-zA-Z0-9]+$/.test(req.path)
    ) {
      return res.sendFile(spaIndexPath);
    }
    next();
  });

  app.setGlobalPrefix('api/v1', {
    exclude: ['health', 'docs', 'docs/(.*)', '.well-known', '.well-known/(.*)'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('DK Pharma - Attendance Service RESTful API')
    .setDescription(
      'Tài liệu đặc tả chuẩn RESTful API cho Hệ thống Chấm công Trực tiếp & Quản lý Phân quyền Nội bộ DK Pharma',
    )
    .setVersion('1.0.0')
    .addTag('Employees', 'Quản lý danh sách nhân sự, chi tiết hồ sơ và gắn mã máy chấm công (User ID)')
    .addTag('Attendance Records', 'Tra cứu nhật ký quẹt thẻ (raw logs), bảng tổng hợp ngày/tháng và xuất báo cáo Excel')
    .addTag('Requests', 'Quản lý đơn từ phê duyệt (nghỉ phép, làm thêm OT, bù chấm công, công tác) liên thông App Request')
    .addTag('Devices', 'Giám sát kết nối máy chấm công Ronald Jack, Socket Realtime và tiến trình Auto Sync')
    .addTag('Settings', 'Thiết lập quy tắc chấm công (thứ 7, đi muộn/về sớm), danh mục ca làm việc, ngày lễ và phân ca')
    .addTag('HRM Integration', 'Các endpoint tích hợp đồng bộ nhân sự với hệ thống HRM bên ngoài')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
}

void bootstrap();
