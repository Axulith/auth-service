import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { CredentialsService } from '../application/credentials.service';
import type {
  SignInWithPasswordRequest,
  SignInWithPasswordResponse,
  SignUpWithPasswordRequest,
  SignUpWithPasswordResponse,
} from '../../../../grpc/generated/auth/v1/auth';

@Controller()
export class CredentialsGrpcController {
  constructor(private readonly credentialsService: CredentialsService) {}

  @GrpcMethod('AuthService', 'SignUpWithPassword')
  async signUpWithPassword(
    request: SignUpWithPasswordRequest,
  ): Promise<SignUpWithPasswordResponse> {
    return this.credentialsService.signUpWithPassword({
      userId: request.userId,
      email: request.email,
      password: request.password,
    });
  }

  @GrpcMethod('AuthService', 'SignInWithPassword')
  async signInWithPassword(
    request: SignInWithPasswordRequest,
  ): Promise<SignInWithPasswordResponse> {
    return this.credentialsService.signInWithPassword({
      email: request.email,
      password: request.password,
      deviceId: request.deviceId,
      userAgent: request.userAgent,
      ipAddress: request.ipAddress,
      frontendAppCategory: request.frontendAppCategory,
    });
  }
}
