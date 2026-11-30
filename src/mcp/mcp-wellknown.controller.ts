import { Controller, Get, Req } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { McpOAuthService } from './mcp-oauth.service';

@ApiExcludeController()
@Controller('.well-known')
export class McpWellKnownController {
  constructor(private readonly oauthService: McpOAuthService) {}

  @Get('oauth-protected-resource')
  getProtectedResource(@Req() req: any) {
    return this.oauthService.getProtectedResourceMetadata(
      this.oauthService.getOrigin(req),
    );
  }

  @Get('oauth-protected-resource/api/v1/mcp')
  getProtectedResourceScoped(@Req() req: any) {
    return this.oauthService.getProtectedResourceMetadata(
      this.oauthService.getOrigin(req),
    );
  }

  @Get('oauth-authorization-server')
  getAuthorizationServer(@Req() req: any) {
    return this.oauthService.getAuthorizationServerMetadata(
      this.oauthService.getOrigin(req),
    );
  }
}
