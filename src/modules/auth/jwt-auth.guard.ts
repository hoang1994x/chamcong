import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader) {
      throw new UnauthorizedException({
        error: 'Authorization header is required',
      });
    }

    if (!authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        error: 'Invalid authorization format. Expected: Bearer <token>',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedException({ error: 'Token is required' });
    }

    try {
      const secret = this.configService.get<string>('jwt.secret');
      if (!secret) {
        throw new UnauthorizedException({ error: 'Server auth secret is not configured' });
      }
      const decoded = this.jwtService.verify(token, { secret });

      // Gán vào req tương thích với cả phong cách NestJS và Express cũ
      request.user = decoded;
      request.auth = decoded;
      request.auth.employee_code =
        decoded.username || decoded.employee_code || decoded.id;

      return true;
    } catch (err: any) {
      throw new UnauthorizedException({
        error: 'Invalid token',
        detail: err.message || err,
      });
    }
  }
}

export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
