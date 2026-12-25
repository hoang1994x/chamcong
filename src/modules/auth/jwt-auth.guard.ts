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

  private extractTokenFromCookie(cookieHeader?: string): string | null {
    if (!cookieHeader) return null;
    const names = ['dk_access_token', 'access_token', 'token'];
    const map: Record<string, string> = {};
    for (const part of cookieHeader.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k) map[k] = decodeURIComponent(v);
    }
    for (const n of names) {
      if (map[n]) return map[n];
    }
    return null;
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;
    let token: string | null = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else {
      token = this.extractTokenFromCookie(
        typeof request.headers.cookie === 'string'
          ? request.headers.cookie
          : undefined,
      );
    }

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
