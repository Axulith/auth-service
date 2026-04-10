import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

type HttpRequestLog = {
  correlationId?: string;
  method?: string;
  url?: string;
};

type GrpcMetadata = {
  get?: (key: string) => unknown[];
};

type RpcDataWithCorrelation = {
  __correlationId?: string;
};

type RpcContextLike = {
  metadata?: GrpcMetadata;
};

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('AuthRequest');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const start = Date.now();
    const info = this.getRequestInfo(context);

    return next.handle().pipe(
      tap({
        next: () => {
          const durationMs = Date.now() - start;
          this.logger.log(
            `[AuthService][Request] ${info.target} completed in ${durationMs}ms | correlationId=${info.correlationId}`,
          );
        },
        error: (error: unknown) => {
          const durationMs = Date.now() - start;
          const errorMessage =
            error instanceof Error ? error.message : 'Unknown error';
          this.logger.error(
            `[AuthService][RequestError] ${info.target} failed in ${durationMs}ms | correlationId=${info.correlationId} | error=${errorMessage}`,
          );
        },
      }),
    );
  }

  private getRequestInfo(context: ExecutionContext): {
    correlationId: string;
    target: string;
  } {
    if (context.getType<'http' | 'rpc'>() === 'rpc') {
      const rpc = context.switchToRpc();
      const data = rpc.getData<RpcDataWithCorrelation | undefined>();
      const metadata = rpc.getContext<RpcContextLike | undefined>()?.metadata;
      const metadataId = metadata?.get?.('x-correlation-id')?.[0];
      const correlationId =
        data?.__correlationId ??
        (typeof metadataId === 'string' && metadataId.length > 0
          ? metadataId
          : 'unknown');
      const className = context.getClass().name;
      const handlerName = context.getHandler().name;

      return {
        correlationId,
        target: `gRPC ${className}.${handlerName}`,
      };
    }

    const request = context.switchToHttp().getRequest<HttpRequestLog>();
    const method = request?.method ?? '?';
    const url = request?.url ?? '?';
    const correlationId = request?.correlationId ?? 'unknown';

    return {
      correlationId,
      target: `${method} ${url}`,
    };
  }
}
