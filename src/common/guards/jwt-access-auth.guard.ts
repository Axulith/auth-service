import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** Use on HTTP routes that must present `Authorization: Bearer <access_token>`. */
@Injectable()
export class JwtAccessAuthGuard extends AuthGuard('jwt-access') {}
