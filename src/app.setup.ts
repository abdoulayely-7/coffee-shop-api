import {
  HttpStatus,
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { MSISDN_HEADER } from './auth/guards/msisdn.guard.js';
import type { ErrorResponseDto } from './common/dto/error-response.dto.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';

export const API_PREFIX = 'api';

/**
 * Configuration globale partagée par main.ts et les tests e2e,
 * pour que les tests utilisent exactement la même application.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);

  app.setGlobalPrefix(API_PREFIX);
  // /api/v1 (sans auth) et /api/v2 (avec auth) : une route sans version précisée existe dans les deux.
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: ['1', '2'],
  });
  app.enableCors({
    origin: parseCorsOrigins(config.get<string>('CORS_ORIGINS')),
  });
  if (!config.getOrThrow<boolean>('API_V1_ENABLED')) {
    app.use(`/${API_PREFIX}/v1`, rejectApiV1);
  }
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();
}

export function setupSwagger(app: INestApplication): void {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Coffee Shop API')
      .setDescription(
        'API de vente en ligne de cafés (projet fil rouge mini app Tencent Cloud). ' +
          'V1 : sans authentification, renseignez X-Msisdn (numéro de téléphone) dans « Authorize » pour les commandes. ' +
          'V2 : ouvrez une session avec POST /api/v2/auth, puis collez le session_token dans « Authorize ».',
      )
      .setVersion('2.0.0')
      .addBearerAuth()
      .addApiKey(
        { type: 'apiKey', in: 'header', name: MSISDN_HEADER },
        MSISDN_HEADER,
      )
      .build(),
  );
  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'docs/json',
    swaggerOptions: { persistAuthorization: true },
  });
}

/** V1 coupée après la formation (API_V1_ENABLED=false) : 410 au format d'erreur commun. */
function rejectApiV1(request: Request, response: Response): void {
  const body: ErrorResponseDto = {
    statusCode: HttpStatus.GONE,
    error: 'GONE',
    message: "L'API V1 est désactivée : utilisez /api/v2",
    path: request.originalUrl,
    timestamp: new Date().toISOString(),
  };
  response.status(HttpStatus.GONE).json(body);
}

function parseCorsOrigins(value: string | undefined): string[] | boolean {
  if (!value || value.trim() === '*') {
    return true;
  }
  return value.split(',').map((origin) => origin.trim());
}
