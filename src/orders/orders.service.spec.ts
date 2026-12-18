import {
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus } from '../generated/prisma/enums.js';
import { PaymentSimulator } from '../payments/payment-simulator.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type {
  OrderableProduct,
  OrdersRepository,
  OrderWithItems,
} from './orders.repository.js';
import { OrdersService } from './orders.service.js';

const USER_ID = 7;
const tx = {} as never;

function product(id: number, price = 1000): OrderableProduct {
  return { id, name: `Café ${id}`, price };
}

function order(status: OrderStatus = OrderStatus.PENDING): OrderWithItems {
  return {
    id: 1,
    userId: USER_ID,
    status,
    total: 3000,
    paymentReference: null,
    paidAt: null,
    createdAt: new Date(),
    items: [
      {
        id: 1,
        orderId: 1,
        productId: 3,
        productName: 'Café 3',
        unitPrice: 1000,
        quantity: 3,
        product: { imageUrl: 'img' },
      },
    ],
  };
}

describe('OrdersService', () => {
  let prisma: { $transaction: ReturnType<typeof vi.fn> };
  let orders: Record<keyof OrdersRepository, ReturnType<typeof vi.fn>>;
  let service: OrdersService;

  beforeEach(() => {
    // La transaction exécute directement le callback avec un faux client
    prisma = {
      $transaction: vi.fn((callback: (client: unknown) => unknown) =>
        callback(tx),
      ),
    };
    orders = {
      findAllForUser: vi.fn(),
      findProducts: vi.fn(),
      findByIdForUser: vi.fn(),
      create: vi.fn(),
      reserveStock: vi.fn().mockResolvedValue(true),
      releaseStock: vi.fn(),
      recordSales: vi.fn(),
      markPaid: vi.fn().mockResolvedValue(true),
      markCancelled: vi.fn().mockResolvedValue(true),
    };
    service = new OrdersService(
      prisma as unknown as PrismaService,
      orders as unknown as OrdersRepository,
      new PaymentSimulator(),
    );
  });

  describe('checkout', () => {
    const items = (...lines: [number, number][]) => ({
      items: lines.map(([productId, quantity]) => ({ productId, quantity })),
    });

    it('refuse un produit présent deux fois', async () => {
      await expect(
        service.checkout(USER_ID, items([1, 1], [1, 2])),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("renvoie 404 si un produit du panier n'existe plus", async () => {
      orders.findProducts.mockResolvedValue([product(1)]);
      await expect(
        service.checkout(USER_ID, items([1, 1], [99, 1])),
      ).rejects.toThrow(new NotFoundException('Produit 99 introuvable'));
      expect(orders.reserveStock).not.toHaveBeenCalled();
      expect(orders.create).not.toHaveBeenCalled();
    });

    it('refuse la commande si un produit manque de stock', async () => {
      orders.findProducts.mockResolvedValue([product(1), product(2)]);
      orders.reserveStock
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false);

      await expect(
        service.checkout(USER_ID, items([1, 2], [2, 5])),
      ).rejects.toThrow(
        new ConflictException('Stock insuffisant pour "Café 2"'),
      );
      expect(orders.create).not.toHaveBeenCalled();
    });

    it('crée la commande avec les prix du catalogue, dans un ordre de réservation fixe', async () => {
      orders.findProducts.mockResolvedValue([
        product(2, 2500),
        product(1, 1500),
      ]);
      orders.create.mockResolvedValue(order());

      await service.checkout(USER_ID, items([2, 1], [1, 2]));

      expect(orders.findProducts).toHaveBeenCalledWith([1, 2], tx);
      expect(orders.reserveStock.mock.calls).toEqual([
        [1, 2, tx],
        [2, 1, tx],
      ]);
      expect(orders.create).toHaveBeenCalledWith(
        USER_ID,
        [
          { productId: 1, productName: 'Café 1', unitPrice: 1500, quantity: 2 },
          { productId: 2, productName: 'Café 2', unitPrice: 2500, quantity: 1 },
        ],
        tx,
      );
    });
  });

  describe('pay', () => {
    const card = { cardNumber: '4242424242424242', cardHolder: 'AWA' };

    it("renvoie 404 pour la commande d'un autre utilisateur", async () => {
      orders.findByIdForUser.mockResolvedValue(null);
      await expect(service.pay(USER_ID, 1, card)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('refuse une commande déjà payée', async () => {
      orders.findByIdForUser.mockResolvedValue(order(OrderStatus.PAID));
      await expect(service.pay(USER_ID, 1, card)).rejects.toThrow(
        ConflictException,
      );
    });

    it('renvoie 402 PAYMENT_DECLINED avec la carte de test refusée', async () => {
      orders.findByIdForUser.mockResolvedValue(order());

      const error = await service
        .pay(USER_ID, 1, { ...card, cardNumber: '4000000000000002' })
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(402);
      expect((error as HttpException).getResponse()).toMatchObject({
        error: 'PAYMENT_DECLINED',
      });
      expect(orders.markPaid).not.toHaveBeenCalled();
    });

    it('passe la commande en PAID et compte les ventes', async () => {
      orders.findByIdForUser
        .mockResolvedValueOnce(order())
        .mockResolvedValueOnce(order(OrderStatus.PAID));

      const result = await service.pay(USER_ID, 1, card);

      expect(result.status).toBe(OrderStatus.PAID);
      expect(orders.markPaid).toHaveBeenCalledWith(
        1,
        USER_ID,
        expect.stringMatching(/^PAY-/),
        tx,
      );
      expect(orders.recordSales).toHaveBeenCalledWith(3, 3, tx);
    });

    it("ne compte pas les ventes si un paiement concurrent l'a déjà payée", async () => {
      orders.findByIdForUser.mockResolvedValue(order());
      orders.markPaid.mockResolvedValue(false);

      await expect(service.pay(USER_ID, 1, card)).rejects.toThrow(
        ConflictException,
      );
      expect(orders.recordSales).not.toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    it('annule une commande en attente et remet le stock', async () => {
      orders.findByIdForUser
        .mockResolvedValueOnce(order())
        .mockResolvedValueOnce(order(OrderStatus.CANCELLED));

      const result = await service.cancel(USER_ID, 1);

      expect(result.status).toBe(OrderStatus.CANCELLED);
      expect(orders.releaseStock).toHaveBeenCalledWith(3, 3, tx);
    });

    it("refuse d'annuler une commande payée", async () => {
      orders.findByIdForUser.mockResolvedValue(order(OrderStatus.PAID));
      await expect(service.cancel(USER_ID, 1)).rejects.toThrow(
        ConflictException,
      );
      expect(orders.releaseStock).not.toHaveBeenCalled();
    });
  });
});
