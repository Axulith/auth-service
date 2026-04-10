import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';

interface Request {
  body: Record<string, unknown>;
  route?: {
    path?: string;
  };
}

@Injectable()
export class ValidationGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const body = request.body;

    if (!body || typeof body !== 'object') {
      throw new BadRequestException('Invalid request body');
    }

    // Basic validation for common auth fields
    const requiredFields = this.getRequiredFieldsForRoute(request.route?.path);

    for (const field of requiredFields) {
      if (
        !body[field] ||
        typeof body[field] !== 'string' ||
        body[field].trim() === ''
      ) {
        throw new BadRequestException(
          `${field} is required and must be a non-empty string`,
        );
      }
    }

    // Email validation
    if (body.email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test((body.email as string).trim())) {
        throw new BadRequestException('Invalid email format');
      }
    }

    // Password validation
    if (body.password) {
      if ((body.password as string).length < 8) {
        throw new BadRequestException(
          'Password must be at least 8 characters long',
        );
      }
    }

    return true;
  }

  private getRequiredFieldsForRoute(route?: string): string[] {
    const fieldMap: Record<string, string[]> = {
      'sign-up': ['userId', 'email', 'password'],
      'sign-in': ['email', 'password'],
      'reset-password': ['resetToken', 'newPassword'],
      'request-password-reset': ['email'],
    };

    for (const [key, fields] of Object.entries(fieldMap)) {
      if (route?.includes(key)) {
        return fields;
      }
    }

    return [];
  }
}
