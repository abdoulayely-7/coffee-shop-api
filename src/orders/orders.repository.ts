import { Injectable } from '@nestjs/common';
import { OrderStatus, type Prisma } from '../generated/prisma/client.js';
import type { DbClient } from '../prisma/db-client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const orderInclude = {
  items: {
    orderBy: { id: 'asc' },
    include: { product: { select: { imageUrl: true } } },
  },
} satisfies Prisma.OrderInclude;

export type OrderWithItems = Prisma.OrderGetPayload<{
  include: typeof orderInclude;
}>;

/** Données du catalogue utiles pour figer une ligne de commande. */
export interface OrderableProduct {
  id: number;
  name: string;
  price: number;
}

export interface NewOrderLine {
  productId: number;
  productName: string;
  unitPrice: number;
  quantity: number;
}

@Injectable()
export class OrdersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAllForUser(userId: number): Promise<OrderWithItems[]> {
    return this.prisma.order.findMany({
      where: { userId },
      include: orderInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  /** Filtré par propriétaire : la commande d'un autre utilisateur est "introuvable". */
  findByIdForUser(
    id: number,
    userId: number,
    db: DbClient = this.prisma,
  ): Promise<OrderWithItems | null> {
    return db.order.findFirst({ where: { id, userId }, include: orderInclude });
  }

  findProducts(ids: number[], db: DbClient): Promise<OrderableProduct[]> {
    return db.product.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, price: true },
    });
  }

  findByTransactionId(transactionId: string): Promise<OrderWithItems | null> {
    return this.prisma.order.findUnique({
      where: { transactionId },
      include: orderInclude,
    });
  }

  /** Crée une commande déjà payée dans la mini app. */
  createPaid(
    userId: number,
    transactionId: string,
    lines: NewOrderLine[],
    db: DbClient,
  ): Promise<OrderWithItems> {
    const total = lines.reduce(
      (sum, line) => sum + line.unitPrice * line.quantity,
      0,
    );
    return db.order.create({
      data: {
        userId,
        transactionId,
        total,
        status: OrderStatus.PAID,
        paidAt: new Date(),
        items: { create: lines },
      },
      include: orderInclude,
    });
  }

  /** Sort le stock et compte la vente, seulement si le stock suffit (une seule requête, sans course). */
  async sell(
    productId: number,
    quantity: number,
    db: DbClient,
  ): Promise<boolean> {
    const { count } = await db.product.updateMany({
      where: { id: productId, stock: { gte: quantity } },
      data: {
        stock: { decrement: quantity },
        salesCount: { increment: quantity },
      },
    });
    return count === 1;
  }
}
