import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CartRepository } from '../cart/cart.repository.js';
import { OrderStatus } from '../generated/prisma/enums.js';
import { PaymentSimulator } from '../payments/payment-simulator.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OrderResponseDto } from './dto/order-response.dto.js';
import type { PayOrderDto } from './dto/pay-order.dto.js';
import { type OrderWithItems, OrdersRepository } from './orders.repository.js';

const NOT_PENDING = "La commande n'est plus en attente de paiement";

@Injectable()
export class OrdersService {
  constructor(
    // Utilisé uniquement pour ouvrir des transactions ; les requêtes restent dans les repositories.
    private readonly prisma: PrismaService,
    private readonly orders: OrdersRepository,
    private readonly cart: CartRepository,
    private readonly payments: PaymentSimulator,
  ) {}

  /**
   * Valide le panier : réserve le stock, crée la commande (PENDING) et vide le panier.
   * Tout ou rien : si un produit manque de stock, rien n'est modifié.
   */
  async checkout(userId: number): Promise<OrderResponseDto> {
    const order = await this.prisma.$transaction(async (tx) => {
      const items = await this.cart.findItems(userId, tx);
      if (items.length === 0) {
        throw new BadRequestException('Le panier est vide');
      }

      for (const item of items) {
        const reserved = await this.orders.reserveStock(
          item.productId,
          item.quantity,
          tx,
        );
        if (!reserved) {
          throw new ConflictException(
            `Stock insuffisant pour "${item.product.name}"`,
          );
        }
      }

      const created = await this.orders.create(
        userId,
        items.map((item) => ({
          productId: item.productId,
          productName: item.product.name,
          unitPrice: item.product.price,
          quantity: item.quantity,
        })),
        tx,
      );
      await this.cart.clear(userId, tx);
      return created;
    });

    return OrderResponseDto.fromEntity(order);
  }

  async findAll(userId: number): Promise<OrderResponseDto[]> {
    const orders = await this.orders.findAllForUser(userId);
    return orders.map((order) => OrderResponseDto.fromEntity(order));
  }

  async findOne(userId: number, orderId: number): Promise<OrderResponseDto> {
    return OrderResponseDto.fromEntity(
      await this.getOwnedOrder(userId, orderId),
    );
  }

  /** Paiement simulé. Les ventes (salesCount) ne sont comptées qu'une fois payées. */
  async pay(
    userId: number,
    orderId: number,
    dto: PayOrderDto,
  ): Promise<OrderResponseDto> {
    const order = await this.getOwnedOrder(userId, orderId);
    this.assertPending(order);

    // Appel au "prestataire" hors transaction : on ne garde pas de connexion ouverte pendant un appel externe.
    const payment = this.payments.charge({
      amount: order.total,
      cardNumber: dto.cardNumber,
    });
    if (!payment.approved) {
      throw new HttpException(
        { message: payment.reason, error: 'PAYMENT_DECLINED' },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const paid = await this.prisma.$transaction(async (tx) => {
      if (
        !(await this.orders.markPaid(orderId, userId, payment.reference, tx))
      ) {
        throw new ConflictException(NOT_PENDING);
      }
      for (const item of order.items) {
        await this.orders.recordSales(item.productId, item.quantity, tx);
      }
      return this.orders.findByIdForUser(orderId, userId, tx);
    });

    return OrderResponseDto.fromEntity(paid!);
  }

  /** Annule une commande non payée et remet les produits en stock. */
  async cancel(userId: number, orderId: number): Promise<OrderResponseDto> {
    const order = await this.getOwnedOrder(userId, orderId);
    this.assertPending(order);

    const cancelled = await this.prisma.$transaction(async (tx) => {
      if (!(await this.orders.markCancelled(orderId, userId, tx))) {
        throw new ConflictException(NOT_PENDING);
      }
      for (const item of order.items) {
        await this.orders.releaseStock(item.productId, item.quantity, tx);
      }
      return this.orders.findByIdForUser(orderId, userId, tx);
    });

    return OrderResponseDto.fromEntity(cancelled!);
  }

  private async getOwnedOrder(
    userId: number,
    orderId: number,
  ): Promise<OrderWithItems> {
    const order = await this.orders.findByIdForUser(orderId, userId);
    if (!order) {
      throw new NotFoundException(`Commande ${orderId} introuvable`);
    }
    return order;
  }

  private assertPending(order: OrderWithItems): void {
    if (order.status !== OrderStatus.PENDING) {
      throw new ConflictException(NOT_PENDING);
    }
  }
}
