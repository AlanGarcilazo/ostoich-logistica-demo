import 'reflect-metadata';
import { Module, type NestApplicationOptions, type Provider } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DomainError } from '../../core/errors.ts';
import { LogisticsController } from './logistics.controller.ts';
import { ApiErrors } from './api-errors.filter.ts';

@Module({})
class LogisticsModule {}

export async function createApi(operations: Provider, options: NestApplicationOptions = {}) {
  const app = await NestFactory.create({
    module: LogisticsModule,
    controllers: [LogisticsController],
    providers: [operations],
  }, { logger: ['warn', 'error'], abortOnError: false, ...options });
  app.useGlobalPipes({
    transform(value, metadata) {
      if (metadata.type === 'body' && (!value || typeof value !== 'object' || Array.isArray(value))) {
        throw new DomainError(400, 'El formulario no tiene un formato válido.');
      }
      return value;
    },
  });
  app.useGlobalFilters(new ApiErrors());
  return app;
}
