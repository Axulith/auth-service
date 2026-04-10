import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { connect, type NatsConnection } from 'nats';
import type { Env } from '../config';
import {
  assertPlatformEventEnvelope,
  buildPrivatePlatformEvent,
  buildPublicPlatformEvent,
  encodePlatformEventEnvelope,
  type PlatformEventEnvelope,
} from '../contracts/events/v1/platform-event-envelope';

interface EventMeta {
  eventType: string;
  level: 'info' | 'success' | 'warning' | 'error';
  title: string;
  description: string;
  payload?: unknown;
}

@Injectable()
export class PlatformEventsPublisher implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PlatformEventsPublisher.name);
  private nc: NatsConnection | null = null;

  constructor(private readonly config: ConfigService<Env, true>) {}

  async onModuleInit(): Promise<void> {
    const url = this.config.get('NATS_URL', { infer: true });
    this.nc = await connect({ servers: url });
    this.logger.log(`PlatformEventsPublisher connected to NATS (${url})`);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.nc) {
      await this.nc.drain().catch(() => undefined);
      this.nc = null;
    }
  }

  private get subject(): string {
    return this.config.get('NATS_PLATFORM_EVENTS_SUBJECT', { infer: true });
  }

  private get service(): string {
    return this.config.get('SERVICE_NAME', { infer: true });
  }

  private requireConnection(): NatsConnection {
    if (!this.nc) {
      throw new ServiceUnavailableException(
        'Platform events transport is not connected',
      );
    }
    return this.nc;
  }

  publishValidated(envelope: unknown): void {
    this.publish(assertPlatformEventEnvelope(envelope));
  }

  publishPrivate(params: EventMeta): void {
    this.publish(buildPrivatePlatformEvent({ service: this.service, ...params }));
  }

  publishPublic(params: EventMeta & { recipientSubject: string }): void {
    this.publish(buildPublicPlatformEvent({ service: this.service, ...params }));
  }

  private publish(envelope: PlatformEventEnvelope): void {
    this.requireConnection().publish(
      this.subject,
      encodePlatformEventEnvelope(envelope),
    );
  }
}
