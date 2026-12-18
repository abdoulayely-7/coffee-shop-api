import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus } from '../generated/prisma/enums.js';
import { PaymentSimulator } from '../payments/payment-simulator.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateOrderDto } from './dto/create-order.dto.js';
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
    private readonly payments: PaymentSimulator,
  ) {}

  /**
   * Valide le panier local de la mini app : vérifie les produits, réserve le stock
   * et crée la commande (PENDING) avec les prix du catalogue.
   * Tout ou rien : si un produit manque ou n'a plus assez de stock, rien n'est modifié.
   */
  async checkout(
    userId: number,
    dto: CreateOrderDto,
  ): Promise<OrderResponseDto> {
    // Ordre fixe des réservations : évite les interblocages entre commandes concurrentes.
    const items = [...dto.items].sort((a, b) => a.productId - b.productId);
    const ids = items.map((item) => item.productId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException(
        'Un même produit apparaît plusieurs fois : regroupez les quantités',
      );
    }

    const order = await this.prisma.$transaction(async (tx) => {
      const products = new Map(
        (await this.orders.findProducts(ids, tx)).map((p) => [p.id, p]),
      );

      const lines = items.map((item) => {
        const product = products.get(item.productId);
        if (!product) {
          throw new NotFoundException(`Produit ${item.productId} introuvable`);
        }
        return {
          productId: product.id,
          productName: product.name,
          unitPrice: product.price,
          quantity: item.quantity,
        };
      });

      for (const line of lines) {
        if (
          !(await this.orders.reserveStock(line.productId, line.quantity, tx))
        ) {
          throw new ConflictException(
            `Stock insuffisant pour "${line.productName}"`,
          );
        }
      }

      return this.orders.create(userId, lines, tx);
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
