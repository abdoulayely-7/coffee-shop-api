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

  create(
    userId: number,
    lines: NewOrderLine[],
    db: DbClient,
  ): Promise<OrderWithItems> {
    const total = lines.reduce(
      (sum, line) => sum + line.unitPrice * line.quantity,
      0,
    );
    return db.order.create({
      data: { userId, total, items: { create: lines } },
      include: orderInclude,
    });
  }

  /** Décrémente le stock seulement s'il est suffisant (une seule requête, sans course). */
  async reserveStock(
    productId: number,
    quantity: number,
    db: DbClient,
  ): Promise<boolean> {
    const { count } = await db.product.updateMany({
      where: { id: productId, stock: { gte: quantity } },
      data: { stock: { decrement: quantity } },
    });
    return count === 1;
  }

  async releaseStock(
    productId: number,
    quantity: number,
    db: DbClient,
  ): Promise<void> {
    await db.product.update({
      where: { id: productId },
      data: { stock: { increment: quantity } },
    });
  }

  async recordSales(
    productId: number,
    quantity: number,
    db: DbClient,
  ): Promise<void> {
    await db.product.update({
      where: { id: productId },
      data: { salesCount: { increment: quantity } },
    });
  }

  /** Renvoie false si la commande n'était plus PENDING (double paiement concurrent). */
  async markPaid(
    id: number,
    userId: number,
    paymentReference: string,
    db: DbClient,
  ): Promise<boolean> {
    const { count } = await db.order.updateMany({
      where: { id, userId, status: OrderStatus.PENDING },
      data: { status: OrderStatus.PAID, paymentReference, paidAt: new Date() },
    });
    return count === 1;
  }

  async markCancelled(
    id: number,
    userId: number,
    db: DbClient,
  ): Promise<boolean> {
    const { count } = await db.order.updateMany({
      where: { id, userId, status: OrderStatus.PENDING },
      data: { status: OrderStatus.CANCELLED },
    });
    return count === 1;
  }
}
