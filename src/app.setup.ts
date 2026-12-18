import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';

export const API_PREFIX = 'api';

/**
 * Configuration globale partagée par main.ts et les tests e2e,
 * pour que les tests utilisent exactement la même application.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);

  app.setGlobalPrefix(API_PREFIX);
  app.enableCors({
    origin: parseCorsOrigins(config.get<string>('CORS_ORIGINS')),
  });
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
          'Ouvrez une session avec POST /api/auth, puis cliquez sur « Authorize » ' +
          'et collez le session_token reçu.',
      )
      .setVersion('1.0.0')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'docs/json',
    swaggerOptions: { persistAuthorization: true },
  });
}

function parseCorsOrigins(value: string | undefined): string[] | boolean {
  if (!value || value.trim() === '*') {
    return true;
  }
  return value.split(',').map((origin) => origin.trim());
}
