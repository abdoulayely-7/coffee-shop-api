import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus } from '../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type {
  OrderableProduct,
  OrdersRepository,
  OrderWithItems,
} from './orders.repository.js';
import { OrdersService } from './orders.service.js';

const USER_ID = 7;
const TXN = 'MP-DEV-1';
const tx = {} as never;

function product(id: number, price = 1000): OrderableProduct {
  return { id, name: `Café ${id}`, price };
}

/** Commande payée de 3 × produit 3. */
function order(): OrderWithItems {
  return {
    id: 1,
    userId: USER_ID,
    status: OrderStatus.PAID,
    total: 3000,
    transactionId: TXN,
    paidAt: new Date(),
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

const cart = (...lines: [number, number][]) => ({
  transactionId: TXN,
  items: lines.map(([productId, quantity]) => ({ productId, quantity })),
});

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
      findByTransactionId: vi.fn().mockResolvedValue(null),
      createPaid: vi.fn(),
      sell: vi.fn().mockResolvedValue(true),
    };
    service = new OrdersService(
      prisma as unknown as PrismaService,
      orders as unknown as OrdersRepository,
    );
  });

  describe('checkout', () => {
    it('refuse un produit présent deux fois', async () => {
      await expect(
        service.checkout(USER_ID, cart([1, 1], [1, 2])),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("renvoie 404 si un produit du panier n'existe plus", async () => {
      orders.findProducts.mockResolvedValue([product(1)]);
      await expect(
        service.checkout(USER_ID, cart([1, 1], [99, 1])),
      ).rejects.toThrow(new NotFoundException('Produit 99 introuvable'));
      expect(orders.sell).not.toHaveBeenCalled();
      expect(orders.createPaid).not.toHaveBeenCalled();
    });

    it('refuse la commande si un produit manque de stock', async () => {
      orders.findProducts.mockResolvedValue([product(1), product(2)]);
      orders.sell.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

      await expect(
        service.checkout(USER_ID, cart([1, 2], [2, 5])),
      ).rejects.toThrow(
        new ConflictException('Stock insuffisant pour "Café 2"'),
      );
      expect(orders.createPaid).not.toHaveBeenCalled();
    });

    it('crée la commande payée avec les prix du catalogue, dans un ordre fixe', async () => {
      orders.findProducts.mockResolvedValue([
        product(2, 2500),
        product(1, 1500),
      ]);
      orders.createPaid.mockResolvedValue(order());

      const result = await service.checkout(USER_ID, cart([2, 1], [1, 2]));

      expect(result).toMatchObject({ status: 'PAID', transactionId: TXN });
      expect(orders.findProducts).toHaveBeenCalledWith([1, 2], tx);
      expect(orders.sell.mock.calls).toEqual([
        [1, 2, tx],
        [2, 1, tx],
      ]);
      expect(orders.createPaid).toHaveBeenCalledWith(
        USER_ID,
        TXN,
        [
          { productId: 1, productName: 'Café 1', unitPrice: 1500, quantity: 2 },
          { productId: 2, productName: 'Café 2', unitPrice: 2500, quantity: 1 },
        ],
        tx,
      );
    });

    it('retourne la commande existante si la même requête est renvoyée', async () => {
      orders.findByTransactionId.mockResolvedValue(order());
      const result = await service.checkout(USER_ID, cart([3, 3]));
      expect(result.id).toBe(1);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuse un transactionId déjà utilisé par un autre utilisateur ou un autre panier', async () => {
      orders.findByTransactionId.mockResolvedValue(order());
      for (const attempt of [
        service.checkout(USER_ID + 1, cart([3, 3])),
        service.checkout(USER_ID, cart([3, 1])),
        service.checkout(USER_ID, cart([3, 3], [4, 1])),
      ]) {
        await expect(attempt).rejects.toThrow(ConflictException);
      }
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('retrouve la commande créée entre-temps par un envoi simultané', async () => {
      orders.findByTransactionId
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(order());
      prisma.$transaction.mockRejectedValue(new Error('unicité'));
      const result = await service.checkout(USER_ID, cart([3, 3]));
      expect(result.id).toBe(1);
    });
  });

  it("findOne renvoie 404 pour la commande d'un autre utilisateur", async () => {
    orders.findByIdForUser.mockResolvedValue(null);
    await expect(service.findOne(USER_ID, 1)).rejects.toThrow(
      NotFoundException,
    );
  });
});
