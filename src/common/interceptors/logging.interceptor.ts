import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request } from 'express';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest<Request>();
    const { method, url } = req;
    const now = Date.now();

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - now;
        // Ghi log cảnh báo nếu request xử lý quá 500ms
        if (duration > 500) {
          this.logger.warn(
            `🐢 [SLOW API] ${method} ${url} completed in ${duration}ms`,
          );
        } else {
          this.logger.log(`⚡ ${method} ${url} +${duration}ms`);
        }
      }),
    );
  }
}
