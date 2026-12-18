import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { useTestEnv } from './test-env.js';

useTestEnv();
const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');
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
      .post('/api/auth')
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
        .post('/api/auth')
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
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${res.body.session_token}`)
        .expect(200)
        .expect(({ body }) =>
          expect(body).toEqual({ id: res.body.user.id, msisdn: '770000000' }),
        );
    });

    it("retrouve le même utilisateur à chaque connexion d'un numéro", async () => {
      const first = await api()
        .post('/api/auth')
        .send({ ...CLIENT, code: 'TESTCODE-770000000' })
        .expect(200);
      const second = await api()
        .post('/api/auth')
        .send({ ...CLIENT, code: 'TESTCODE-770000000' })
        .expect(200);
      expect(second.body.user.id).toBe(first.body.user.id);
      expect(await prisma.user.count()).toBe(1);
    });

    it('refuse un client inconnu ou un code invalide (401)', async () => {
      const badClient = await api()
        .post('/api/auth')
        .send({
          ...CLIENT,
          client_secret: 'mauvais',
          code: 'TESTCODE-770000000',
        })
        .expect(401);
      expect(badClient.body.message).toBe('Client non autorisé');

      const badCode = await api()
        .post('/api/auth')
        .send({ ...CLIENT, code: 'code-forge' })
        .expect(401);
      expect(badCode.body.message).toBe('Code de connexion invalide ou expiré');
    });

    it('renvoie les erreurs de validation au format commun (400)', async () => {
      const res = await api()
        .post('/api/auth')
        .send({ ...CLIENT, grant_type: 'password' })
        .expect(400);
      expect(res.body).toMatchObject({
        statusCode: 400,
        error: 'BAD_REQUEST',
        path: '/api/auth',
      });
      expect(res.body.details).toEqual(
        expect.arrayContaining([
          'grant_type must be one of the following values: client_credentials',
          'code should not be empty',
        ]),
      );
    });

    it('protège les routes privées (401)', async () => {
      await api().get('/api/orders').expect(401);
      await api()
        .get('/api/orders')
        .set('Authorization', 'Bearer faux-token')
        .expect(401);
    });
  });

  describe('Catalogue', () => {
    it('filtre par catégorie, recherche et pagine', async () => {
      const byCategory = await api()
        .get('/api/products?category=arabica&sort=price_asc')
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
        .get('/api/products?search=ÉTHIOPIE')
        .expect(200);
      expect(search.body.data.map((p: { slug: string }) => p.slug)).toEqual([
        'moka',
      ]);

      const page2 = await api().get('/api/products?limit=2&page=2').expect(200);
      expect(page2.body.data).toHaveLength(1);
    });

    it('liste les catégories avec leur nombre de produits', async () => {
      const res = await api().get('/api/categories').expect(200);
      expect(res.body).toEqual([
        expect.objectContaining({ slug: 'arabica', productCount: 2 }),
        expect.objectContaining({ slug: 'cafe-touba', productCount: 1 }),
      ]);
    });

    it('classe les meilleures ventes', async () => {
      const res = await api().get('/api/products/best-sellers').expect(200);
      expect(res.body.map((p: { slug: string }) => p.slug)).toEqual([
        'moka',
        'touba',
      ]);
    });

    it('renvoie 404 pour un produit inconnu', async () => {
      await api().get('/api/products/9999').expect(404);
    });
  });

  describe('Likes et panier locaux', () => {
    it('recharge des produits précis avec ids (sans token)', async () => {
      const res = await api()
        .get(`/api/products?ids=${productId},${outOfStockId},9999`)
        .expect(200);
      expect(res.body.data.map((p: { id: number }) => p.id)).toEqual(
        expect.arrayContaining([productId, outOfStockId]),
      );
      expect(res.body.meta.total).toBe(2);
      expect(res.body.data[0]).not.toHaveProperty('likedByMe');

      await api().get('/api/products?ids=3,abc').expect(400);
    });

    it("n'expose plus de routes panier ni likes côté serveur", async () => {
      const token = await login();
      await api().get('/api/cart').set('Authorization', token).expect(404);
      await api().get('/api/me/likes').set('Authorization', token).expect(404);
      await api()
        .post(`/api/products/${productId}/like`)
        .set('Authorization', token)
        .expect(404);
    });
  });

  describe('Commande → paiement', () => {
    it('parcours complet avec paiement refusé puis accepté', async () => {
      const token = await login();

      // Panier local de la mini app : aucun prix envoyé, le backend le recalcule
      const order = await api()
        .post('/api/orders')
        .set('Authorization', token)
        .send({ items: [{ productId, quantity: 3 }] })
        .expect(201);
      expect(order.body).toMatchObject({ status: 'PENDING', total: 7500 });
      expect(order.body.items[0]).toMatchObject({
        unitPrice: 2500,
        quantity: 3,
      });

      const declined = await api()
        .post(`/api/orders/${order.body.id}/pay`)
        .set('Authorization', token)
        .send({ cardNumber: '4000000000000002', cardHolder: 'AWA' })
        .expect(402);
      expect(declined.body.error).toBe('PAYMENT_DECLINED');

      const paid = await api()
        .post(`/api/orders/${order.body.id}/pay`)
        .set('Authorization', token)
        .send({ cardNumber: '4242 4242 4242 4242', cardHolder: 'AWA' })
        .expect(200);
      expect(paid.body).toMatchObject({
        status: 'PAID',
        paymentReference: expect.stringMatching(/^PAY-/),
      });

      await api()
        .post(`/api/orders/${order.body.id}/pay`)
        .set('Authorization', token)
        .send({ cardNumber: '4242424242424242', cardHolder: 'AWA' })
        .expect(409);

      const product = await prisma.product.findUniqueOrThrow({
        where: { id: productId },
      });
      expect(product).toMatchObject({ stock: 2, salesCount: 13 });
    });

    it('annule une commande en attente et remet le stock', async () => {
      const token = await login();
      const order = await api()
        .post('/api/orders')
        .set('Authorization', token)
        .send({ items: [{ productId, quantity: 4 }] })
        .expect(201);

      const cancelled = await api()
        .post(`/api/orders/${order.body.id}/cancel`)
        .set('Authorization', token)
        .expect(200);
      expect(cancelled.body.status).toBe('CANCELLED');

      const product = await prisma.product.findUniqueOrThrow({
        where: { id: productId },
      });
      expect(product).toMatchObject({ stock: 5, salesCount: 10 });
    });

    it('refuse rupture (409), produit inconnu (404), panier vide ou invalide (400) sans rien modifier', async () => {
      const token = await login();
      const order = (items: unknown) =>
        api().post('/api/orders').set('Authorization', token).send({ items });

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
      const product = await prisma.product.findUniqueOrThrow({
        where: { id: productId },
      });
      expect(product.stock).toBe(5);
      expect(await prisma.order.count()).toBe(0);
    });

    it("ne donne pas accès aux commandes d'un autre utilisateur (404)", async () => {
      const awa = await login('770000001');
      const moussa = await login('770000002');
      const order = await api()
        .post('/api/orders')
        .set('Authorization', awa)
        .send({ items: [{ productId, quantity: 1 }] })
        .expect(201);

      await api()
        .get(`/api/orders/${order.body.id}`)
        .set('Authorization', moussa)
        .expect(404);
      await api()
        .post(`/api/orders/${order.body.id}/pay`)
        .set('Authorization', moussa)
        .send({ cardNumber: '4242424242424242', cardHolder: 'MOUSSA' })
        .expect(404);
    });
  });
});
