import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import type {
  GetIdentityByEmailRequest,
  GetIdentityByEmailResponse,
  GetIdentityByUserIdRequest,
  GetIdentityByUserIdResponse,
} from '../../../../grpc/generated/auth/v1/auth';
import { IdentityService } from '../application/identity.service';

@Controller()
export class IdentityGrpcController {
  constructor(private readonly identityService: IdentityService) {}

  @GrpcMethod('AuthService', 'GetIdentityByUserId')
  async getIdentityByUserId(
    request: GetIdentityByUserIdRequest,
  ): Promise<GetIdentityByUserIdResponse> {
    return this.identityService.getIdentityByUserId(request.userId);
  }

  @GrpcMethod('AuthService', 'GetIdentityByEmail')
  async getIdentityByEmail(
    request: GetIdentityByEmailRequest,
  ): Promise<GetIdentityByEmailResponse> {
    return this.identityService.getIdentityByEmail(request.email);
  }
}
