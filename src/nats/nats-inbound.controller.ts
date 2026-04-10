import { Controller } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { Env } from '../config';

@Controller()
export class NatsInboundController {
  constructor(private readonly config: ConfigService<Env, true>) {}

  @MessagePattern('axulith.services.auth.ping')
  handlePing(@Payload() payload: unknown) {
    return {
      ok: true,
      service: this.config.get('SERVICE_NAME', { infer: true }),
      received: payload ?? null,
    };
  }
}
