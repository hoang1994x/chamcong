import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  Headers,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { AuthService as AttendanceAuthService } from '../../auth/auth.service';
import { AuthService } from './auth.service';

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
  const cookies = parseCookies(
    typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined,
  );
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
    private readonly attendanceAuthService: AttendanceAuthService,
    private readonly configService: ConfigService,
  ) {}

  private buildCookieOptions(req: HttpRequestLike) {
    const isHttps =
      req.secure ||
      String(req.headers['x-forwarded-proto'] || '').includes('https');
    const domain =
      this.configService.get<string>('COOKIE_DOMAIN')?.trim() || undefined;
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: isHttps,
      path: '/',
      ...(domain ? { domain } : {}),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    };
  }

  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @ApiOperation({
    summary:
      'Đăng nhập hợp nhất (hỗ trợ cả Chấm công qua username và DK Request qua email)',
    description:
      'Nếu gửi `{ username, password }` sẽ xác thực luồng Chấm công (HRM + HttpOnly Cookie). Nếu gửi `{ email, password }` sẽ xác thực luồng DK Request (JWT + RBAC).',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        username: { type: 'string', description: 'Tên đăng nhập (FE Chấm công)' },
        email: { type: 'string', description: 'Email đăng nhập (FE Request)' },
        password: { type: 'string', description: 'Mật khẩu đăng nhập' },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Đăng nhập thành công' })
  @Post(['login', 'login/'])
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: any,
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    // Luồng FE Chấm công & App Mobile APK (gửi username và không có client='request')
    if (body?.username && !body?.email && body?.client !== 'request') {
      const result = await this.attendanceAuthService.loginWithHrm(
        String(body.username),
        String(body.password || ''),
      );
      const cookieOpts = this.buildCookieOptions(req);
      res.cookie('dk_access_token', result.accessToken, cookieOpts);
      res.cookie('access_token', result.accessToken, cookieOpts);
      return {
        accessToken: result.accessToken,
        hrmId: result.hrmId,
        user: result.user,
      };
    }

    // Luồng FE DK Request (hỗ trợ cả Username HRM, Mã NV lẫn Email)
    const identifier = body?.username || body?.email;
    const password = body?.password || body?.passWord;
    const user = await this.authService.validateUserCredentials(
      identifier,
      password,
    );
    const loginRes = await this.authService.login(user);
    // Luôn set HttpOnly Cookie dùng chung để chuyển sang Chấm công không phải đăng nhập lại
    const cookieOpts = this.buildCookieOptions(req);
    const sharedToken = user?._hrmAccessToken || loginRes.token;
    if (sharedToken) {
      res.cookie('dk_access_token', sharedToken, cookieOpts);
      res.cookie('access_token', sharedToken, cookieOpts);
    }
    return loginRes;
  }

  // ===== ENDPOINTS CHO FE CHẤM CÔNG =====

  @Get('me')
  @ApiOperation({
    summary: 'Lấy thông tin người dùng Chấm công hiện tại từ Cookie / Bearer Token',
  })
  async me(@Req() req: HttpRequestLike) {
    const token = extractToken(req);
    const cookieHeader =
      typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined;
    const user = await this.attendanceAuthService.getMeFromHrmOrToken(
      token,
      cookieHeader,
    );
    return { user };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Khôi phục / làm mới phiên đăng nhập Chấm công từ Cookie' })
  async refreshAttendance(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    const token = extractToken(req);
    const cookieHeader =
      typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined;
    const result = await this.attendanceAuthService.refreshFromHrm(
      cookieHeader,
      token,
    );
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
  @ApiOperation({ summary: 'Đăng xuất phiên Chấm công và xóa JWT Cookie' })
  async logoutAttendance(@Res({ passthrough: true }) res: HttpResponseLike) {
    const domain =
      this.configService.get<string>('COOKIE_DOMAIN')?.trim() || undefined;
    const clearOpts = { path: '/', ...(domain ? { domain } : {}) };
    for (const name of COOKIE_NAMES) {
      res.clearCookie(name, clearOpts);
    }
    return { ok: true };
  }

  // ===== ENDPOINTS CHO FE DK REQUEST =====

  @ApiOperation({
    summary: 'Kiểm tra tính hợp lệ của JWT Token hiện tại (DK Request)',
  })
  @ApiQuery({ name: 'token', required: false })
  @ApiBearerAuth('JWT-auth')
  @Get(['checktoken', 'checktoken/'])
  async checkToken(
    @Req() req: HttpRequestLike,
    @Query('token') queryToken?: string,
    @Headers('authorization') authHeader?: string,
  ) {
    let token = queryToken;
    if (!token && authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    }
    if (!token) {
      token = extractToken(req);
    }

    // 1. Thử xác thực bằng JWT nội bộ (DK Request)
    if (token) {
      try {
        const res = await this.authService.checkToken(token);
        return {
          ...res,
          token,
          accessToken: token,
        };
      } catch {
        // Có thể là HRM JWT từ phiên Chấm công -> fallback sang bước 2
      }
    }

    // 2. Fallback SSO từ phiên Chấm công / HRM Cookie (dk_access_token)
    const cookieHeader =
      typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined;
    const hrmProfile = await this.attendanceAuthService.getMeFromHrmOrToken(
      token,
      cookieHeader,
    );
    return this.authService.exchangeHrmProfileToRequestSession(hrmProfile);
  }

  @ApiOperation({ summary: 'Đăng nhập một lần (SSO) từ HRM qua POST (DK Request)' })
  @Post('sso/hrm')
  @HttpCode(HttpStatus.OK)
  async ssoHrmPost(
    @Body() body: any,
    @Headers('authorization') authHeader?: string,
  ) {
    let token = body?.token || body?.accessToken || body?.sso_token;
    if (!token && authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }
    return this.authService.checkToken(token);
  }

  @ApiOperation({ summary: 'Đăng nhập một lần (SSO) từ HRM qua GET (DK Request)' })
  @Get('sso/hrm')
  async ssoHrmGet(
    @Query('token') queryToken?: string,
    @Query('accessToken') accessToken?: string,
  ) {
    const token = queryToken || accessToken;
    return this.authService.checkToken(token);
  }

  @ApiOperation({ summary: 'Đăng xuất tài khoản và thu hồi Refresh Token (DK Request)' })
  @Delete(['logout', 'logout/'])
  @HttpCode(HttpStatus.OK)
  async logoutRequest(
    @Body() body: any,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    const domain =
      this.configService.get<string>('COOKIE_DOMAIN')?.trim() || undefined;
    const clearOpts = { path: '/', ...(domain ? { domain } : {}) };
    for (const name of COOKIE_NAMES) {
      res.clearCookie(name, clearOpts);
    }
    const id = body?.id || body?.user_id;
    return this.authService.logout(id);
  }

  @ApiOperation({ summary: 'Cấp lại cặp Access Token & Refresh Token mới (DK Request)' })
  @Post(['refresh-token', 'refresh-token/'])
  @HttpCode(HttpStatus.OK)
  async refreshToken(@Body('refreshToken') refreshToken: string) {
    return this.authService.refreshToken(refreshToken);
  }
}
