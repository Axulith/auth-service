import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import type {
  RefreshSessionRequest,
  RefreshSessionResponse,
  SignOutAllSessionsRequest,
  SignOutAllSessionsResponse,
  SignOutRequest,
  SignOutResponse,
} from '../../../../grpc/generated/auth/v1/auth';
import { SessionsService } from '../application/sessions.service';

@Controller()
export class SessionsGrpcController {
  constructor(private readonly sessionsService: SessionsService) {}

  @GrpcMethod('AuthService', 'RefreshSession')
  async refreshSession(
    request: RefreshSessionRequest,
  ): Promise<RefreshSessionResponse> {
    return this.sessionsService.refreshSession({
      refreshToken: request.refreshToken,
      userAgent: request.userAgent,
      ipAddress: request.ipAddress,
    });
  }

  @GrpcMethod('AuthService', 'SignOut')
  async signOut(request: SignOutRequest): Promise<SignOutResponse> {
    return this.sessionsService.signOut(request.sessionId, request.accessToken);
  }

  @GrpcMethod('AuthService', 'SignOutAllSessions')
  async signOutAllSessions(
    request: SignOutAllSessionsRequest,
  ): Promise<SignOutAllSessionsResponse> {
    return this.sessionsService.signOutAllSessions(
      request.userId,
      request.accessToken,
    );
  }
}
