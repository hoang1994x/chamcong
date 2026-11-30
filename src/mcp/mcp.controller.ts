import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import { McpOAuthService } from './mcp-oauth.service';
import { JsonRpcRequest, McpService } from './mcp.service';

@ApiExcludeController()
@Controller('mcp')
export class McpController {
  constructor(
    private readonly oauthService: McpOAuthService,
    private readonly mcpService: McpService,
  ) {}

  @Post()
  async handleMcpPost(@Req() req: any, @Res() res: any) {
    const origin = this.oauthService.getOrigin(req);
    let ctx;
    try {
      ctx = await this.oauthService.authenticateRequest(req.headers || {});
    } catch (err: any) {
      res.setHeader(
        'WWW-Authenticate',
        `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`,
      );
      return res.status(HttpStatus.UNAUTHORIZED).json({
        error: 'unauthorized',
        error_description: err?.message || 'Unauthorized',
      });
    }

    const sessionId =
      String(req.headers['mcp-session-id'] || '').trim() || randomUUID();
    res.setHeader('Mcp-Session-Id', sessionId);

    const body = req.body;
    if (Array.isArray(body)) {
      const responses = (
        await Promise.all(
          body.map((item: JsonRpcRequest) =>
            this.mcpService.handleJsonRpc(item, ctx),
          ),
        )
      ).filter((r) => r !== null);
      if (responses.length === 0) {
        return res.status(HttpStatus.ACCEPTED).send();
      }
      return res.status(HttpStatus.OK).json(responses);
    }

    if (!body || typeof body !== 'object' || !body.method) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        jsonrpc: '2.0',
        id: body?.id ?? null,
        error: { code: -32600, message: 'Invalid JSON-RPC request' },
      });
    }

    const result = await this.mcpService.handleJsonRpc(body, ctx);
    if (result === null) {
      return res.status(HttpStatus.ACCEPTED).send();
    }

    const accept = String(req.headers.accept || '');
    if (accept.includes('text/event-stream') && !accept.includes('application/json')) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.status(HttpStatus.OK).send(`event: message\ndata: ${JSON.stringify(result)}\n\n`);
      return;
    }

    return res.status(HttpStatus.OK).json(result);
  }

  @Get()
  async handleMcpGet(@Req() req: any, @Res() res: any) {
    const origin = this.oauthService.getOrigin(req);
    try {
      await this.oauthService.authenticateRequest(req.headers || {});
    } catch (err: any) {
      res.setHeader(
        'WWW-Authenticate',
        `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`,
      );
      return res.status(HttpStatus.UNAUTHORIZED).json({
        error: 'unauthorized',
        error_description: err?.message || 'Unauthorized',
      });
    }

    const accept = String(req.headers.accept || '');
    if (accept.includes('text/event-stream')) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      res.write(': connected\n\n');
      const keepAlive = setInterval(() => {
        if (!res.writableEnded) res.write(': ping\n\n');
      }, 25000);
      req.on('close', () => clearInterval(keepAlive));
      return;
    }

    return res.status(HttpStatus.OK).json({
      name: 'dkpharma-attendance-mcp',
      version: '2.0.0',
      transport: 'streamable-http',
      endpoint: `${origin}/api/v1/mcp`,
    });
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  handleMcpDelete() {
    return;
  }

  @Get('oauth/authorize')
  authorize(
    @Query('client_id') clientId: string,
    @Query('redirect_uri') redirectUri: string,
    @Query('state') state: string,
    @Query('code_challenge') codeChallenge: string,
    @Query('code_challenge_method') codeChallengeMethod: string,
    @Query('scope') scope: string,
    @Res() res: any,
  ) {
    const sessionId = this.oauthService.createAuthSession({
      clientId,
      redirectUri,
      state,
      codeChallenge,
      codeChallengeMethod,
      scope,
    });
    const callbackPath = `/api/v1/mcp/oauth/callback?session=${encodeURIComponent(sessionId)}`;
    return res.redirect(`/login?redirect=${encodeURIComponent(callbackPath)}`);
  }

  @Get('oauth/callback')
  async oauthCallback(
    @Query('session') sessionId: string,
    @Query('token') token: string,
    @Res() res: any,
  ) {
    try {
      const redirectUrl = await this.oauthService.completeOAuthCallback(
        sessionId,
        token,
      );
      return res.redirect(redirectUrl);
    } catch (err: any) {
      return res.status(HttpStatus.BAD_REQUEST).send(
        `<html><body style="font-family:sans-serif;padding:24px;"><h3>Lỗi xác thực MCP OAuth</h3><p>${String(err?.message || 'Thất bại')}</p></body></html>`,
      );
    }
  }

  @Post('oauth/token')
  exchangeToken(@Req() req: any, @Res() res: any) {
    try {
      const result = this.oauthService.exchangeToken(req.body || {});
      return res.status(HttpStatus.OK).json(result);
    } catch (err: any) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        error: 'invalid_grant',
        error_description: err?.message || 'Token exchange failed',
      });
    }
  }

  @Post('oauth/register')
  registerClient(@Req() req: any) {
    return this.oauthService.registerClient(req.body || {});
  }
}
