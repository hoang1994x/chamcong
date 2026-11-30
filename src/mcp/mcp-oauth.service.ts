import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { AuthService, AuthUserProfile } from '../auth/auth.service';
import { AttendanceSettingsService } from '../settings/services/attendance-settings.service';

export interface McpAuthContext {
  user: AuthUserProfile;
  dataScope: 'self' | 'department' | 'all';
  permissions: Record<string, any>;
  authMethod: 'oauth' | 'bearer' | 'api_key';
}

interface PendingOAuthSession {
  clientId: string;
  redirectUri: string;
  state?: string;
  codeChallenge?: string;
  codeChallengeMethod?: string;
  scope?: string;
  expiresAt: number;
}

interface AuthCodeRecord {
  user: AuthUserProfile;
  hrmToken: string;
  redirectUri: string;
  codeChallenge?: string;
  codeChallengeMethod?: string;
  scope?: string;
  expiresAt: number;
}

interface AccessTokenRecord {
  user: AuthUserProfile;
  hrmToken: string;
  scope?: string;
  expiresAt: number;
}

@Injectable()
export class McpOAuthService {
  private readonly pendingSessions = new Map<string, PendingOAuthSession>();
  private readonly authCodes = new Map<string, AuthCodeRecord>();
  private readonly accessTokens = new Map<string, AccessTokenRecord>();
  private readonly refreshTokens = new Map<string, AccessTokenRecord>();
  private readonly registeredClients = new Map<string, Record<string, any>>();

  constructor(
    private readonly configService: ConfigService,
    private readonly authService: AuthService,
    private readonly settingsService: AttendanceSettingsService,
  ) {}

  private cleanupExpired(): void {
    const now = Date.now();
    for (const [k, v] of this.pendingSessions.entries()) {
      if (v.expiresAt <= now) this.pendingSessions.delete(k);
    }
    for (const [k, v] of this.authCodes.entries()) {
      if (v.expiresAt <= now) this.authCodes.delete(k);
    }
    for (const [k, v] of this.accessTokens.entries()) {
      if (v.expiresAt <= now) this.accessTokens.delete(k);
    }
    for (const [k, v] of this.refreshTokens.entries()) {
      if (v.expiresAt <= now) this.refreshTokens.delete(k);
    }
  }

  getOrigin(req: {
    protocol?: string;
    secure?: boolean;
    headers: Record<string, string | string[] | undefined>;
  }): string {
    const protoHeader = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const proto = protoHeader || (req.secure ? 'https' : req.protocol || 'http');
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000')
      .split(',')[0]
      .trim();
    return `${proto}://${host}`;
  }

  getProtectedResourceMetadata(origin: string) {
    return {
      resource: `${origin}/api/v1/mcp`,
      authorization_servers: [origin],
      bearer_methods_supported: ['header'],
      scopes_supported: ['attendance:read'],
    };
  }

  getAuthorizationServerMetadata(origin: string) {
    return {
      issuer: origin,
      authorization_endpoint: `${origin}/api/v1/mcp/oauth/authorize`,
      token_endpoint: `${origin}/api/v1/mcp/oauth/token`,
      registration_endpoint: `${origin}/api/v1/mcp/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256', 'plain'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
      scopes_supported: ['attendance:read'],
    };
  }

  registerClient(body: Record<string, any>) {
    const clientId = `mcp_client_${randomBytes(12).toString('hex')}`;
    const record = {
      client_id: clientId,
      client_name: String(body?.client_name || 'AI MCP Client'),
      redirect_uris: Array.isArray(body?.redirect_uris) ? body.redirect_uris : [],
      grant_types: Array.isArray(body?.grant_types)
        ? body.grant_types
        : ['authorization_code', 'refresh_token'],
      response_types: Array.isArray(body?.response_types) ? body.response_types : ['code'],
      token_endpoint_auth_method: String(body?.token_endpoint_auth_method || 'none'),
      client_id_issued_at: Math.floor(Date.now() / 1000),
    };
    this.registeredClients.set(clientId, record);
    return record;
  }

  createAuthSession(params: {
    clientId: string;
    redirectUri: string;
    state?: string;
    codeChallenge?: string;
    codeChallengeMethod?: string;
    scope?: string;
  }): string {
    this.cleanupExpired();
    if (!params.redirectUri) {
      throw new UnauthorizedException('Thiếu redirect_uri cho OAuth.');
    }
    const sessionId = randomBytes(24).toString('hex');
    this.pendingSessions.set(sessionId, {
      clientId: params.clientId || 'mcp_client',
      redirectUri: params.redirectUri,
      state: params.state,
      codeChallenge: params.codeChallenge,
      codeChallengeMethod: params.codeChallengeMethod || 'S256',
      scope: params.scope || 'attendance:read',
      expiresAt: Date.now() + 10 * 60 * 1000,
    });
    return sessionId;
  }

  async completeOAuthCallback(sessionId: string, token?: string): Promise<string> {
    this.cleanupExpired();
    const session = this.pendingSessions.get(sessionId);
    if (!session) {
      throw new UnauthorizedException('Phiên đăng nhập MCP OAuth đã hết hạn hoặc không hợp lệ.');
    }
    if (!token) {
      throw new UnauthorizedException('Thiếu token xác thực từ trang đăng nhập.');
    }

    const user = await this.authService.getMeFromHrmOrToken(token);
    this.pendingSessions.delete(sessionId);

    const code = randomBytes(24).toString('hex');
    this.authCodes.set(code, {
      user,
      hrmToken: token,
      redirectUri: session.redirectUri,
      codeChallenge: session.codeChallenge,
      codeChallengeMethod: session.codeChallengeMethod,
      scope: session.scope,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    const target = new URL(session.redirectUri);
    target.searchParams.set('code', code);
    if (session.state) {
      target.searchParams.set('state', session.state);
    }
    return target.toString();
  }

  exchangeToken(body: Record<string, any>) {
    this.cleanupExpired();
    const grantType = String(body?.grant_type || 'authorization_code');

    if (grantType === 'refresh_token') {
      const refreshToken = String(body?.refresh_token || '').trim();
      const stored = this.refreshTokens.get(refreshToken);
      if (!stored || stored.expiresAt <= Date.now()) {
        throw new UnauthorizedException('Refresh token không hợp lệ hoặc đã hết hạn.');
      }
      const newAccess = `dkmcp_${randomBytes(32).toString('hex')}`;
      const newRefresh = `dkmcpr_${randomBytes(32).toString('hex')}`;
      this.accessTokens.set(newAccess, {
        user: stored.user,
        hrmToken: stored.hrmToken,
        scope: stored.scope,
        expiresAt: Date.now() + 24 * 60 * 60 * 1000,
      });
      this.refreshTokens.delete(refreshToken);
      this.refreshTokens.set(newRefresh, {
        user: stored.user,
        hrmToken: stored.hrmToken,
        scope: stored.scope,
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
      });
      return {
        access_token: newAccess,
        token_type: 'Bearer',
        expires_in: 86400,
        refresh_token: newRefresh,
        scope: stored.scope || 'attendance:read',
      };
    }

    const code = String(body?.code || '').trim();
    const record = this.authCodes.get(code);
    if (!record || record.expiresAt <= Date.now()) {
      throw new UnauthorizedException('Authorization code không hợp lệ hoặc đã hết hạn.');
    }
    this.authCodes.delete(code);

    if (body?.redirect_uri && String(body.redirect_uri) !== record.redirectUri) {
      throw new UnauthorizedException('redirect_uri không khớp.');
    }

    if (record.codeChallenge) {
      const verifier = String(body?.code_verifier || '');
      if (!verifier) {
        throw new UnauthorizedException('Thiếu code_verifier (PKCE).');
      }
      const method = (record.codeChallengeMethod || 'S256').toUpperCase();
      const computed =
        method === 'PLAIN'
          ? verifier
          : createHash('sha256').update(verifier).digest('base64url');
      if (computed !== record.codeChallenge) {
        throw new UnauthorizedException('PKCE code_verifier không hợp lệ.');
      }
    }

    const accessToken = `dkmcp_${randomBytes(32).toString('hex')}`;
    const refreshToken = `dkmcpr_${randomBytes(32).toString('hex')}`;

    this.accessTokens.set(accessToken, {
      user: record.user,
      hrmToken: record.hrmToken,
      scope: record.scope,
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    });
    this.refreshTokens.set(refreshToken, {
      user: record.user,
      hrmToken: record.hrmToken,
      scope: record.scope,
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    });

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 86400,
      refresh_token: refreshToken,
      scope: record.scope || 'attendance:read',
    };
  }

  async authenticateRequest(headers: Record<string, string | string[] | undefined>): Promise<McpAuthContext> {
    this.cleanupExpired();
    const authHeader = String(headers.authorization || '').trim();
    const apiKeyHeader = String(headers['x-api-key'] || '').trim();
    const bearer = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const token = bearer || apiKeyHeader;

    if (!token) {
      throw new UnauthorizedException('Thiếu Bearer Token hoặc API Key để kết nối MCP.');
    }

    // 1. Static MCP_API_KEY from .env (optional service key)
    const configuredKey = this.configService.get<string>('MCP_API_KEY')?.trim();
    if (configuredKey && token === configuredKey) {
      const adminUser: AuthUserProfile = {
        employeeCode: 'MCP_SERVICE',
        machineUserId: null,
        employeeName: 'MCP AI Service',
        departmentName: 'System',
        title: 'AI Integration',
        role: 'admin',
      };
      const roleInfo = await this.resolveRolePermissions('admin');
      return {
        user: adminUser,
        dataScope: 'all',
        permissions: roleInfo.permissions,
        authMethod: 'api_key',
      };
    }

    // 2. Issued MCP OAuth access token
    const oauthRecord = this.accessTokens.get(token);
    if (oauthRecord && oauthRecord.expiresAt > Date.now()) {
      const roleInfo = await this.resolveRolePermissions(oauthRecord.user.role);
      return {
        user: oauthRecord.user,
        dataScope: roleInfo.dataScope,
        permissions: roleInfo.permissions,
        authMethod: 'oauth',
      };
    }

    // 3. Direct HRM / App Bearer JWT token
    const user = await this.authService.getMeFromHrmOrToken(token);
    const roleInfo = await this.resolveRolePermissions(user.role);
    return {
      user,
      dataScope: roleInfo.dataScope,
      permissions: roleInfo.permissions,
      authMethod: 'bearer',
    };
  }

  private async resolveRolePermissions(roleKey: string): Promise<{
    dataScope: 'self' | 'department' | 'all';
    permissions: Record<string, any>;
  }> {
    try {
      const roles = await this.settingsService.listRoles();
      const matched = roles.find((r) => r.roleKey === roleKey);
      if (matched) {
        return {
          dataScope: (matched.dataScope || 'self') as 'self' | 'department' | 'all',
          permissions: matched.permissions || {},
        };
      }
    } catch {
      // Fallback below
    }
    return {
      dataScope: roleKey === 'admin' || roleKey === 'hr' || roleKey === 'director' ? 'all' : 'self',
      permissions: {},
    };
  }
}
