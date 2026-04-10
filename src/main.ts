import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'node:path';
import { AppModule } from './';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const logger = new Logger('AuthBootstrap');
  const port = config.getOrThrow<number>('PORT');
  const grpcUrl = config.getOrThrow<string>('AUTH_GRPC_URL');
  const natsUrl = config.getOrThrow<string>('NATS_URL');
  const gatewayTarget = config.getOrThrow<string>('GATEWAY_INTERNAL_URL');
  const nodeEnv = config.get<string>('NODE_ENV') ?? 'development';

  app.enableShutdownHooks();
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'auth.v1',
      protoPath: join(process.cwd(), 'contracts', 'auth/v1/auth.proto'),
      url: grpcUrl,
    },
  });
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.NATS,
    options: {
      servers: [natsUrl],
      queue: 'axulith-auth',
    },
  });

  await app.startAllMicroservices();
  await app.listen(port);

  logger.log(
    `[AuthService][Startup] HTTP health is running on port ${port} in ${nodeEnv} mode.`,
  );
  logger.log(`[AuthService][Startup] gRPC is listening on ${grpcUrl}.`);
  logger.log(
    `[AuthService][Startup] NATS microservice connected via ${natsUrl}.`,
  );
  logger.log(
    `[AuthService][Startup] Gateway target for internal calls is ${gatewayTarget}.`,
  );
}

void bootstrap();
