import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser, Roles } from '../decorators';
import { JwtAuthGuard, RolesGuard } from '../guards';
import type { AuthenticatedUser } from '../interfaces';

@Controller('auth')
@UseGuards(JwtAuthGuard)
export class ResourceServerAuthController {
  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class ResourceServerAdminController {
  @Get('test')
  test(): { ok: true; scope: string } {
    return { ok: true, scope: 'admin' };
  }
}
