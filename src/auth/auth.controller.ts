import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';

interface HttpRequestLike {
  secure?: boolean;
  headers: Record<string, string | string[] | undefined>;
}

interface HttpResponseLike {
  cookie(name: string, val: string, options?: Record<string, unknown>): void;
  clearCookie(name: string, options?: Record<string, unknown>): void;
}

const COOKIE_NAMES = ['dk_access_token', 'access_token', 'token'];

function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function extractToken(req: HttpRequestLike): string | undefined {
  const authHeader = String(req.headers.authorization || '');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined);
  for (const name of COOKIE_NAMES) {
    if (cookies[name]) return cookies[name];
  }
  return undefined;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  private buildCookieOptions(req: HttpRequestLike) {
    const isHttps =
      req.secure ||
      String(req.headers['x-forwarded-proto'] || '').includes('https');
    const domain = this.configService.get<string>('COOKIE_DOMAIN')?.trim() || undefined;
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: isHttps,
      path: '/',
      ...(domain ? { domain } : {}),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng nhập qua HRM và lưu JWT vào HttpOnly Cookie' })
  @ApiResponse({ status: 200, description: 'Đăng nhập thành công, trả về accessToken và hồ sơ người dùng' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    const result = await this.authService.loginWithHrm(dto.username, dto.password);
    const cookieOpts = this.buildCookieOptions(req);
    res.cookie('dk_access_token', result.accessToken, cookieOpts);
    res.cookie('access_token', result.accessToken, cookieOpts);

    return {
      accessToken: result.accessToken,
      hrmId: result.hrmId,
      user: result.user,
    };
  }

  @Get('me')
  @ApiOperation({ summary: 'Lấy thông tin người dùng hiện tại từ JWT Cookie hoặc Bearer Token' })
  async me(@Req() req: HttpRequestLike) {
    const token = extractToken(req);
    const cookieHeader = typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined;
    const user = await this.authService.getMeFromHrmOrToken(token, cookieHeader);
    return { user };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Khôi phục / làm mới phiên đăng nhập từ Cookie' })
  async refresh(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    const token = extractToken(req);
    const cookieHeader = typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined;
    const result = await this.authService.refreshFromHrm(cookieHeader, token);
    const cookieOpts = this.buildCookieOptions(req);
    res.cookie('dk_access_token', result.accessToken, cookieOpts);
    res.cookie('access_token', result.accessToken, cookieOpts);
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng xuất và xóa JWT Cookie' })
  async logout(@Res({ passthrough: true }) res: HttpResponseLike) {
    const domain = this.configService.get<string>('COOKIE_DOMAIN')?.trim() || undefined;
    const clearOpts = { path: '/', ...(domain ? { domain } : {}) };
    for (const name of COOKIE_NAMES) {
      res.clearCookie(name, clearOpts);
    }
    return { ok: true };
  }
}
