import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateOrderDto,
  CreateOrderItemDto,
} from './dto/create-order.dto.js';
import { OrderResponseDto } from './dto/order-response.dto.js';
import { type OrderWithItems, OrdersRepository } from './orders.repository.js';

@Injectable()
export class OrdersService {
  constructor(
    // Utilisé uniquement pour ouvrir des transactions ; les requêtes restent dans les repositories.
    private readonly prisma: PrismaService,
    private readonly orders: OrdersRepository,
  ) {}

  /**
   * Enregistre la commande payée dans la mini app, avec les prix du catalogue.
   * Tout ou rien : si un produit manque ou n'a plus assez de stock, rien n'est modifié.
   * Renvoyer la même requête (coupure réseau) retourne la commande existante, sans doublon.
   */
  async checkout(
    userId: number,
    dto: CreateOrderDto,
  ): Promise<OrderResponseDto> {
    // Ordre fixe des sorties de stock : évite les interblocages entre commandes concurrentes.
    const items = [...dto.items].sort((a, b) => a.productId - b.productId);
    const ids = items.map((item) => item.productId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException(
        'Un même produit apparaît plusieurs fois : regroupez les quantités',
      );
    }

    const { transactionId } = dto;
    const existing = await this.orders.findByTransactionId(transactionId);
    if (existing) {
      return this.replay(existing, userId, items);
    }

    try {
      return OrderResponseDto.fromEntity(
        await this.createOrder(userId, transactionId, items),
      );
    } catch (error) {
      // Deux envois simultanés de la même transaction : le second retrouve la commande du premier.
      const concurrent = await this.orders.findByTransactionId(transactionId);
      if (concurrent) {
        return this.replay(concurrent, userId, items);
      }
      throw error;
    }
  }

  async findAll(userId: number): Promise<OrderResponseDto[]> {
    const orders = await this.orders.findAllForUser(userId);
    return orders.map((order) => OrderResponseDto.fromEntity(order));
  }

  async findOne(userId: number, orderId: number): Promise<OrderResponseDto> {
    const order = await this.orders.findByIdForUser(orderId, userId);
    if (!order) {
      throw new NotFoundException(`Commande ${orderId} introuvable`);
    }
    return OrderResponseDto.fromEntity(order);
  }

  private createOrder(
    userId: number,
    transactionId: string,
    items: CreateOrderItemDto[],
  ): Promise<OrderWithItems> {
    return this.prisma.$transaction(async (tx) => {
      const products = new Map(
        (
          await this.orders.findProducts(
            items.map((item) => item.productId),
            tx,
          )
        ).map((p) => [p.id, p]),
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
        if (!(await this.orders.sell(line.productId, line.quantity, tx))) {
          throw new ConflictException(
            `Stock insuffisant pour "${line.productName}"`,
          );
        }
      }

      return this.orders.createPaid(userId, transactionId, lines, tx);
    });
  }

  /** Une transaction ne sert qu'à une commande : même propriétaire et même panier, sinon 409. */
  private replay(
    order: OrderWithItems,
    userId: number,
    items: CreateOrderItemDto[],
  ): OrderResponseDto {
    const quantities = new Map(
      order.items.map((item) => [item.productId, item.quantity]),
    );
    const sameCart =
      quantities.size === items.length &&
      items.every((item) => quantities.get(item.productId) === item.quantity);
    if (order.userId !== userId || !sameCart) {
      throw new ConflictException(
        'Ce transactionId est déjà utilisé pour une autre commande',
      );
    }
    return OrderResponseDto.fromEntity(order);
  }
}
