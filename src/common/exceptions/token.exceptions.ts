import { HttpException, HttpStatus } from '@nestjs/common';

export class InvalidTokenException extends HttpException {
  constructor(message: string = 'Invalid token') {
    super(message, HttpStatus.BAD_REQUEST);
  }
}

export class TokenExpiredException extends HttpException {
  constructor(message: string = 'Token has expired') {
    super(message, HttpStatus.UNAUTHORIZED);
  }
}

export class MissingTokenDataException extends HttpException {
  constructor(message: string = 'Missing required token data') {
    super(message, HttpStatus.BAD_REQUEST);
  }
}

export class TokenVerificationException extends HttpException {
  constructor(message: string = 'Token verification failed') {
    super(message, HttpStatus.UNAUTHORIZED);
  }
}

export class RefreshTokenException extends HttpException {
  constructor(message: string = 'Invalid refresh token') {
    super(message, HttpStatus.UNAUTHORIZED);
  }
}
