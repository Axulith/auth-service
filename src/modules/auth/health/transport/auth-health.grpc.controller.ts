import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import type { GetAuthStatusResponse } from '../../../../grpc/generated/auth/v1/auth';
import { AuthService } from '../../auth.service';

@Controller()
export class AuthHealthGrpcController {
  constructor(private readonly authService: AuthService) {}

  @GrpcMethod('AuthService', 'GetAuthStatus')
  getAuthStatus(): GetAuthStatusResponse {
    return this.authService.getAuthStatus();
  }
}
