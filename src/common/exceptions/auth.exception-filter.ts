import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';

interface ErrorResponse {
  message?: string;
  details?: Record<string, unknown>;
}

interface Request {
  method: string;
  url: string;
}

interface Response {
  status(code: number): Response;
  json(data: Record<string, unknown>): void;
}

@Catch(RpcException, HttpException)
export class AuthExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(AuthExceptionFilter.name);

  catch(exception: RpcException | HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null
      ) {
        const errorResponse = exceptionResponse as ErrorResponse;
        message = errorResponse.message || message;
      }
    } else if (exception instanceof RpcException) {
      const error = exception.getError();
      if (typeof error === 'string') {
        message = error;
      } else if (typeof error === 'object' && error !== null) {
        const errorResponse = error as ErrorResponse;
        message = errorResponse.message || message;
      }
    }

    // Log the error for debugging
    this.logger.error(
      `${request.method} ${request.url} - Status: ${status} - Error: ${message}`,
      exception.stack,
    );

    // Return safe error response
    const errorResponse = {
      success: false,
      error: this.sanitizeErrorMessage(message),
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    if (host.getType() === 'rpc') {
      throw new RpcException(errorResponse);
    }

    response.status(status).json(errorResponse);
  }

  private sanitizeErrorMessage(message: string): string {
    // Remove sensitive information from error messages
    const sensitivePatterns = [
      /password/i,
      /token/i,
      /secret/i,
      /key/i,
      /credential/i,
    ];

    let sanitized = message;
    for (const pattern of sensitivePatterns) {
      sanitized = sanitized.replace(pattern, '[REDACTED]');
    }

    return sanitized;
  }
}
