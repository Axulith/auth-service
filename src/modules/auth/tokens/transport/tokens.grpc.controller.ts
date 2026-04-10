import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import type {
  ValidateAccessTokenRequest,
  ValidateAccessTokenResponse,
} from '../../../../grpc/generated/auth/v1/auth';
import { TokensService } from '../application/tokens.service';

@Controller()
export class TokensGrpcController {
  constructor(private readonly tokensService: TokensService) {}

  @GrpcMethod('AuthService', 'ValidateAccessToken')
  validateAccessToken(
    payload: ValidateAccessTokenRequest,
  ): Promise<ValidateAccessTokenResponse> {
    return this.tokensService.validateAccessToken({
      token: payload.accessToken,
    });
  }
}
