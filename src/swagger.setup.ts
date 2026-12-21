import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DocumentBuilder,
  type OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { MSISDN_HEADER } from './auth/guards/msisdn.guard.js';
import { CategoriesModule } from './categories/categories.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { ProductsModule } from './products/products.module.js';

type ApiVersion = 'v1' | 'v2';

const ORDERING_HELP =
  '**Commander** : payez dans la mini app (paiement simulé), puis appelez `POST /orders` avec le ' +
  '`transactionId` du paiement. Renvoyer la même requête redonne la même commande, sans doublon.\n\n' +
  "**Pour essayer ici** : inventez un `transactionId` à vous (ex. `TEST-awa-001`). Celui de l'exemple " +
  'est le même pour tout le monde : une fois utilisé, il répond 409.';

/** Une page Swagger par version : /docs/v1 et /docs/v2. /docs ouvre la version de départ. */
export function setupSwagger(app: INestApplication): void {
  const v1Enabled = app
    .get(ConfigService)
    .getOrThrow<boolean>('API_V1_ENABLED');

  if (v1Enabled) {
    publish(app, 'v1', createV1Document(app));
  }
  publish(app, 'v2', createV2Document(app));

  const home = v1Enabled ? '/docs/v1' : '/docs/v2';
  app
    .getHttpAdapter()
    .get('/docs', (_request: Request, response: Response) =>
      response.redirect(home),
    );
}

function createV1Document(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Coffee Shop API V1')
    .setDescription(
      [
        'Vente en ligne de cafés. Le catalogue est public.',
        `**Commandes** : cliquez sur « Authorize » et saisissez votre numéro de téléphone (\`${MSISDN_HEADER}\`).`,
        ORDERING_HELP,
      ].join('\n\n'),
    )
    .setVersion('1')
    .addApiKey(
      {
        type: 'apiKey',
        in: 'header',
        name: MSISDN_HEADER,
        description: 'Votre numéro de téléphone, ex. 770000001',
      },
      MSISDN_HEADER,
    )
    .build();
  // Sans AuthModule : l'authentification n'existe qu'en V2.
  return SwaggerModule.createDocument(app, config, {
    include: [AppModule, CategoriesModule, ProductsModule, OrdersModule],
  });
}

function createV2Document(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Coffee Shop API V2')
    .setDescription(
      [
        'Vente en ligne de cafés. Le catalogue est public.',
        '**Commandes** : appelez `POST /api/v2/auth/code`, puis `POST /api/v2/auth/session`, ' +
          'et collez le `accessToken` reçu dans « Authorize » (sans `Bearer`).',
        'Avec le boilerplate, `miniSDK.session()` fait ces deux appels tout seul : ' +
          "`APP_ID: 'coffee-shop-miniapp'`, `GATEWAY_URL` = l'adresse de la V2. Aucun secret à renseigner. " +
          'Le `transactionId` de la commande est le txnid renvoyé par `miniSDK.pay` (`MP-DEV-…` en simulation).',
        ORDERING_HELP,
      ].join('\n\n'),
    )
    .setVersion('2')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      description: 'accessToken reçu de POST /api/v2/auth/session',
    })
    .build();
  return SwaggerModule.createDocument(app, config);
}

/** Publie le document en retirant les routes de l'autre version. */
function publish(
  app: INestApplication,
  version: ApiVersion,
  document: OpenAPIObject,
): void {
  const otherVersion = version === 'v1' ? '/v2/' : '/v1/';
  const paths = Object.fromEntries(
    Object.entries(document.paths).filter(
      ([path]) => !path.includes(otherVersion),
    ),
  );
  SwaggerModule.setup(
    `docs/${version}`,
    app,
    { ...document, paths },
    {
      jsonDocumentUrl: `docs/${version}/json`,
      customSiteTitle: document.info.title,
      swaggerOptions: { persistAuthorization: true },
    },
  );
}
