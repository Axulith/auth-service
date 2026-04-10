import { Injectable } from '@nestjs/common';
import { AccessTokenService } from 'src/common/services/access-token.service';
import type { ValidateAccessTokenResponse } from '../../../../grpc/generated/auth/v1/auth';

export interface ITokensService {
  validateAccessToken(params: {
    token?: string;
  }): Promise<ValidateAccessTokenResponse>;
}

@Injectable()
export class TokensService implements ITokensService {
  constructor(private readonly accessTokenService: AccessTokenService) {}

  async validateAccessToken(params: {
    token?: string;
  }): Promise<ValidateAccessTokenResponse> {
    const ctx = await this.accessTokenService.verifyTokenString(params.token);
    if (!ctx) {
      return { valid: false, subject: '' };
    }
    return { valid: true, subject: ctx.userId };
  }
}
