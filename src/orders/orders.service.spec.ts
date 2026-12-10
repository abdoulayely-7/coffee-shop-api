import {
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import type {
  CartRepository,
  CartItemWithProduct,
} from '../cart/cart.repository.js';
import { OrderStatus } from '../generated/prisma/enums.js';
import { PaymentSimulator } from '../payments/payment-simulator.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { OrdersRepository, OrderWithItems } from './orders.repository.js';
import { OrdersService } from './orders.service.js';

const USER_ID = 7;
const tx = {} as never;

function cartItem(
  productId: number,
  quantity: number,
  price = 1000,
): CartItemWithProduct {
  return {
    userId: USER_ID,
    productId,
    quantity,
    addedAt: new Date(),
    product: {
      id: productId,
      name: `Café ${productId}`,
      price,
      imageUrl: 'img',
      stock: 10,
    },
  };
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
  let cart: Pick<
    Record<keyof CartRepository, ReturnType<typeof vi.fn>>,
    'findItems' | 'clear'
  >;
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
      findByIdForUser: vi.fn(),
      create: vi.fn(),
      reserveStock: vi.fn().mockResolvedValue(true),
      releaseStock: vi.fn(),
      recordSales: vi.fn(),
      markPaid: vi.fn().mockResolvedValue(true),
      markCancelled: vi.fn().mockResolvedValue(true),
    };
    cart = { findItems: vi.fn(), clear: vi.fn() };
    service = new OrdersService(
      prisma as unknown as PrismaService,
      orders as unknown as OrdersRepository,
      cart as unknown as CartRepository,
      new PaymentSimulator(),
    );
  });

  describe('checkout', () => {
    it('refuse un panier vide', async () => {
      cart.findItems.mockResolvedValue([]);
      await expect(service.checkout(USER_ID)).rejects.toThrow(
        BadRequestException,
      );
      expect(orders.create).not.toHaveBeenCalled();
    });

    it('refuse la commande si un produit manque de stock', async () => {
      cart.findItems.mockResolvedValue([cartItem(1, 2), cartItem(2, 5)]);
      orders.reserveStock
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false);

      await expect(service.checkout(USER_ID)).rejects.toThrow(
        ConflictException,
      );
      expect(orders.create).not.toHaveBeenCalled();
      expect(cart.clear).not.toHaveBeenCalled();
    });

    it('crée la commande avec les prix du moment puis vide le panier', async () => {
      cart.findItems.mockResolvedValue([
        cartItem(1, 2, 1500),
        cartItem(2, 1, 2500),
      ]);
      orders.create.mockResolvedValue(order());

      await service.checkout(USER_ID);

      expect(orders.reserveStock).toHaveBeenCalledWith(1, 2, tx);
      expect(orders.reserveStock).toHaveBeenCalledWith(2, 1, tx);
      expect(orders.create).toHaveBeenCalledWith(
        USER_ID,
        [
          { productId: 1, productName: 'Café 1', unitPrice: 1500, quantity: 2 },
          { productId: 2, productName: 'Café 2', unitPrice: 2500, quantity: 1 },
        ],
        tx,
      );
      expect(cart.clear).toHaveBeenCalledWith(USER_ID, tx);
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
