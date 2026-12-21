import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { useTestEnv } from './test-env.js';

useTestEnv();
const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');
const { setupSwagger } = await import('../src/swagger.setup.js');
const { PrismaService } = await import('../src/prisma/prisma.service.js');

describe('Coffee Shop API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: InstanceType<typeof PrismaService>;
  let productId: number;
  let outOfStockId: number;

  const api = () => request(app.getHttpServer());

  /** Identifiants client de la mini app (voir test-env.ts). */
  const CLIENT = {
    client_id: 'e2e-miniapp',
    client_secret: 'e2e-miniapp-secret',
    grant_type: 'client_credentials',
  };

  /** Simule la mini app : code nativeLogin → session_token. */
  async function login(msisdn = '770000000'): Promise<string> {
    const res = await api()
      .post('/api/v2/auth')
      .send({ ...CLIENT, code: `TESTCODE-${msisdn}` })
      .expect(200);
    return `Bearer ${res.body.session_token}`;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    setupSwagger(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE order_items, orders, products, categories, users RESTART IDENTITY CASCADE',
    );
    const arabica = await prisma.category.create({
      data: { name: 'Arabica', slug: 'arabica' },
    });
    const touba = await prisma.category.create({
      data: { name: 'Café Touba', slug: 'cafe-touba' },
    });
    const base = {
      description: 'Un café',
      origin: 'Sénégal',
      intensity: 3,
      imageUrl: 'https://img.test/c.jpg',
    };

    productId = (
      await prisma.product.create({
        data: {
          ...base,
          name: 'Touba Traditionnel',
          slug: 'touba',
          price: 2500,
          stock: 5,
          salesCount: 10,
          categoryId: touba.id,
        },
      })
    ).id;
    await prisma.product.create({
      data: {
        ...base,
        name: "Moka d'Éthiopie",
        slug: 'moka',
        origin: 'Éthiopie',
        price: 6500,
        stock: 10,
        salesCount: 50,
        categoryId: arabica.id,
      },
    });
    outOfStockId = (
      await prisma.product.create({
        data: {
          ...base,
          name: 'Robusta épuisé',
          slug: 'robusta',
          price: 3000,
          stock: 0,
          categoryId: arabica.id,
        },
      })
    ).id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Auth', () => {
    it('ouvre une session depuis la mini app (form-urlencoded) et renvoie /me', async () => {
      const res = await api()
        .post('/api/v2/auth')
        .type('form')
        .send({ ...CLIENT, code: 'TESTCODE-770000000' })
        .expect(200);
      expect(res.body).toMatchObject({
        session_token: expect.any(String),
        token_type: 'Bearer',
        expires_in: 3600,
        user: { msisdn: '770000000' },
      });

      await api()
        .get('/api/v2/auth/me')
        .set('Authorization', `Bearer ${res.body.session_token}`)
        .expect(200)
        .expect(({ body }) =>
          expect(body).toEqual({ id: res.body.user.id, msisdn: '770000000' }),
        );
    });

    it("retrouve le même utilisateur à chaque connexion d'un numéro", async () => {
      const first = await api()
        .post('/api/v2/auth')
        .send({ ...CLIENT, code: 'TESTCODE-770000000' })
        .expect(200);
      const second = await api()
        .post('/api/v2/auth')
        .send({ ...CLIENT, code: 'TESTCODE-770000000' })
        .expect(200);
      expect(second.body.user.id).toBe(first.body.user.id);
      expect(await prisma.user.count()).toBe(1);
    });

    it('refuse un client inconnu ou un code invalide (401)', async () => {
      const badClient = await api()
        .post('/api/v2/auth')
        .send({
          ...CLIENT,
          client_secret: 'mauvais',
          code: 'TESTCODE-770000000',
        })
        .expect(401);
      expect(badClient.body.message).toBe('Client non autorisé');

      const badCode = await api()
        .post('/api/v2/auth')
        .send({ ...CLIENT, code: 'code-forge' })
        .expect(401);
      expect(badCode.body.message).toBe('Code de connexion invalide ou expiré');
    });

    it('renvoie les erreurs de validation au format commun (400)', async () => {
      const res = await api()
        .post('/api/v2/auth')
        .send({ ...CLIENT, grant_type: 'password' })
        .expect(400);
      expect(res.body).toMatchObject({
        statusCode: 400,
        error: 'BAD_REQUEST',
        path: '/api/v2/auth',
      });
      expect(res.body.details).toEqual(
        expect.arrayContaining([
          'grant_type must be one of the following values: client_credentials',
          'code should not be empty',
        ]),
      );
    });

    it('protège les routes privées (401)', async () => {
      await api().get('/api/v2/orders').expect(401);
      await api()
        .get('/api/v2/orders')
        .set('Authorization', 'Bearer faux-token')
        .expect(401);
    });
  });

  describe('Catalogue', () => {
    it('filtre par catégorie, recherche et pagine', async () => {
      const byCategory = await api()
        .get('/api/v2/products?category=arabica&sort=price_asc')
        .expect(200);
      expect(byCategory.body.data.map((p: { slug: string }) => p.slug)).toEqual(
        ['robusta', 'moka'],
      );
      expect(byCategory.body.meta).toEqual({
        page: 1,
        limit: 12,
        total: 2,
        totalPages: 1,
      });

      const search = await api()
        .get('/api/v2/products?search=ÉTHIOPIE')
        .expect(200);
      expect(search.body.data.map((p: { slug: string }) => p.slug)).toEqual([
        'moka',
      ]);

      const page2 = await api()
        .get('/api/v2/products?limit=2&page=2')
        .expect(200);
      expect(page2.body.data).toHaveLength(1);
    });

    it('liste les catégories avec leur nombre de produits', async () => {
      const res = await api().get('/api/v2/categories').expect(200);
      expect(res.body).toEqual([
        expect.objectContaining({ slug: 'arabica', productCount: 2 }),
        expect.objectContaining({ slug: 'cafe-touba', productCount: 1 }),
      ]);
    });

    it('classe les meilleures ventes', async () => {
      const res = await api().get('/api/v2/products/best-sellers').expect(200);
      expect(res.body.map((p: { slug: string }) => p.slug)).toEqual([
        'moka',
        'touba',
      ]);
    });

    it('renvoie 404 pour un produit inconnu', async () => {
      await api().get('/api/v2/products/9999').expect(404);
    });
  });

  describe('Likes et panier locaux', () => {
    it('recharge des produits précis avec ids (sans token)', async () => {
      const res = await api()
        .get(`/api/v2/products?ids=${productId},${outOfStockId},9999`)
        .expect(200);
      expect(res.body.data.map((p: { id: number }) => p.id)).toEqual(
        expect.arrayContaining([productId, outOfStockId]),
      );
      expect(res.body.meta.total).toBe(2);
      expect(res.body.data[0]).not.toHaveProperty('likedByMe');

      await api().get('/api/v2/products?ids=3,abc').expect(400);
    });

    it("n'expose plus de routes panier ni likes côté serveur", async () => {
      const token = await login();
      await api().get('/api/v2/cart').set('Authorization', token).expect(404);
      await api()
        .get('/api/v2/me/likes')
        .set('Authorization', token)
        .expect(404);
      await api()
        .post(`/api/v2/products/${productId}/like`)
        .set('Authorization', token)
        .expect(404);
    });
  });

  describe('Commande payée dans la mini app', () => {
    let token: string;
    const order = (
      items: unknown,
      transactionId: unknown = 'MP-DEV-1',
      auth = token,
    ) =>
      api()
        .post('/api/v2/orders')
        .set('Authorization', auth)
        .send({ transactionId, items });
    const productState = () =>
      prisma.product.findUniqueOrThrow({ where: { id: productId } });

    beforeEach(async () => {
      token = await login();
    });

    it('crée la commande PAID, sort le stock et compte les ventes', async () => {
      // Aucun prix envoyé : le backend le recalcule
      const res = await order([{ productId, quantity: 3 }]).expect(201);
      expect(res.body).toMatchObject({
        status: 'PAID',
        total: 7500,
        transactionId: 'MP-DEV-1',
        paidAt: expect.any(String),
      });
      expect(res.body.items[0]).toMatchObject({ unitPrice: 2500, quantity: 3 });
      expect(await productState()).toMatchObject({ stock: 2, salesCount: 13 });

      const history = await api()
        .get('/api/v2/orders')
        .set('Authorization', token)
        .expect(200);
      expect(history.body).toEqual([res.body]);
    });

    it('ne crée pas de doublon si la même transaction est renvoyée, même en parallèle', async () => {
      // 5 en stock et 3 demandés : un doublon viderait le stock ou renverrait 409
      const responses = await Promise.all(
        Array.from({ length: 5 }, () => order([{ productId, quantity: 3 }])),
      );
      expect(responses.map((res) => res.status)).toEqual(Array(5).fill(201));
      expect(new Set(responses.map((res) => res.body.id)).size).toBe(1);
      expect(await prisma.order.count()).toBe(1);
      expect(await productState()).toMatchObject({ stock: 2, salesCount: 13 });
    });

    it('refuse un transactionId réutilisé (409), absent ou mal formé (400)', async () => {
      const items = [{ productId, quantity: 1 }];
      await order(items).expect(201);
      await order([{ productId, quantity: 2 }]).expect(409);
      await order(items, 'MP-DEV-1', await login('770000002')).expect(409);

      for (const invalid of ['', 'avec espace', 42, null, 'x'.repeat(65)]) {
        await order(items, invalid).expect(400);
      }
      await api()
        .post('/api/v2/orders')
        .set('Authorization', token)
        .send({ items })
        .expect(400);
      expect(await prisma.order.count()).toBe(1);
    });

    it('refuse rupture (409), produit inconnu (404), panier vide ou invalide (400) sans rien modifier', async () => {
      const conflict = await order([
        { productId, quantity: 2 },
        { productId: outOfStockId, quantity: 1 },
      ]).expect(409);
      expect(conflict.body.message).toBe(
        'Stock insuffisant pour "Robusta épuisé"',
      );

      await order([{ productId: 9999, quantity: 1 }]).expect(404);
      await order([]).expect(400);
      await order([{ productId, quantity: 0 }]).expect(400);
      await order([
        { productId, quantity: 1 },
        { productId, quantity: 1 },
      ]).expect(400);
      await order([{ productId, quantity: 1, price: 1 }]).expect(400);

      // Tout ou rien : la première ligne n'a pas consommé de stock
      expect(await productState()).toMatchObject({ stock: 5, salesCount: 10 });
      expect(await prisma.order.count()).toBe(0);
    });

    it("ne donne pas accès aux commandes d'un autre utilisateur (404)", async () => {
      const res = await order([{ productId, quantity: 1 }]).expect(201);
      await api()
        .get(`/api/v2/orders/${res.body.id}`)
        .set('Authorization', await login('770000002'))
        .expect(404);
    });
  });

  describe('Broker attendu par miniSDK.session()', () => {
    const appId = 'e2e-miniapp';
    const post = (route: string, body: object) =>
      api().post(`/api/v2/auth/${route}`).send(body);

    it('code → session → commandes du même numéro', async () => {
      const code = await post('code', { msisdn: '770000001', appId }).expect(
        200,
      );
      const session = await post('session', {
        code: code.body.data.code,
        appId,
      }).expect(200);
      expect(session.body).toEqual({
        data: {
          accessToken: expect.any(String),
          expiresIn: 3600,
          baseUrl: 'https://api.test/api/v2',
        },
      });

      const me = await api()
        .get('/api/v2/auth/me')
        .set('Authorization', `Bearer ${session.body.data.accessToken}`)
        .expect(200);
      expect(me.body.msisdn).toBe('770000001');
    });

    it('refuse appId inconnu, code invalide (401) et numéro mal formé (400)', async () => {
      await post('code', { msisdn: '770000001', appId: 'autre' }).expect(401);
      await post('session', { code: 'x', appId }).expect(401);
      await post('session', {
        code: 'TESTCODE-770000001',
        appId: 'autre',
      }).expect(401);
      await post('code', { msisdn: '77', appId }).expect(400);
      expect(await prisma.user.count()).toBe(0);
    });

    it("n'existe pas en V1", async () => {
      await api().post('/api/v1/auth/code').send({}).expect(404);
      await api().post('/api/v1/auth/session').send({}).expect(404);
    });
  });

  describe('Swagger', () => {
    it('sépare la documentation V1 et V2', async () => {
      const v1 = await api().get('/docs/v1/json').expect(200);
      const v2 = await api().get('/docs/v2/json').expect(200);
      const common = [
        '/api/health',
        '/api/V/categories',
        '/api/V/products',
        '/api/V/products/best-sellers',
        '/api/V/products/{id}',
        '/api/V/orders',
        '/api/V/orders/{id}',
      ];
      const paths = (version: string, extra: string[] = []) =>
        [...common.map((p) => p.replace('V', version)), ...extra].toSorted();

      expect(Object.keys(v1.body.paths).toSorted()).toEqual(paths('v1'));
      expect(Object.keys(v2.body.paths).toSorted()).toEqual(
        paths('v2', [
          '/api/v2/auth',
          '/api/v2/auth/code',
          '/api/v2/auth/me',
          '/api/v2/auth/session',
        ]),
      );
      expect(Object.keys(v1.body.components.securitySchemes)).toEqual([
        'X-Msisdn',
      ]);
      expect(Object.keys(v2.body.components.securitySchemes)).toEqual([
        'bearer',
      ]);
      expect(v1.text).not.toMatch(/miniSDK|session_token|v2/i);
      expect(v2.text).not.toMatch(/X-Msisdn|v1/i);

      await api().get('/docs/v1/').expect(200);
      await api().get('/docs/v2/').expect(200);
      await api().get('/docs').expect(302).expect('Location', '/docs/v1');
    });
  });

  describe('API V1 (sans authentification)', () => {
    const AWA = '770000001';
    const MOUSSA = '770000002';

    const orderAs = (msisdn: string, transactionId = 'MP-DEV-1') =>
      api()
        .post('/api/v1/orders')
        .set('X-Msisdn', msisdn)
        .send({ transactionId, items: [{ productId, quantity: 1 }] });
    const ordersOf = (msisdn: string) =>
      api().get('/api/v1/orders').set('X-Msisdn', msisdn);

    it('sert le même catalogue que la V2', async () => {
      for (const path of ['products', 'products/best-sellers', 'categories']) {
        const v1 = await api().get(`/api/v1/${path}`).expect(200);
        const v2 = await api().get(`/api/v2/${path}`).expect(200);
        expect(v1.body).toEqual(v2.body);
      }
    });

    it('sépare les commandes de chaque numéro', async () => {
      const order = await orderAs(AWA).expect(201);
      expect(order.body).toMatchObject({ status: 'PAID', total: 2500 });

      expect((await ordersOf(AWA).expect(200)).body).toEqual([order.body]);
      expect((await ordersOf(MOUSSA).expect(200)).body).toEqual([]);
      await api()
        .get(`/api/v1/orders/${order.body.id}`)
        .set('X-Msisdn', MOUSSA)
        .expect(404);
    });

    it('ne crée qu’un utilisateur par numéro pour des requêtes simultanées', async () => {
      // Plusieurs séries : la première ouvre les connexions, les suivantes sont vraiment concurrentes
      for (let round = 0; round < 5; round++) {
        const msisdn = `77000010${round}`;
        const v1 = await Promise.all(
          Array.from({ length: 5 }, () => ordersOf(msisdn)),
        );
        const v2 = await Promise.all(
          Array.from({ length: 5 }, () =>
            api()
              .post('/api/v2/auth')
              .send({ ...CLIENT, code: `TESTCODE-${msisdn}` }),
          ),
        );
        expect([...v1, ...v2].map((res) => res.status)).toEqual(
          Array(10).fill(200),
        );
      }
      // Un compte V1 et un compte V2 par numéro
      expect(await prisma.user.count()).toBe(10);
    });

    it('refuse un X-Msisdn absent ou mal formé (400)', async () => {
      await api().get('/api/v1/orders').expect(400);
      for (const invalid of ['7700', '+221770000001', '77 000 00 01', 'awa']) {
        await ordersOf(invalid).expect(400);
      }
    });

    it('ne donne jamais accès au compte V2 du même numéro', async () => {
      const token = await login(AWA);
      const order = await api()
        .post('/api/v2/orders')
        .set('Authorization', token)
        .send({
          transactionId: 'MP-DEV-V2',
          items: [{ productId, quantity: 1 }],
        })
        .expect(201);

      expect((await ordersOf(AWA).expect(200)).body).toEqual([]);
      await api()
        .get(`/api/v1/orders/${order.body.id}`)
        .set('X-Msisdn', AWA)
        .expect(404);
      // Le numéro ne remplace pas le token en V2
      await api().get('/api/v2/orders').set('X-Msisdn', AWA).expect(401);
    });

    it("n'expose pas /auth en V1", async () => {
      await api().post('/api/v1/auth').send(CLIENT).expect(404);
    });

    it('répond 410 une fois désactivée, sans toucher à la V2', async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      const v2Only: INestApplication<App> = moduleRef.createNestApplication();
      const config = v2Only.get(ConfigService);
      const read = config.getOrThrow.bind(config) as (key: string) => unknown;
      vi.spyOn(config, 'getOrThrow').mockImplementation((key: string) =>
        key === 'API_V1_ENABLED' ? false : read(key),
      );
      configureApp(v2Only);
      setupSwagger(v2Only);
      await v2Only.init();

      try {
        const server = v2Only.getHttpServer();
        const gone = await request(server).get('/api/v1/products').expect(410);
        expect(gone.body).toMatchObject({
          statusCode: 410,
          error: 'GONE',
          path: '/api/v1/products',
        });
        await request(server).get('/api/v2/products').expect(200);
        await request(server).get('/api/health').expect(200);
        await request(server).get('/docs').expect('Location', '/docs/v2');
        await request(server).get('/docs/v1/json').expect(404);
      } finally {
        await v2Only.close();
      }
    });
  });
});
