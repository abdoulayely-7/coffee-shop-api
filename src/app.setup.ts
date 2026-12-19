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
        [
          'API de vente en ligne de cafés (projet fil rouge mini app Tencent Cloud).',
          '**V1, pour commencer (sans authentification ni miniSDK)** : cliquez sur « Authorize » et ' +
            'renseignez votre numéro de téléphone dans `X-Msisdn`. Il suffit pour les commandes `/api/v1/orders`.',
          '**V2 (authentification avec miniSDK)** : envoyez le code de `miniSDK.login()` à `POST /api/v2/auth`, ' +
            'puis collez le `session_token` reçu dans « Authorize » (bearer).',
          '**Commander** : simulez le paiement dans la mini app, générez un `transactionId` unique, ' +
            'puis appelez `POST /orders`. Le catalogue est public et identique dans les deux versions.',
        ].join('\n\n'),
      )
      .setVersion('2.0.0')
      .addBearerAuth({
        type: 'http',
        scheme: 'bearer',
        description: 'V2 : session_token reçu de POST /api/v2/auth',
      })
      .addApiKey(
        {
          type: 'apiKey',
          in: 'header',
          name: MSISDN_HEADER,
          description:
            'V1 : numéro de téléphone, 9 à 15 chiffres (ex. 770000001). Un numéro différent par apprenant.',
        },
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
