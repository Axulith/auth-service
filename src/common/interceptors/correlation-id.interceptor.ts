import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Observable } from 'rxjs';

type HttpRequestWithCorrelation = {
  headers: Record<string, string | string[] | undefined>;
  correlationId?: string;
};

type HttpResponseWithHeaders = {
  setHeader: (name: string, value: string) => void;
};

type GrpcMetadata = {
  get?: (key: string) => unknown[];
};

type GrpcContextLike = {
  metadata?: GrpcMetadata;
};

type RpcDataWithCorrelation = {
  __correlationId?: string;
};

@Injectable()
export class CorrelationIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType<'http' | 'rpc'>() === 'rpc') {
      const rpc = context.switchToRpc();
      const data = rpc.getData<RpcDataWithCorrelation | undefined>();
      const metadata = rpc.getContext<GrpcContextLike | undefined>()?.metadata;
      const headerValue = metadata?.get?.('x-correlation-id')?.[0];
      const correlationId =
        typeof headerValue === 'string' && headerValue.length > 0
          ? headerValue
          : randomUUID();

      if (data && typeof data === 'object') {
        data.__correlationId = correlationId;
      }

      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<HttpRequestWithCorrelation>();
    const response = http.getResponse<HttpResponseWithHeaders>();
    const headerValue = request.headers['x-correlation-id'];
    const correlationId =
      typeof headerValue === 'string' && headerValue.length > 0
        ? headerValue
        : randomUUID();

    request.correlationId = correlationId;
    response.setHeader('x-correlation-id', correlationId);

    return next.handle();
  }
}
